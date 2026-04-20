"use client";

import { useEffect } from "react";
import { dispatchReauthRequired } from "@/lib/authEvents";
import { createObservation, createPlan, createReflection, cumulativeImportance } from "@/lib/memoryStream";
import { applyYearZeroAssemblyResult, buildYearZeroAssemblyParticipants, needsYearZeroAssembly } from "@/lib/yearZeroAssembly";
import type { ChatOutput, ImportanceOutput, PlanOutput, ReflectionOutput, RoleAssemblyOutput } from "@/lib/schemas";
import { useVillageStore } from "@/store/villageStore";
import type { Agent, RoomId } from "@/types/agent";
import type { WorldSnapshot } from "@/types/world";
import { TICK_INTERVAL_MS } from "@/lib/simulation";

const REAUTH_MESSAGE = "Tu sesión ya no es válida. Inicia una nueva sesión con GitHub.";
const MAX_PLANS_PER_TICK = 3;
const SOCIAL_CHAT_CHANCE = 0.4;
const CHAT_COOLDOWN_TICKS = 3;
const REFLECTION_COOLDOWN_TICKS = 24;
const REFLECTION_IMPORTANCE_THRESHOLD = 150;
const SOCIAL_ROOMS = new Set<RoomId>(["plaza", "tavern", "market", "inn", "town_hall"]);

const lastPlannedDay = new Map<string, number>();
const lastChatAtTick = new Map<string, number>();
const lastReflectionAtTick = new Map<string, number>();

let tickInFlight = false;

type ApiErrorResponse = {
  error?: string;
  detail?: unknown;
};

type PlanRouteResponse = PlanOutput & { tokensUsed?: number };
type ChatRouteResponse = ChatOutput & { tokensUsed?: number };
type ReflectionRouteResponse = ReflectionOutput & { tokensUsed?: number };
type ImportanceRouteResponse = ImportanceOutput & { tokensUsed?: number };
type RoleAssemblyRouteResponse = RoleAssemblyOutput & { tokensUsed?: number };

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function currentHour(simulationTimeMinutes: number) {
  const normalized = ((simulationTimeMinutes % 1440) + 1440) % 1440;
  return Math.floor(normalized / 60);
}

function currentDay(simulationTimeMinutes: number) {
  return Math.floor(simulationTimeMinutes / 1440);
}

function isNight(simulationTimeMinutes: number) {
  const hour = currentHour(simulationTimeMinutes);
  return hour >= 21 || hour < 6;
}

function pairKey(agent1Id: string, agent2Id: string) {
  return [agent1Id, agent2Id].sort().join(":");
}

function planMemoryContent(task: PlanOutput["tasks"][number]) {
  return `${task.time}: ${task.activity} (${task.room})`;
}

function pickSpeechLine(agent: Agent, dialogue: ChatOutput["dialogue"], fallbackIndex: number) {
  const line = dialogue.find((entry) => entry.speaker.trim().toLowerCase() === agent.name.trim().toLowerCase());
  return line?.line ?? dialogue[fallbackIndex]?.line ?? dialogue[0]?.line ?? null;
}

async function postJson<T>(url: string, label: string, body: unknown): Promise<T | null> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (response.status === 401) {
      dispatchReauthRequired(REAUTH_MESSAGE);
      return null;
    }

    const data = await response.json().catch(() => null) as (T & ApiErrorResponse) | null;
    if (!response.ok || !data) {
      console.error(`[useAgentTick] ${label} failed`, data?.error ?? response.statusText);
      return null;
    }

    return data;
  } catch (error) {
    console.error(`[useAgentTick] ${label} request failed`, error);
    return null;
  }
}

async function requestWorldTick(options?: { skipToDawn?: boolean }): Promise<WorldSnapshot | null> {
  try {
    const response = await fetch("/api/world", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "tick",
        skipToDawn: options?.skipToDawn ?? false,
      }),
    });

    if (response.status === 401) {
      dispatchReauthRequired(REAUTH_MESSAGE);
      return null;
    }

    const data = await response.json() as {
      error?: string;
      snapshot?: WorldSnapshot;
    };

    if (!response.ok || !data.snapshot) {
      console.error("[useAgentTick] world tick failed", data.error);
      return null;
    }

    return data.snapshot;
  } catch (error) {
    console.error("[useAgentTick] world tick request failed", error);
    return null;
  }
}

