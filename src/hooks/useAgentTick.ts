"use client";

import { useEffect } from "react";
import { useVillageStore } from "@/store/villageStore";
import type { Agent, AgentRole, RoomId, VillageEvent } from "@/types/agent";
import {
  getEventAssignment,
  getMeetingPosition,
  getTaskAssignment,
  ROOM_SPEECH,
  pickRandom,
} from "@/lib/movement";
import { createObservation, createReflection, createPlan, cumulativeImportance } from "@/lib/memoryStream";
import { retrieveTopMemories } from "@/lib/retrieval";
import type { PlanOutput, ReflectionOutput, ImportanceOutput, ChatOutput } from "@/lib/schemas";

const TICK_INTERVAL = 15000;
const SPEECH_DURATION = 4000;
const ACTIVE_AGENTS_PER_TICK = 3;
const REFLECTION_THRESHOLD = 150;
const SIMULATION_MINUTES_PER_TICK = 60;

/** Rooms where social conversations can happen */
const SOCIAL_ROOMS = new Set<RoomId>(["plaza", "tavern", "market"]);

/** Minimum ms between the same pair chatting again (3 ticks) */
const CHAT_COOLDOWN_MS = TICK_INTERVAL * 3;

/** Probability a co-located pair triggers chat per tick */
const CHAT_PROBABILITY = 0.15;
const CHAT_MOVE_MS_PER_TILE = 140;
const CHAT_MOVE_BUFFER_MS = 400;
const SUMMON_DURATION_MS = TICK_INTERVAL * 3;
const PLAN_RETRY_BACKOFF_MS = TICK_INTERVAL * 4;
const DAILY_CHURCH_HOUR = 12;
const SUMMON_KEYWORDS = [
  "meeting",
  "council",
  "address",
  "announce",
  "announcement",
  "convene",
  "summon",
  "convoca",
  "consejo",
  "asamblea",
  "reunion",
  "decree",
];

// Module-level cooldown: key = "id1:id2" alphabetically sorted
const chatCooldown = new Map<string, number>();
const planInFlight = new Set<AgentRole>();
const planRetryAfter = new Map<AgentRole, number>();

const ROOM_IMPORTANCE: Record<RoomId, number> = {
  plaza:           5,
  tavern:          4,
  blacksmith_shop: 4,
  farm:            3,
  market:          4,
  church:          5,
  inn:             3,
  town_hall:       7,
  guard_post:      6,
  forest:          5,
};

function getSummonsEvent(
  mayor: Agent,
  assignment: ReturnType<typeof getTaskAssignment>,
  currentEvent: VillageEvent | null,
  nowMs: number
): VillageEvent | null {
  if (currentEvent && currentEvent.expiresAt <= nowMs) {
    currentEvent = null;
  }

  const lower = assignment.activity.toLowerCase();
  const shouldSummon =
    (assignment.room === "town_hall" || assignment.room === "plaza") &&
    SUMMON_KEYWORDS.some((keyword) => lower.includes(keyword));

  if (!shouldSummon) {
    return null;
  }

  return {
    type: "mayor-summons",
    callerId: "mayor",
    room: assignment.room === "plaza" ? "plaza" : "town_hall",
    reason: assignment.activity,
    announcedAt: currentEvent?.announcedAt ?? nowMs,
    expiresAt: nowMs + SUMMON_DURATION_MS,
  };
}

function getChurchServiceEvent(
  simulationTimeMinutes: number,
  currentEvent: VillageEvent | null,
  nowMs: number
): VillageEvent | null {
  const minutesOfDay = ((simulationTimeMinutes % 1440) + 1440) % 1440;
  const hour = Math.floor(minutesOfDay / 60);

  if (hour !== DAILY_CHURCH_HOUR) {
    return currentEvent?.type === "church-service" ? null : currentEvent;
  }

  return {
    type: "church-service",
    callerId: "priest",
    room: "church",
    reason: "midday service",
    announcedAt: currentEvent?.type === "church-service" ? currentEvent.announcedAt : nowMs,
    expiresAt: nowMs + TICK_INTERVAL,
  };
}

// ── API helpers ──────────────────────────────────────────────────────

