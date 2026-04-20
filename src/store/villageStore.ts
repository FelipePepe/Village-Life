import { create } from "zustand";
import { Agent, AgentDirective, AgentId, AgentStatus, Memory, PlayerChatMessage, VillageEvent } from "@/types/agent";
import { buildVillagerAgent, INITIAL_AGENTS } from "@/lib/agents";
import type {
  Building,
  GovernmentRegime,
  Household,
  RelationshipEdge,
  VillageExpansionState,
  VillageResources,
  WorldSnapshot,
} from "@/types/world";
import type { TileType } from "@/game/config";
import { createDefaultExpansionState } from "@/lib/expansion";

// Keyed by agent id for O(1) lookups
type AgentMap = Record<string, Agent>;

export type VillagePhase = "year0" | "established";
export type AssemblyStatus = "idle" | "gathering" | "deliberating" | "complete";

interface VillageStore {
  agents: AgentMap;
  agentDirectives: Record<string, AgentDirective>;
  chatHistory: Record<string, PlayerChatMessage[]>;
  buildings: Record<string, Building>;
  households: Record<string, Household>;
  relationshipEdges: Record<string, RelationshipEdge>;
  tiles: TileType[][];
  tilesVersion: number;
  resources: VillageResources;
  expansionState: VillageExpansionState;
  tick: number;
  simulationTimeMinutes: number;
  selectedAgent: AgentId | null;
  activeEvent: VillageEvent | null;
  villagePhase: VillagePhase;
  assemblyStatus: AssemblyStatus;
  laborTaxPerHour: number;
  treasuryBalance: number;
  regime: GovernmentRegime;
  worldLoaded: boolean;

  updateAgent: (id: AgentId, patch: Partial<Agent>) => void;
  setAgentDirective: (id: AgentId, directive: AgentDirective | null) => void;
  setStatus: (id: AgentId, status: AgentStatus) => void;
  setSpeech: (id: AgentId, text: string | null) => void;
  addMemory: (id: AgentId, memory: Memory) => void;
  addTokens: (id: AgentId, count: number) => void;
  setDailyPlan: (id: AgentId, plan: string | null) => void;
  addReflection: (id: AgentId, reflection: string) => void;
  updateRelationship: (id: AgentId, otherName: string, perception: string) => void;
  appendChatMessage: (id: AgentId, message: PlayerChatMessage) => void;
  advanceSimulationTime: (minutes: number) => void;
  skipToDawn: () => void;
  selectAgent: (id: AgentId | null) => void;
  setActiveEvent: (event: VillageEvent | null) => void;
  syncVillagerIdentity: (login: string | null) => void;
  incrementTick: () => void;
  setVillagePhase: (phase: VillagePhase) => void;
  setAssemblyStatus: (status: AssemblyStatus) => void;
  setTaxPolicy: (patch: Partial<Pick<VillageStore, "laborTaxPerHour" | "treasuryBalance" | "regime">>) => void;
  applyTreasuryDelta: (delta: number) => void;
  hydrateWorld: (snapshot: WorldSnapshot) => void;
}

const toMap = (agents: Agent[]): AgentMap =>
  Object.fromEntries(agents.map((a) => [a.id, a]));

const initialSimulationTimeMinutes = (() => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
})();

export const useVillageStore = create<VillageStore>((set) => ({
  agents: toMap(INITIAL_AGENTS),
  agentDirectives: {},
  chatHistory: {},
  buildings: {},
  households: {},
  relationshipEdges: {},
  tiles: [],
  tilesVersion: 0,
  resources: { wood: 0, stone: 0 },
  expansionState: createDefaultExpansionState(),
  tick: 0,
  simulationTimeMinutes: initialSimulationTimeMinutes,
  selectedAgent: null,
  activeEvent: null,
  villagePhase: "year0",
  assemblyStatus: "idle",
  laborTaxPerHour: 1,
  treasuryBalance: 0,
  regime: "democracy",
  worldLoaded: false,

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
        [id]: [...(s.chatHistory[id] ?? []), message],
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

  setVillagePhase: (villagePhase) => set({ villagePhase }),
  setAssemblyStatus: (assemblyStatus) => set({ assemblyStatus }),
  setTaxPolicy: (patch) => set(patch),
  applyTreasuryDelta: (delta) =>
    set((s) => ({
      treasuryBalance: s.treasuryBalance + delta,
    })),
  hydrateWorld: (snapshot) =>
    set({
      agents: snapshot.agents,
      agentDirectives: snapshot.agentDirectives,
      buildings: snapshot.buildings,
      households: snapshot.households,
      relationshipEdges: snapshot.relationshipEdges,
      tiles: snapshot.tiles,
      tilesVersion: snapshot.tilesVersion,
      resources: snapshot.resources,
      expansionState: snapshot.expansionState,
      simulationTimeMinutes: snapshot.simulationTimeMinutes,
      tick: snapshot.tick,
      activeEvent: snapshot.activeEvent,
      villagePhase: snapshot.villagePhase,
      assemblyStatus: snapshot.assemblyStatus,
      laborTaxPerHour: snapshot.taxPolicy.laborTaxPerHour,
      treasuryBalance: snapshot.taxPolicy.treasuryBalance,
      regime: snapshot.taxPolicy.regime,
      worldLoaded: true,
    }),
}));