async function saveWorldSnapshot(snapshot: WorldSnapshot) {
  const response = await postJson<{ ok: true }>("/api/world", "world save", {
    mode: "snapshot",
    snapshot,
  });
  return response?.ok === true;
}

async function runYearZeroAssembly(snapshot: WorldSnapshot) {
  if (!needsYearZeroAssembly(snapshot)) {
    return { changed: false, snapshot };
  }

  const participants = buildYearZeroAssemblyParticipants(snapshot);
  snapshot.assemblyStatus = "deliberating";

  const response = await postJson<RoleAssemblyRouteResponse>("/api/village/role-assembly", "year0 assembly", {
    participants: participants.map((agent) => ({
      agentId: agent.id,
      memories: agent.memories,
      personaNote: agent.personaNote,
    })),
  });

  if (!response) {
    snapshot.assemblyStatus = "idle";
    return { changed: false, snapshot };
  }

  const changed = applyYearZeroAssemblyResult(snapshot, response, response.tokensUsed ?? 0);
  if (!changed) {
    console.error("[useAgentTick] year0 assembly returned an incomplete or duplicate role assignment");
    snapshot.assemblyStatus = "idle";
    return { changed: false, snapshot };
  }

  return { changed: true, snapshot };
}

export async function prepareWorldSnapshot(snapshot: WorldSnapshot) {
  const preparedSnapshot = structuredClone(snapshot);
  const assembly = await runYearZeroAssembly(preparedSnapshot);
  if (!assembly.changed) {
    return snapshot;
  }

  const saved = await saveWorldSnapshot(preparedSnapshot);
  return saved ? preparedSnapshot : snapshot;
}

function choosePlanCandidates(snapshot: WorldSnapshot) {
  if (isNight(snapshot.simulationTimeMinutes)) {
    return [];
  }

  const day = currentDay(snapshot.simulationTimeMinutes);

  return shuffle(Object.values(snapshot.agents))
    .filter((agent) => {
      if (agent.playerControlled) {
        return false;
      }

      if (agent.lifeStage === "child") {
        return false;
      }

      const hasPlan = agent.memories.some((memory) => memory.type === "plan");
      return lastPlannedDay.get(agent.id) !== day || !agent.dailyPlan || !hasPlan;
    })
    .slice(0, MAX_PLANS_PER_TICK);
}

async function applyPlans(snapshot: WorldSnapshot) {
  const plannedAgentIds: string[] = [];
  let changed = false;

  await Promise.all(
    choosePlanCandidates(snapshot).map(async (agent) => {
      const response = await postJson<PlanRouteResponse>("/api/agent/plan", `plan ${agent.id}`, {
        agentId: agent.id,
        memories: agent.memories,
        personaNote: agent.personaNote,
      });

      if (!response) {
        return;
      }

      const planMemories = response.tasks.map((task) => createPlan(planMemoryContent(task), 6));
      snapshot.agents[agent.id] = {
        ...snapshot.agents[agent.id],
        dailyPlan: response.summary,
        memories: [
          ...snapshot.agents[agent.id].memories.filter((memory) => memory.type !== "plan"),
          ...planMemories,
        ],
        tokensUsed: snapshot.agents[agent.id].tokensUsed + (response.tokensUsed ?? 0),
      };

      plannedAgentIds.push(agent.id);
      changed = true;
    })
  );

  return { changed, plannedAgentIds };
}

function chooseChatPair(snapshot: WorldSnapshot) {
  if (Math.random() > SOCIAL_CHAT_CHANCE) {
    return null;
  }

  const socialGroups = new Map<RoomId, Agent[]>();
  for (const agent of Object.values(snapshot.agents)) {
    if (agent.playerControlled || !SOCIAL_ROOMS.has(agent.currentRoom)) {
      continue;
    }

    const group = socialGroups.get(agent.currentRoom) ?? [];
    group.push(agent);
    socialGroups.set(agent.currentRoom, group);
  }

  const pairs: Array<[Agent, Agent]> = [];
  for (const group of socialGroups.values()) {
    const shuffled = shuffle(group);
    for (let first = 0; first < shuffled.length - 1; first += 1) {
      for (let second = first + 1; second < shuffled.length; second += 1) {
        const key = pairKey(shuffled[first].id, shuffled[second].id);
        const lastTick = lastChatAtTick.get(key);
        if (lastTick !== undefined && snapshot.tick - lastTick < CHAT_COOLDOWN_TICKS) {
          continue;
        }
        pairs.push([shuffled[first], shuffled[second]]);
      }
    }
  }

  return shuffle(pairs)[0] ?? null;
}

