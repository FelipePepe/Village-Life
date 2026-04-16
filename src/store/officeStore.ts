import { create } from "zustand";
import { Agent, AgentRole, AgentStatus, Position, RoomId, Memory } from "@/types/agent";
import { INITIAL_AGENTS } from "@/lib/agents";

interface OfficeStore {
  agents: Agent[];
  tick: number;

  updateAgent: (id: AgentRole, patch: Partial<Agent>) => void;
  moveAgent: (id: AgentRole, position: Position, room: RoomId) => void;
  setStatus: (id: AgentRole, status: AgentStatus) => void;
  setSpeech: (id: AgentRole, text: string | null) => void;
  addMemory: (id: AgentRole, memory: Memory) => void;
  addTokens: (id: AgentRole, count: number) => void;
  incrementTick: () => void;
}

export const useOfficeStore = create<OfficeStore>((set) => ({
  agents: INITIAL_AGENTS,
  tick: 0,

  updateAgent: (id, patch) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    })),

  moveAgent: (id, position, room) =>
    set((s) => ({
      agents: s.agents.map((a) =>
        a.id === id ? { ...a, position, currentRoom: room } : a
      ),
    })),

  setStatus: (id, status) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === id ? { ...a, status } : a)),
    })),

  setSpeech: (id, speechBubble) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === id ? { ...a, speechBubble } : a)),
    })),

  addMemory: (id, memory) =>
    set((s) => ({
      agents: s.agents.map((a) =>
        a.id === id ? { ...a, memories: [...a.memories, memory] } : a
      ),
    })),

  addTokens: (id, count) =>
    set((s) => ({
      agents: s.agents.map((a) =>
        a.id === id ? { ...a, tokensUsed: a.tokensUsed + count } : a
      ),
    })),

  incrementTick: () => set((s) => ({ tick: s.tick + 1 })),
}));
