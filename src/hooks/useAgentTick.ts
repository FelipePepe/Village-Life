"use client";

import { useEffect } from "react";
import { useOfficeStore } from "@/store/officeStore";
import type { Agent, AgentRole, AgentStatus, RoomId } from "@/types/agent";
import {
  TRANSITION_WEIGHTS,
  ROOM_SPEECH,
  pickWeighted,
  pickRandom,
} from "@/lib/movement";
import { createObservation, createReflection, createPlan, cumulativeImportance } from "@/lib/memoryStream";
import { retrieveTopMemories } from "@/lib/retrieval";
import type { PlanOutput, ReflectionOutput, ImportanceOutput, ChatOutput } from "@/lib/schemas";

const TICK_INTERVAL = 6000;
const SPEECH_DURATION = 3000;
const ACTIVE_AGENTS_PER_TICK = 3;
const REFLECTION_THRESHOLD = 150;

/** Rooms where social conversations can happen */
const SOCIAL_ROOMS = new Set<RoomId>(["plaza", "tavern", "market"]);

/** Minimum ms between the same pair chatting again (3 ticks) */
const CHAT_COOLDOWN_MS = TICK_INTERVAL * 3;

/** Probability a co-located pair triggers chat per tick */
const CHAT_PROBABILITY = 0.4;

// Module-level cooldown: key = "id1:id2" alphabetically sorted
const chatCooldown = new Map<string, number>();

const ROOM_STATUS: Record<RoomId, AgentStatus> = {
  plaza:          "chatting",
  tavern:         "eating",
  blacksmith_shop:"working",
  farm:           "working",
  market:         "walking",
  church:         "praying",
  inn:            "sleeping",
  town_hall:      "thinking",
  guard_post:     "idle",
  forest:         "walking",
};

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

// ── API helpers ──────────────────────────────────────────────────────

async function fetchPlan(agentId: string, memories: Agent["memories"]): Promise<PlanOutput | null> {
  try {
    const res = await fetch("/api/agent/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId, memories }),
    });
    if (!res.ok) return null;
    return res.json() as Promise<PlanOutput>;
  } catch {
    return null;
  }
}

async function fetchReflect(agentId: string, memories: Agent["memories"]): Promise<ReflectionOutput | null> {
  try {
    const res = await fetch("/api/agent/reflect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId, memories }),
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

function triggerSocialInteractions(allAgents: Agent[], nowMs: number) {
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

        fetchChat(a1Snap, a2Snap).then((result) => {
          if (!result || result.dialogue.length === 0) return;

          const st = useOfficeStore.getState();
          st.setStatus(a1.id as AgentRole, "chatting");
          st.setStatus(a2.id as AgentRole, "chatting");

          // Sequence speech bubbles — one line at a time
          result.dialogue.forEach((line, idx) => {
            const speakerId = line.speaker === a1.name ? a1.id : a2.id;
            setTimeout(() => {
              useOfficeStore.getState().setSpeech(speakerId as AgentRole, line.line);
              setTimeout(() => {
                const fresh = useOfficeStore.getState().agents[speakerId];
                if (fresh?.speech === line.line) {
                  useOfficeStore.getState().setSpeech(speakerId as AgentRole, null);
                }
              }, SPEECH_DURATION);
            }, idx * SPEECH_DURATION);
          });

          // Store conversation as observation for both agents
          const summary = result.dialogue.map((l) => `${l.speaker}: "${l.line}"`).join(" | ");
          const importance = Math.min(ROOM_IMPORTANCE[a1Snap.currentRoom] + 2, 10);

          st.addMemory(
            a1.id as AgentRole,
            createObservation(`${a1.name} talked with ${a2.name}: ${summary}`, importance)
          );
          st.addMemory(
            a2.id as AgentRole,
            createObservation(`${a2.name} talked with ${a1.name}: ${summary}`, importance)
          );

          if (result.relationshipUpdate1) {
            st.updateRelationship(a1.id as AgentRole, a2.name, result.relationshipUpdate1);
          }
          if (result.relationshipUpdate2) {
            st.updateRelationship(a2.id as AgentRole, a1.name, result.relationshipUpdate2);
          }
        });
      }
    }
  });
}

// ── Plan-guided room selection (Park et al. §4.3) ────────────────────

