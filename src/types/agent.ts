export type AgentRole =
  | "blacksmith"
  | "innkeeper"
  | "farmer"
  | "guard"
  | "merchant"
  | "healer"
  | "mayor"
  | "baker"
  | "priest"
  | "hunter"
  | "villager";

export type AgentId = string;

export type AgentStatus =
  | "idle"
  | "thinking"
  | "walking"
  | "working"
  | "eating"
  | "chatting"
  | "praying"
  | "sleeping";

export type RoomId =
  | "plaza"
  | "tavern"
  | "blacksmith_shop"
  | "farm"
  | "market"
  | "church"
  | "inn"
  | "town_hall"
  | "guard_post"
  | "forest"
  | "housing_north"
  | "housing_south";

export interface Position {
  x: number;
  y: number;
}

export interface Memory {
  id: string;
  timestamp: number;
  lastAccessed: number;   // updated each time this memory is retrieved (paper §4.1)
  content: string;
  type: "observation" | "reflection" | "plan";
  importance: number;     // 1–10
}

export interface AgentGrowth {
  social: number;
  craft: number;
  governance: number;
  survival: number;
  memory: number;
}

export type VillageEvent =
  | {
      type: "mayor-summons";
      callerId: "mayor";
      room: "plaza" | "town_hall";
      reason: string;
      announcedAt: number;
      expiresAt: number;
    }
  | {
      type: "church-service";
      callerId: "priest";
      room: "church";
      reason: string;
      announcedAt: number;
      expiresAt: number;
    };

export interface PlayerChatMessage {
  id: string;
  role: "user" | "agent";
  content: string;
  timestamp: number;
}

export interface AgentDirective {
  room: RoomId;
  activity: string;
  position: Position;
  ticksRemaining: number;
}

export type AgentActivitySource =
  | "directive"
  | "hunger"
  | "night"
  | "event"
  | "plan"
  | "routine"
  | "social";

export interface AgentActivityTrace {
  source: AgentActivitySource;
  reason: string;
  targetRoom: RoomId;
}

export const SELECTABLE_ROLES = [
  "blacksmith",
  "innkeeper",
  "farmer",
  "guard",
  "merchant",
  "healer",
  "mayor",
  "baker",
  "hunter",
] as const satisfies readonly AgentRole[];
export type SelectableRole = (typeof SELECTABLE_ROLES)[number];

export interface Agent {
  id: AgentId;
  role: AgentRole | null;
  homeId?: string | null;
  householdId?: string | null;
  ageYears?: number;
  lifeStage?: "child" | "young_adult" | "adult" | "elder";
  partnerId?: AgentId | null;
  parentIds?: AgentId[];
  childIds?: AgentId[];
  generation?: number;
  name: string;
  emoji: string;
  color: string;
  accentColor: string;
  status: AgentStatus;
  currentRoom: RoomId;
  position: Position;
  targetRoom?: RoomId | null;
  targetPosition?: Position | null;
  deskPosition: Position;
  tokensUsed: number;
  money: number;
  hunger: number;
  memories: Memory[];
  currentTask: string | null;
  activityTrace?: AgentActivityTrace | null;
  speech: string | null;
  dailyPlan: string | null;
  personaNote?: string | null;
  playerControlled?: boolean;
  reflections: string[];
  relationships: Record<string, string>;  // agentId → perception string
  growth?: AgentGrowth;
}

export const TILE_SIZE = 32;
export const MAP_COLS = 56;
export const MAP_ROWS = 36;
export const MAP_W = MAP_COLS * TILE_SIZE;
export const MAP_H = MAP_ROWS * TILE_SIZE;