async function applyChat(snapshot: WorldSnapshot) {
  const pair = chooseChatPair(snapshot);
  if (!pair) {
    return { changed: false, chattedPairKey: null as string | null, touchedAgentIds: [] as string[] };
  }

  const [agent1, agent2] = pair;
  const chat = await postJson<ChatRouteResponse>("/api/agent/chat", `chat ${agent1.id}/${agent2.id}`, {
    agent1Id: agent1.id,
    agent2Id: agent2.id,
    memories1: agent1.memories,
    memories2: agent2.memories,
    personaNote1: agent1.personaNote,
    personaNote2: agent2.personaNote,
    currentRoom1: agent1.currentRoom,
    currentRoom2: agent2.currentRoom,
    status1: agent1.status,
    status2: agent2.status,
  });

  if (!chat) {
    return { changed: false, chattedPairKey: null as string | null, touchedAgentIds: [] as string[] };
  }

  const dialogueSummary = `${agent1.name} y ${agent2.name} hablaron en ${agent1.currentRoom}: ${chat.dialogue
    .map((entry) => `${entry.speaker}: ${entry.line}`)
    .join(" ")}`;
  const importance = await postJson<ImportanceRouteResponse>("/api/agent/importance", "chat importance", {
    content: dialogueSummary,
  });
  const chatTokens = chat.tokensUsed ?? 0;
  const importanceTokens = importance?.tokensUsed ?? 0;
  const memory1 = createObservation(dialogueSummary, importance?.score ?? 5);
  const memory2 = createObservation(dialogueSummary, importance?.score ?? 5);

  snapshot.agents[agent1.id] = {
    ...snapshot.agents[agent1.id],
    status: "chatting",
    speech: pickSpeechLine(snapshot.agents[agent1.id], chat.dialogue, 0),
    currentTask: `charlando con ${agent2.name.toLowerCase()}`,
    memories: [...snapshot.agents[agent1.id].memories, memory1],
    relationships: chat.relationshipUpdate1
      ? { ...snapshot.agents[agent1.id].relationships, [agent2.name]: chat.relationshipUpdate1 }
      : snapshot.agents[agent1.id].relationships,
    tokensUsed:
      snapshot.agents[agent1.id].tokensUsed +
      Math.ceil(chatTokens / 2) +
      Math.ceil(importanceTokens / 2),
  };
  snapshot.agents[agent2.id] = {
    ...snapshot.agents[agent2.id],
    status: "chatting",
    speech: pickSpeechLine(snapshot.agents[agent2.id], chat.dialogue, chat.dialogue.length - 1),
    currentTask: `charlando con ${agent1.name.toLowerCase()}`,
    memories: [...snapshot.agents[agent2.id].memories, memory2],
    relationships: chat.relationshipUpdate2
      ? { ...snapshot.agents[agent2.id].relationships, [agent1.name]: chat.relationshipUpdate2 }
      : snapshot.agents[agent2.id].relationships,
    tokensUsed:
      snapshot.agents[agent2.id].tokensUsed +
      Math.floor(chatTokens / 2) +
      Math.floor(importanceTokens / 2),
  };

  return {
    changed: true,
    chattedPairKey: pairKey(agent1.id, agent2.id),
    touchedAgentIds: [agent1.id, agent2.id],
  };
}

function chooseReflectionCandidate(snapshot: WorldSnapshot, preferredAgentIds: string[]) {
  const preferred = preferredAgentIds
    .map((agentId) => snapshot.agents[agentId])
    .filter(Boolean);
  const pool = preferred.length > 0 ? preferred : Object.values(snapshot.agents);

  return pool
    .filter((agent) => {
      if (agent.playerControlled) {
        return false;
      }

      const lastTick = lastReflectionAtTick.get(agent.id);
      return (
        cumulativeImportance(agent.memories) >= REFLECTION_IMPORTANCE_THRESHOLD &&
        (lastTick === undefined || snapshot.tick - lastTick >= REFLECTION_COOLDOWN_TICKS)
      );
    })
    .sort((left, right) => cumulativeImportance(right.memories) - cumulativeImportance(left.memories))[0] ?? null;
}