async function fetchPlan(agent: Agent): Promise<PlanOutput | null> {
  try {
    const res = await fetch("/api/agent/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agentId: agent.id,
        memories: agent.memories,
        personaNote: agent.personaNote,
      }),
    });
    if (!res.ok) return null;
    return res.json() as Promise<PlanOutput>;
  } catch {
    return null;
  }
}

async function fetchReflect(agent: Agent): Promise<ReflectionOutput | null> {
  try {
    const res = await fetch("/api/agent/reflect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agentId: agent.id,
        memories: agent.memories,
        personaNote: agent.personaNote,
      }),
    });
    if (!res.ok) return null;
    return res.json() as Promise<ReflectionOutput>;
  } catch {
    return null;
  }
}

async function fetchImportance(content: string): Promise<number> {
  try {
    const res = await fetch("/api/agent/importance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (!res.ok) return ROOM_IMPORTANCE.plaza;
    const data = await res.json() as ImportanceOutput;
    return data.score;
  } catch {
    return ROOM_IMPORTANCE.plaza;
  }
}

async function fetchChat(a1: Agent, a2: Agent): Promise<ChatOutput | null> {
  try {
    const res = await fetch("/api/agent/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent1Id: a1.id,
        agent2Id: a2.id,
        memories1: a1.memories,
        memories2: a2.memories,
        personaNote1: a1.personaNote,
        personaNote2: a2.personaNote,
        currentRoom1: a1.currentRoom,
        currentRoom2: a2.currentRoom,
        status1: a1.status,
        status2: a2.status,
      }),
    });
    if (!res.ok) return null;
    return res.json() as Promise<ChatOutput>;
  } catch {
    return null;
  }
}

// ── Social interaction pass ──────────────────────────────────────────

function triggerSocialInteractions(
  allAgents: Agent[],
  nowMs: number,
  activeEvent: VillageEvent | null
) {
  if (activeEvent) {
    return;
  }

  // Group agents by social room
  const byRoom = new Map<RoomId, Agent[]>();
  for (const agent of allAgents) {
    if (!SOCIAL_ROOMS.has(agent.currentRoom)) continue;
    const list = byRoom.get(agent.currentRoom) ?? [];
    list.push(agent);
    byRoom.set(agent.currentRoom, list);
  }

  byRoom.forEach((roomAgents) => {
    if (roomAgents.length < 2) return;

    for (let i = 0; i < roomAgents.length - 1; i++) {
      for (let j = i + 1; j < roomAgents.length; j++) {
        const a1 = roomAgents[i];
        const a2 = roomAgents[j];

        const pairKey = [a1.id, a2.id].sort().join(":");
        const lastChat = chatCooldown.get(pairKey) ?? 0;

        if (nowMs - lastChat < CHAT_COOLDOWN_MS) continue;
        if (Math.random() > CHAT_PROBABILITY) continue;

        // Mark cooldown immediately to prevent duplicate triggers
        chatCooldown.set(pairKey, nowMs);

        const a1Snap = { ...a1 };
        const a2Snap = { ...a2 };
        const meetingPosition = getMeetingPosition(
          a1.currentRoom,
          a1.position,
          a2.position
        );
        const a1Travel =
          Math.abs(a1.position.x - meetingPosition.x) +
          Math.abs(a1.position.y - meetingPosition.y);
        const a2Travel =
          Math.abs(a2.position.x - meetingPosition.x) +
          Math.abs(a2.position.y - meetingPosition.y);
        const rendezvousDelay =
          Math.max(a1Travel, a2Travel) * CHAT_MOVE_MS_PER_TILE + CHAT_MOVE_BUFFER_MS;

        const st = useVillageStore.getState();
        st.updateAgent(a1.id as AgentRole, {
          currentTask: `meeting with ${a2.name}`,
          targetRoom: a1.currentRoom,
          targetPosition: meetingPosition,
          status: "walking",
          activityTrace: {
            source: "social",
            reason: `${a1.name} is walking over to speak with ${a2.name}.`,
            targetRoom: a1.currentRoom,
          },
        });
        st.updateAgent(a2.id as AgentRole, {
          currentTask: `meeting with ${a1.name}`,
          targetRoom: a2.currentRoom,
          targetPosition: meetingPosition,
          status: "walking",
          activityTrace: {
            source: "social",
            reason: `${a2.name} is walking over to speak with ${a1.name}.`,
            targetRoom: a2.currentRoom,
          },
        });

        setTimeout(() => {
          fetchChat(a1Snap, a2Snap).then((result) => {
            if (!result || result.dialogue.length === 0) return;

            const currentStore = useVillageStore.getState();
            if (currentStore.activeEvent) return;
            currentStore.updateAgent(a1.id as AgentRole, {
              currentTask: `talking with ${a2.name}`,
              status: "chatting",
            });
            currentStore.updateAgent(a2.id as AgentRole, {
              currentTask: `talking with ${a1.name}`,
              status: "chatting",
            });

            // Sequence speech bubbles — one line at a time
            result.dialogue.forEach((line, idx) => {
              const speakerId = line.speaker === a1.name ? a1.id : a2.id;
              setTimeout(() => {
                useVillageStore.getState().setSpeech(speakerId as AgentRole, line.line);
                setTimeout(() => {
                  const fresh = useVillageStore.getState().agents[speakerId];
                  if (fresh?.speech === line.line) {
                    useVillageStore.getState().setSpeech(speakerId as AgentRole, null);
                  }
                }, SPEECH_DURATION);
              }, idx * SPEECH_DURATION);
            });

            // Store conversation as observation for both agents
            const summary = result.dialogue.map((l) => `${l.speaker}: "${l.line}"`).join(" | ");
            const importance = Math.min(ROOM_IMPORTANCE[a1Snap.currentRoom] + 2, 10);

            currentStore.addMemory(
              a1.id as AgentRole,
              createObservation(`${a1.name} talked with ${a2.name}: ${summary}`, importance)
            );
            currentStore.addMemory(
              a2.id as AgentRole,
              createObservation(`${a2.name} talked with ${a1.name}: ${summary}`, importance)
            );

            if (result.relationshipUpdate1) {
              currentStore.updateRelationship(a1.id as AgentRole, a2.name, result.relationshipUpdate1);
            }
            if (result.relationshipUpdate2) {
              currentStore.updateRelationship(a2.id as AgentRole, a1.name, result.relationshipUpdate2);
            }
          });
        }, rendezvousDelay);
      }
    }
  });
}

