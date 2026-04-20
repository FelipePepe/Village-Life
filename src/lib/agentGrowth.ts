import type { Agent, AgentGrowth } from "@/types/agent";

const ROLE_BASELINES: Partial<Record<NonNullable<Agent["role"]>, AgentGrowth>> = {
  blacksmith: { social: 16, craft: 34, governance: 4, survival: 10, memory: 8 },
  innkeeper: { social: 34, craft: 14, governance: 8, survival: 8, memory: 12 },
  farmer: { social: 12, craft: 18, governance: 4, survival: 26, memory: 8 },
  guard: { social: 10, craft: 14, governance: 8, survival: 30, memory: 8 },
  merchant: { social: 30, craft: 18, governance: 10, survival: 10, memory: 10 },
  healer: { social: 18, craft: 24, governance: 6, survival: 16, memory: 14 },
  mayor: { social: 24, craft: 8, governance: 36, survival: 8, memory: 16 },
  baker: { social: 18, craft: 28, governance: 4, survival: 10, memory: 10 },
  priest: { social: 18, craft: 12, governance: 18, survival: 8, memory: 22 },
  hunter: { social: 8, craft: 12, governance: 2, survival: 34, memory: 10 },
  villager: { social: 16, craft: 12, governance: 4, survival: 16, memory: 8 },
};

export const DEFAULT_AGENT_GROWTH: AgentGrowth = {
  social: 8,
  craft: 8,
  governance: 4,
  survival: 8,
  memory: 8,
};

function clampGrowth(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createInitialGrowth(role: Agent["role"]): AgentGrowth {
  return {
    ...DEFAULT_AGENT_GROWTH,
    ...(role ? ROLE_BASELINES[role] : null),
  };
}

export function ensureAgentGrowth(agent: Pick<Agent, "role" | "growth">): AgentGrowth {
  return {
    ...createInitialGrowth(agent.role),
    ...(agent.growth ?? null),
  };
}

export function summarizeAgentGrowth(agent: Pick<Agent, "role" | "growth">): string {
  const growth = ensureAgentGrowth(agent);
  const ranked = Object.entries(growth)
    .sort((first, second) => second[1] - first[1])
    .slice(0, 2)
    .map(([stat, value]) => `${stat} ${value}`);

  return ranked.join(", ");
}

export function advanceGrowthForAgent(agent: Agent): AgentGrowth {
  const growth = ensureAgentGrowth(agent);

  switch (agent.status) {
    case "chatting":
      growth.social += 1;
      break;
    case "working":
      if (agent.role === "mayor" || agent.role === "priest") {
        growth.governance += 1;
      } else if (agent.role === "hunter" || agent.role === "guard" || agent.currentRoom === "forest") {
        growth.survival += 1;
      } else {
        growth.craft += 1;
      }
      break;
    case "walking":
      growth.survival += agent.currentRoom === "forest" ? 1 : 0;
      break;
    case "thinking":
      growth.memory += 1;
      break;
  }

  if (agent.memories.length >= 10 && agent.memories.length % 8 === 0) {
    growth.memory += 1;
  }

  const next = {
    social: clampGrowth(growth.social),
    craft: clampGrowth(growth.craft),
    governance: clampGrowth(growth.governance),
    survival: clampGrowth(growth.survival),
    memory: clampGrowth(growth.memory),
  };

  agent.growth = next;
  return next;
}