async function applyReflection(snapshot: WorldSnapshot, preferredAgentIds: string[]) {
  const agent = chooseReflectionCandidate(snapshot, preferredAgentIds);
  if (!agent) {
    return { changed: false, reflectedAgentId: null as string | null };
  }

  const reflection = await postJson<ReflectionRouteResponse>("/api/agent/reflect", `reflect ${agent.id}`, {
    agentId: agent.id,
    memories: agent.memories,
    personaNote: agent.personaNote,
  });

  if (!reflection) {
    return { changed: false, reflectedAgentId: null as string | null };
  }

  const knownReflections = new Set(snapshot.agents[agent.id].reflections);
  const freshInsights = reflection.insights.filter(({ insight }) => !knownReflections.has(insight));
  if (freshInsights.length === 0) {
    snapshot.agents[agent.id] = {
      ...snapshot.agents[agent.id],
      tokensUsed: snapshot.agents[agent.id].tokensUsed + (reflection.tokensUsed ?? 0),
    };
    return { changed: true, reflectedAgentId: agent.id };
  }

  snapshot.agents[agent.id] = {
    ...snapshot.agents[agent.id],
    reflections: [...snapshot.agents[agent.id].reflections, ...freshInsights.map(({ insight }) => insight)],
    memories: [
      ...snapshot.agents[agent.id].memories,
      ...freshInsights.map(({ insight }) => createReflection(insight, 8)),
    ],
    tokensUsed: snapshot.agents[agent.id].tokensUsed + (reflection.tokensUsed ?? 0),
  };

  return { changed: true, reflectedAgentId: agent.id };
}

async function enrichSnapshotWithLlm(snapshot: WorldSnapshot) {
  const planResult = await applyPlans(snapshot);
  const chatResult = await applyChat(snapshot);
  const reflectionResult = await applyReflection(snapshot, [
    ...planResult.plannedAgentIds,
    ...chatResult.touchedAgentIds,
  ]);

  return {
    changed: planResult.changed || chatResult.changed || reflectionResult.changed,
    plannedAgentIds: planResult.plannedAgentIds,
    chattedPairKey: chatResult.chattedPairKey,
    reflectedAgentId: reflectionResult.reflectedAgentId,
  };
}

export async function runSimulationStep(options?: { skipToDawn?: boolean }) {
  if (tickInFlight) {
    return;
  }

  tickInFlight = true;

  try {
    const snapshot = await requestWorldTick(options);
    if (!snapshot) {
      return;
    }

    const preparedSnapshot = await prepareWorldSnapshot(snapshot);
    const enrichedSnapshot = structuredClone(preparedSnapshot);
    const enrichment = await enrichSnapshotWithLlm(enrichedSnapshot);

    if (enrichment.changed) {
      const saved = await saveWorldSnapshot(enrichedSnapshot);
      if (!saved) {
        useVillageStore.getState().hydrateWorld(preparedSnapshot);
        return;
      }

      const day = currentDay(enrichedSnapshot.simulationTimeMinutes);
      for (const agentId of enrichment.plannedAgentIds) {
        lastPlannedDay.set(agentId, day);
      }
      if (enrichment.chattedPairKey) {
        lastChatAtTick.set(enrichment.chattedPairKey, enrichedSnapshot.tick);
      }
      if (enrichment.reflectedAgentId) {
        lastReflectionAtTick.set(enrichment.reflectedAgentId, enrichedSnapshot.tick);
      }

      useVillageStore.getState().hydrateWorld(enrichedSnapshot);
      return;
    }

    useVillageStore.getState().hydrateWorld(preparedSnapshot);
  } finally {
    tickInFlight = false;
  }
}

export function useAgentTick(enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    void runSimulationStep();

    const interval = setInterval(() => {
      void runSimulationStep();
    }, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [enabled]);
}
