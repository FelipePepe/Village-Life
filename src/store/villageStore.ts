import { create } from "zustand";
import { Agent, AgentDirective, AgentRole, AgentStatus, Memory, PlayerChatMessage, VillageEvent } from "@/types/agent";
import { buildVillagerAgent, INITIAL_AGENTS } from "@/lib/agents";

// Keyed by agent id for O(1) lookups
type AgentMap = Record<string, Agent>;

interface VillageStore {
  agents: AgentMap;
  agentDirectives: Partial<Record<AgentRole, AgentDirective>>;
  chatHistory: Record<AgentRole, PlayerChatMessage[]>;
  tick: number;
  simulationTimeMinutes: number;
  selectedAgent: AgentRole | null;
  activeEvent: VillageEvent | null;

  updateAgent: (id: AgentRole, patch: Partial<Agent>) => void;
  setAgentDirective: (id: AgentRole, directive: AgentDirective | null) => void;
  setStatus: (id: AgentRole, status: AgentStatus) => void;
  setSpeech: (id: AgentRole, text: string | null) => void;
  addMemory: (id: AgentRole, memory: Memory) => void;
  addTokens: (id: AgentRole, count: number) => void;
  setDailyPlan: (id: AgentRole, plan: string | null) => void;
  addReflection: (id: AgentRole, reflection: string) => void;
  updateRelationship: (id: AgentRole, otherName: string, perception: string) => void;
  appendChatMessage: (id: AgentRole, message: PlayerChatMessage) => void;
  advanceSimulationTime: (minutes: number) => void;
  skipToDawn: () => void;
  selectAgent: (id: AgentRole | null) => void;
  setActiveEvent: (event: VillageEvent | null) => void;
  syncVillagerIdentity: (login: string | null) => void;
  incrementTick: () => void;
}

const toMap = (agents: Agent[]): AgentMap =>
  Object.fromEntries(agents.map((a) => [a.id, a]));

const emptyChatHistory = (): Record<AgentRole, PlayerChatMessage[]> => ({
  blacksmith: [],
  innkeeper: [],
  farmer: [],
  guard: [],
  merchant: [],
  healer: [],
  mayor: [],
  baker: [],
  priest: [],
  hunter: [],
  villager: [],
});

const initialSimulationTimeMinutes = (() => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
})();

export const useVillageStore = create<VillageStore>((set) => ({
  agents: toMap(INITIAL_AGENTS),
  agentDirectives: {},
  chatHistory: emptyChatHistory(),
  tick: 0,
  simulationTimeMinutes: initialSimulationTimeMinutes,
  selectedAgent: null,
  activeEvent: null,

  updateAgent: (id, patch) =>
    set((s) => ({
      agents: { ...s.agents, [id]: { ...s.agents[id], ...patch } },
    })),

  setAgentDirective: (id, directive) =>
    set((s) => {
      const next = { ...s.agentDirectives };
      if (directive) {
        next[id] = directive;
      } else {
        delete next[id];
      }

      return { agentDirectives: next };
    }),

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

  appendChatMessage: (id, message) =>
    set((s) => ({
      chatHistory: {
        ...s.chatHistory,
        [id]: [...s.chatHistory[id], message],
      },
    })),

  advanceSimulationTime: (minutes) =>
    set((s) => ({
      simulationTimeMinutes: s.simulationTimeMinutes + minutes,
    })),

  skipToDawn: () =>
    set((s) => {
      const currentMinutes = ((s.simulationTimeMinutes % 1440) + 1440) % 1440;
      const dawnMinutes = 6 * 60;
      const advanceBy =
        currentMinutes < dawnMinutes
          ? dawnMinutes - currentMinutes
          : 1440 - currentMinutes + dawnMinutes;

      return {
        simulationTimeMinutes: s.simulationTimeMinutes + advanceBy,
      };
    }),

  selectAgent: (selectedAgent) => set({ selectedAgent }),
  setActiveEvent: (activeEvent) => set({ activeEvent }),
  syncVillagerIdentity: () =>
    set((s) => ({
      agents: {
        ...s.agents,
        villager: {
          ...s.agents.villager,
          name: buildVillagerAgent().name,
        },
      },
    })),

  incrementTick: () => set((s) => ({ tick: s.tick + 1 })),
}));
