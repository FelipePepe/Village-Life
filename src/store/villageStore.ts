import { create } from "zustand";
import { Agent, AgentRole, AgentStatus, Memory } from "@/types/agent";
import { INITIAL_AGENTS } from "@/lib/agents";

// Keyed by agent id for O(1) lookups
type AgentMap = Record<string, Agent>;

interface VillageStore {
  agents: AgentMap;
  tick: number;
  selectedAgent: AgentRole | null;

  updateAgent: (id: AgentRole, patch: Partial<Agent>) => void;
  setStatus: (id: AgentRole, status: AgentStatus) => void;
  setSpeech: (id: AgentRole, text: string | null) => void;
  addMemory: (id: AgentRole, memory: Memory) => void;
  addTokens: (id: AgentRole, count: number) => void;
  setDailyPlan: (id: AgentRole, plan: string | null) => void;
  addReflection: (id: AgentRole, reflection: string) => void;
  updateRelationship: (id: AgentRole, otherName: string, perception: string) => void;
  selectAgent: (id: AgentRole | null) => void;
  incrementTick: () => void;
}

const toMap = (agents: Agent[]): AgentMap =>
  Object.fromEntries(agents.map((a) => [a.id, a]));

export const useVillageStore = create<VillageStore>((set) => ({
  agents: toMap(INITIAL_AGENTS),
  tick: 0,
  selectedAgent: null,

  updateAgent: (id, patch) =>
    set((s) => ({
      agents: { ...s.agents, [id]: { ...s.agents[id], ...patch } },
    })),

  setStatus: (id, status) =>
    set((s) => ({
      agents: { ...s.agents, [id]: { ...s.agents[id], status } },
    })),

  setSpeech: (id, speech) =>
    set((s) => ({
      agents: { ...s.agents, [id]: { ...s.agents[id], speech } },
    })),

  addMemory: (id, memory) =>
    set((s) => ({
      agents: {
        ...s.agents,
        [id]: {
          ...s.agents[id],
          memories: [...s.agents[id].memories, memory],
        },
      },
    })),

  addTokens: (id, count) =>
    set((s) => ({
      agents: {
        ...s.agents,
        [id]: {
          ...s.agents[id],
          tokensUsed: s.agents[id].tokensUsed + count,
        },
      },
    })),

  setDailyPlan: (id, dailyPlan) =>
    set((s) => ({
      agents: { ...s.agents, [id]: { ...s.agents[id], dailyPlan } },
    })),

  addReflection: (id, reflection) =>
    set((s) => ({
      agents: {
        ...s.agents,
        [id]: {
          ...s.agents[id],
          reflections: [...s.agents[id].reflections, reflection],
        },
      },
    })),

  updateRelationship: (id, otherName, perception) =>
    set((s) => ({
      agents: {
        ...s.agents,
        [id]: {
          ...s.agents[id],
          relationships: { ...s.agents[id].relationships, [otherName]: perception },
        },
      },
    })),

  selectAgent: (selectedAgent) => set({ selectedAgent }),

  incrementTick: () => set((s) => ({ tick: s.tick + 1 })),
}));