function extractHour(content: string): number | null {
  const match = content.match(/(\d{1,2}):\d{2}\s*(AM|PM)?/i);
  if (!match) return null;
  let h = parseInt(match[1]);
  if (match[2]?.toUpperCase() === "PM" && h < 12) h += 12;
  if (match[2]?.toUpperCase() === "AM" && h === 12) h = 0;
  return h;
}

function extractRoom(content: string): RoomId | null {
  const rooms: RoomId[] = ["plaza","tavern","blacksmith_shop","farm","market","church","inn","town_hall","guard_post","forest"];
  const lower = content.toLowerCase();
  return rooms.find((r) => lower.includes(r.replace("_", " ")) || lower.includes(r)) ?? null;
}

function getRoomFromPlan(agent: Agent, allWeights: Partial<Record<RoomId, number>>): RoomId {
  if (!agent.dailyPlan) return pickWeighted<RoomId>(allWeights);
  const now = new Date();
  const hour = now.getHours();
  const planTasks = agent.memories.filter((m) => m.type === "plan");
  for (const task of planTasks) {
    const taskHour = extractHour(task.content);
    if (taskHour !== null && Math.abs(taskHour - hour) <= 1) {
      const room = extractRoom(task.content);
      if (room) return room;
    }
  }
  return pickWeighted<RoomId>(allWeights);
}

// ── Main tick hook ───────────────────────────────────────────────────

export function useAgentTick() {
  useEffect(() => {
    const interval = setInterval(() => {
      const nowMs = Date.now();
      const store = useOfficeStore.getState();
      store.incrementTick();

      const allAgents = Object.values(store.agents);
      const shuffled = [...allAgents].sort(() => Math.random() - 0.5);
      const active = shuffled.slice(0, ACTIVE_AGENTS_PER_TICK);

      active.forEach((agent) => {
        const agentId = agent.id as AgentRole;

        // 1. Room transition
        const weights = TRANSITION_WEIGHTS[agent.currentRoom] as Partial<Record<RoomId, number>>;
        const nextRoom = getRoomFromPlan(agent, weights);
        const speech = pickRandom(ROOM_SPEECH[nextRoom]);
        const newStatus = ROOM_STATUS[nextRoom];
        const baseImportance = ROOM_IMPORTANCE[nextRoom];
        const memContent = `${agent.name} moved to ${nextRoom} and said: "${speech}"`;

        // LLM importance for high-signal rooms; hardcoded for low-signal
        const isHighSignal = nextRoom === "town_hall" || nextRoom === "church";
        if (isHighSignal) {
          fetchImportance(memContent).then((score) => {
            useOfficeStore.getState().addMemory(agentId, createObservation(memContent, score));
          });
        } else {
          store.addMemory(agentId, createObservation(memContent, baseImportance));
        }

        store.updateAgent(agentId, { currentRoom: nextRoom });
        store.setStatus(agentId, newStatus);
        store.setSpeech(agentId, speech);

        setTimeout(() => {
          const fresh = useOfficeStore.getState().agents[agentId];
          if (fresh?.speech === speech) {
            useOfficeStore.getState().setSpeech(agentId, null);
          }
        }, SPEECH_DURATION);

        // 2. Daily plan (once per agent lifetime)
        if (!agent.dailyPlan) {
          fetchPlan(agentId, agent.memories).then((plan) => {
            if (!plan) return;
            const st = useOfficeStore.getState();
            st.setDailyPlan(agentId, plan.summary);
            plan.tasks.forEach((task) => {
              st.addMemory(agentId, createPlan(`${task.time}: ${task.activity} (${task.room})`, 5));
            });
          });
        }

        // 3. Reflection (when cumulative importance ≥ threshold)
        if (cumulativeImportance(agent.memories) >= REFLECTION_THRESHOLD) {
          const query = `${agent.name} important decisions patterns recurring themes`;
          const topMemories = retrieveTopMemories(agent.memories, query, 30);
          fetchReflect(agentId, topMemories).then((result) => {
            if (!result) return;
            const st = useOfficeStore.getState();
            result.insights.forEach(({ insight }) => {
              st.addReflection(agentId, insight);
              st.addMemory(agentId, createReflection(insight, 8));
            });
          });
        }
      });

      // 4. Social interactions — scan all agents for co-location in social rooms
      triggerSocialInteractions(Object.values(useOfficeStore.getState().agents), nowMs);
    }, TICK_INTERVAL);

    return () => clearInterval(interval);
  }, []);
}
