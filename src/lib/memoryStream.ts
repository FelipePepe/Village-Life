import type { Memory } from "@/types/agent";

let _counter = 0;

function createMemory(
  content: string,
  type: Memory["type"],
  importance: number
): Memory {
  const now = Date.now();
  return {
    id: `mem-${now}-${_counter++}`,
    timestamp: now,
    lastAccessed: now,
    content,
    type,
    importance: Math.max(1, Math.min(10, importance)),
  };
}

export const createObservation = (content: string, importance: number) =>
  createMemory(content, "observation", importance);

export const createReflection = (content: string, importance: number) =>
  createMemory(content, "reflection", importance);

export const createPlan = (content: string, importance: number) =>
  createMemory(content, "plan", importance);

export function getRecentMemories(memories: Memory[], limit = 10): Memory[] {
  return [...memories].sort((a, b) => b.lastAccessed - a.lastAccessed).slice(0, limit);
}

export function getImportantMemories(memories: Memory[], minImportance = 7): Memory[] {
  return memories.filter((m) => m.importance >= minImportance);
}

export function cumulativeImportance(memories: Memory[]): number {
  return memories.reduce((sum, m) => sum + m.importance, 0);
}
