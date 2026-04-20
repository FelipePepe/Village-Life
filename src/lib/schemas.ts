import { z } from "zod";

export const ROOM_IDS = ["plaza","tavern","blacksmith_shop","farm","market","church","inn","town_hall","guard_post","forest"] as const;
export const SELECTABLE_ROLE_IDS = [
  "blacksmith",
  "innkeeper",
  "farmer",
  "guard",
  "merchant",
  "healer",
  "mayor",
  "baker",
  "hunter",
] as const;

// ── Role assembly (Year 0) ────────────────────────────────────────────
export const RoleAssignmentSchema = z.object({
  agentId: z.string(),
  role: z.enum(SELECTABLE_ROLE_IDS),
  reasoning: z.string(),
});

export const GOVERNMENT_REGIMES = ["democracy", "monarchy", "autocracy"] as const;
export type GovernmentRegime = (typeof GOVERNMENT_REGIMES)[number];

export const RoleAssemblyOutputSchema = z.object({
  summary: z.string(),
  dialogue: z.array(z.object({ speaker: z.string(), line: z.string() })).min(2).max(20),
  assignments: z.array(RoleAssignmentSchema).min(1),
  regime: z.enum(GOVERNMENT_REGIMES).optional(),
  taxRatePerHour: z.number().int().min(0).max(10).optional(),
});

export type RoleAssemblyOutput = z.infer<typeof RoleAssemblyOutputSchema>;

// ── Plan ──────────────────────────────────────────────────────────────
export const PlanTaskSchema = z.object({
  time:     z.string().describe("e.g. '9:00 AM'"),
  activity: z.string().describe("What the agent does"),
  room:     z.enum(ROOM_IDS),
});

export const PlanOutputSchema = z.object({
  summary: z.string().describe("One-sentence description of the agent's day"),
  tasks:   z.array(PlanTaskSchema).min(3).max(8),
});

export type PlanOutput = z.infer<typeof PlanOutputSchema>;

// ── Reflection (with provenance — Park et al. §4.2) ───────────────────
export const ReflectionInsightSchema = z.object({
  insight:   z.string().describe("High-level insight synthesized from memories"),
  sourceIds: z.array(z.string()).describe("IDs of memory objects that support this insight"),
});

export const ReflectionOutputSchema = z.object({
  insights: z.array(ReflectionInsightSchema).min(1).max(5),
});

export type ReflectionOutput = z.infer<typeof ReflectionOutputSchema>;

// ── Chat ──────────────────────────────────────────────────────────────
export const ChatLineSchema = z.object({
  speaker: z.string(),
  line:    z.string(),
});

export const ChatOutputSchema = z.object({
  dialogue:            z.array(ChatLineSchema).min(2).max(6),
  relationshipUpdate1: z.string().optional().describe("How agent1 now perceives agent2 (one sentence)"),
  relationshipUpdate2: z.string().optional().describe("How agent2 now perceives agent1 (one sentence)"),
});

export type ChatOutput = z.infer<typeof ChatOutputSchema>;

export const PlayerChatOutputSchema = z.object({
  reply: z.string().min(1),
  relationshipUpdate: z.string().optional(),
  action: z.object({
    room: z.enum(ROOM_IDS),
    activity: z.string().min(1),
  }).optional(),
});

export type PlayerChatOutput = z.infer<typeof PlayerChatOutputSchema>;

// ── Importance score ───────────────────────────────────────────────────
export const ImportanceOutputSchema = z.object({
  score:  z.number().int().min(1).max(10),
  reason: z.string().optional(),
});

export type ImportanceOutput = z.infer<typeof ImportanceOutputSchema>;
