export type AgentRole =
  | "orchestrator"
  | "explore"
  | "spec"
  | "design"
  | "apply"
  | "verify"
  | "archive";

export type AgentStatus =
  | "idle"
  | "thinking"
  | "walking"
  | "eating"
  | "chatting";

export type RoomId =
  | "reception"
  | "desks"
  | "hallway"
  | "cafeteria"
  | "meeting";

export interface Position {
  x: number;
  y: number;
}

export interface Memory {
  id: string;
  timestamp: number;
  content: string;
  type: "observation" | "reflection" | "plan";
  importance: number; // 1–10
}

export interface Agent {
  id: AgentRole;
  name: string;
  emoji: string;
  color: string;      // Tailwind bg class
  accentColor: string; // hex for glow
  status: AgentStatus;
  currentRoom: RoomId;
  position: Position; // grid cell position in the office
  deskPosition: Position; // home desk position
  tokensUsed: number;
  memories: Memory[];
  currentTask: string | null;
  speechBubble: string | null;
}
