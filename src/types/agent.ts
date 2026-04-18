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
  | "forest";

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

export interface Agent {
  id: AgentRole;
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
  memories: Memory[];
  currentTask: string | null;
  activityTrace?: AgentActivityTrace | null;
  speech: string | null;
  dailyPlan: string | null;
  personaNote?: string | null;
  reflections: string[];
  relationships: Record<string, string>;  // agentId → perception string
}

export const TILE_SIZE = 32;
export const MAP_COLS = 42;
export const MAP_ROWS = 32;
export const MAP_W = MAP_COLS * TILE_SIZE;
export const MAP_H = MAP_ROWS * TILE_SIZE;