// ── Main tick hook ───────────────────────────────────────────────────

export function runSimulationStep(options?: { advanceClock?: boolean }) {
  const nowMs = Date.now();
  const store = useVillageStore.getState();

  if (options?.advanceClock !== false) {
    store.advanceSimulationTime(SIMULATION_MINUTES_PER_TICK);
  }

  store.incrementTick();
  const simulationTimeMinutes = useVillageStore.getState().simulationTimeMinutes;

  const allAgents = Object.values(store.agents);
  const mayor = store.agents.mayor;
  const mayorAssignment = getTaskAssignment(mayor, simulationTimeMinutes);
  const churchEvent = getChurchServiceEvent(simulationTimeMinutes, store.activeEvent, nowMs);
  const activeEvent =
    churchEvent?.type === "church-service"
      ? churchEvent
      : getSummonsEvent(mayor, mayorAssignment, churchEvent, nowMs);

  if (
    activeEvent?.room !== store.activeEvent?.room ||
    activeEvent?.reason !== store.activeEvent?.reason ||
    activeEvent?.expiresAt !== store.activeEvent?.expiresAt ||
    (!activeEvent && store.activeEvent)
  ) {
    store.setActiveEvent(activeEvent);
  }

  const movementResults = new Map<
    AgentRole,
    {
      agent: Agent;
      assignment: ReturnType<typeof getTaskAssignment>;
      moved: boolean;
    }
  >();

  // 1. Task-driven movement for all agents (cheap, keeps the village alive)
  allAgents.forEach((agent) => {
    const agentId = agent.id as AgentRole;
    const directive = store.agentDirectives[agentId];
    const assignment =
      activeEvent?.type === "church-service"
        ? getEventAssignment(agent, activeEvent, mayorAssignment.position)
      : activeEvent && agent.id !== "mayor"
        ? getEventAssignment(agent, activeEvent, mayorAssignment.position)
      : directive
        ? {
            room: directive.room,
            activity: directive.activity,
            status: "walking" as const,
            position: directive.position,
            source: "directive" as const,
            reason: "Following a direct commitment made in conversation with the visitor.",
          }
        : agent.id === "mayor"
          ? mayorAssignment
          : getTaskAssignment(agent, simulationTimeMinutes);
    const nextRoom = assignment.room;
    const moved =
      nextRoom !== agent.currentRoom ||
      assignment.position.x !== agent.position.x ||
      assignment.position.y !== agent.position.y;

    store.updateAgent(agentId, {
      currentTask: assignment.activity,
      targetRoom: nextRoom,
      targetPosition: assignment.position,
      status: moved ? "walking" : assignment.status,
      activityTrace: {
        source: assignment.source,
        reason: assignment.reason,
        targetRoom: assignment.room,
      },
    });

    if (directive) {
      store.setAgentDirective(
        agentId,
        directive.ticksRemaining > 1
          ? { ...directive, ticksRemaining: directive.ticksRemaining - 1 }
          : null
      );
    }

    movementResults.set(agentId, { agent, assignment, moved });
  });

  const refreshedAgents = Object.values(useVillageStore.getState().agents);
  const shuffled = [...refreshedAgents].sort(() => Math.random() - 0.5);
  const active = shuffled.slice(0, ACTIVE_AGENTS_PER_TICK);

  // 2. Expensive / expressive behaviors only for a subset
  active.forEach((agent) => {
    const agentId = agent.id as AgentRole;
    const movement = movementResults.get(agentId);
    if (!movement) return;

    const { assignment, moved } = movement;
    const speech = pickRandom(ROOM_SPEECH[assignment.room]);
    const baseImportance = ROOM_IMPORTANCE[assignment.room];
    const memContent = `${agent.name} moved to ${assignment.room} to ${assignment.activity} and said: "${speech}"`;

    if (moved) {
      // LLM importance only for town_hall (most significant); hardcoded elsewhere
      if (assignment.room === "town_hall") {
        fetchImportance(memContent).then((score) => {
          useVillageStore.getState().addMemory(agentId, createObservation(memContent, score));
        });
      } else {
        store.addMemory(agentId, createObservation(memContent, baseImportance));
      }
    }

    store.setSpeech(agentId, speech);

    setTimeout(() => {
      const fresh = useVillageStore.getState().agents[agentId];
      if (fresh?.speech === speech) {
        useVillageStore.getState().setSpeech(agentId, null);
      }
    }, SPEECH_DURATION);

    // 3. Daily plan (once per agent lifetime)
    const retryAfter = planRetryAfter.get(agentId) ?? 0;
    if (!agent.dailyPlan && !planInFlight.has(agentId) && nowMs >= retryAfter) {
      planInFlight.add(agentId);
      fetchPlan(agent).then((plan) => {
        if (!plan) return;
        const st = useVillageStore.getState();
        st.setDailyPlan(agentId, plan.summary);
        plan.tasks.forEach((task) => {
          st.addMemory(agentId, createPlan(`${task.time}: ${task.activity} (${task.room})`, 5));
        });
        planRetryAfter.delete(agentId);
      }).finally(() => {
        if (!useVillageStore.getState().agents[agentId]?.dailyPlan) {
          planRetryAfter.set(agentId, Date.now() + PLAN_RETRY_BACKOFF_MS);
        }
        planInFlight.delete(agentId);
      });
    }

    // 4. Reflection (when cumulative importance ≥ threshold)
    if (cumulativeImportance(agent.memories) >= REFLECTION_THRESHOLD) {
      const query = `${agent.name} important decisions patterns recurring themes`;
      const topMemories = retrieveTopMemories(agent.memories, query, 30);
      fetchReflect({ ...agent, memories: topMemories }).then((result) => {
        if (!result) return;
        const st = useVillageStore.getState();
        result.insights.forEach(({ insight }) => {
          st.addReflection(agentId, insight);
          st.addMemory(agentId, createReflection(insight, 8));
        });
      });
    }
  });

  // 5. Social interactions — scan all agents for co-location in social rooms
  triggerSocialInteractions(Object.values(useVillageStore.getState().agents), nowMs, activeEvent);
}

export function useAgentTick() {
  useEffect(() => {
    runSimulationStep({ advanceClock: false });

    const interval = setInterval(() => {
      runSimulationStep();
    }, TICK_INTERVAL);

    return () => clearInterval(interval);
  }, []);
}
