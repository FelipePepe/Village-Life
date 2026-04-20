import {
  ChatOutputSchema,
  PlayerChatOutputSchema,
  PlanOutputSchema,
  RoleAssemblyOutputSchema,
  ROOM_IDS,
  SELECTABLE_ROLE_IDS,
  type ChatOutput,
  type PlayerChatOutput,
  type PlanOutput,
  type RoleAssemblyOutput,
} from "@/lib/schemas";
import type { RoomId } from "@/types/agent";

const ROOM_ALIASES: Record<string, RoomId> = {
  plaza: "plaza",
  square: "plaza",
  "market square": "plaza",
  tavern: "tavern",
  inn: "inn",
  blacksmith: "blacksmith_shop",
  forge: "blacksmith_shop",
  "blacksmith shop": "blacksmith_shop",
  blacksmith_shop: "blacksmith_shop",
  farm: "farm",
  fields: "farm",
  market: "market",
  church: "church",
  chapel: "church",
  "town hall": "town_hall",
  townhall: "town_hall",
  town_hall: "town_hall",
  council: "town_hall",
  "guard post": "guard_post",
  guardpost: "guard_post",
  guard_post: "guard_post",
  barracks: "guard_post",
  forest: "forest",
  woods: "forest",
};

type JsonRecord = Record<string, unknown>;

function extractJsonCandidate(raw: string): string {
  const trimmed = raw.trim();

  if (trimmed.startsWith("```")) {
    const withoutFence = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return withoutFence.trim();
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
}

function parseJsonRecord(raw: string): JsonRecord | null {
  try {
    const parsed = JSON.parse(extractJsonCandidate(raw)) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as JsonRecord)
      : null;
  } catch {
    return null;
  }
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function normalizeRoomId(value: unknown): RoomId | undefined {
  const room = asString(value)?.toLowerCase().replace(/[-\s]+/g, " ").trim();
  if (!room) return undefined;

  const direct = ROOM_IDS.find((candidate) => candidate === room.replace(/ /g, "_"));
  if (direct) return direct;

  return ROOM_ALIASES[room];
}

function normalizeDialogueEntry(value: unknown): { speaker: string; line: string } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const record = value as JsonRecord;
  const speaker = asString(record.speaker) ?? asString(record.name) ?? asString(record.character);
  const line = asString(record.line) ?? asString(record.text) ?? asString(record.reply) ?? asString(record.message);

  return speaker && line ? { speaker, line } : null;
}

export function normalizePlanOutput(raw: string): PlanOutput | null {
  const record = parseJsonRecord(raw);
  if (!record) return null;

  const tasksSource = [record.tasks, record.schedule, record.activities].find(Array.isArray);
  const tasks = (tasksSource ?? [])
    .map((task) => {
      if (!task || typeof task !== "object" || Array.isArray(task)) return null;

      const recordTask = task as JsonRecord;
      const time = asString(recordTask.time) ?? asString(recordTask.hour);
      const activity = asString(recordTask.activity) ?? asString(recordTask.task) ?? asString(recordTask.action);
      const room = normalizeRoomId(recordTask.room) ?? normalizeRoomId(recordTask.location);

      return time && activity && room ? { time, activity, room } : null;
    })
    .filter((task): task is NonNullable<typeof task> => task !== null)
    .slice(0, 8);

  const normalized = {
    summary: asString(record.summary) ?? asString(record.planSummary) ?? asString(record.description) ?? "Daily village routine",
    tasks,
  };

  const parsed = PlanOutputSchema.safeParse(normalized);
  return parsed.success ? parsed.data : null;
}

export function normalizeChatOutput(raw: string): ChatOutput | null {
  const record = parseJsonRecord(raw);
  if (!record) return null;

  const dialogueSource = [record.dialogue, record.lines, record.messages].find(Array.isArray);
  const dialogue = (dialogueSource ?? [])
    .map(normalizeDialogueEntry)
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .slice(0, 6);

  const normalized = {
    dialogue,
    relationshipUpdate1:
      asString(record.relationshipUpdate1) ??
      asString(record.relationship1) ??
      asString(record.perception1),
    relationshipUpdate2:
      asString(record.relationshipUpdate2) ??
      asString(record.relationship2) ??
      asString(record.perception2),
  };

  const parsed = ChatOutputSchema.safeParse(normalized);
  return parsed.success ? parsed.data : null;
}

export function normalizeRoleAssemblyOutput(raw: string): RoleAssemblyOutput | null {
  const record = parseJsonRecord(raw);
  if (!record) return null;

  const dialogueSource = [record.dialogue, record.lines, record.messages].find(Array.isArray);
  const dialogue = (dialogueSource ?? [])
    .map(normalizeDialogueEntry)
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .slice(0, 20);

  const assignmentsSource = [record.assignments, record.roles, record.decisions].find(Array.isArray);
  const assignments = (assignmentsSource ?? [])
    .map((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
      const rec = entry as JsonRecord;
      const agentId = asString(rec.agentId) ?? asString(rec.id) ?? asString(rec.agent);
      const roleRaw = asString(rec.role) ?? asString(rec.trade) ?? asString(rec.job);
      const role = roleRaw ? SELECTABLE_ROLE_IDS.find((r) => r === roleRaw.toLowerCase()) : undefined;
      const reasoning = asString(rec.reasoning) ?? asString(rec.reason) ?? asString(rec.why) ?? "";
      return agentId && role ? { agentId, role, reasoning } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const normalized = {
    summary: asString(record.summary) ?? asString(record.description) ?? "La asamblea reparte los oficios de la aldea.",
    dialogue,
    assignments,
  };

  const parsed = RoleAssemblyOutputSchema.safeParse(normalized);
  return parsed.success ? parsed.data : null;
}

export function normalizePlayerChatOutput(raw: string): PlayerChatOutput | null {
  const record = parseJsonRecord(raw);

  if (!record) {
    const textReply = extractJsonCandidate(raw).trim();
    const parsed = PlayerChatOutputSchema.safeParse({ reply: textReply });
    return parsed.success ? parsed.data : null;
  }

  const normalized = {
    reply:
      asString(record.reply) ??
      asString(record.message) ??
      asString(record.response) ??
      asString(record.text),
    relationshipUpdate:
      asString(record.relationshipUpdate) ??
      asString(record.relationship) ??
      asString(record.perception),
    action: (() => {
      const actionRecord =
        record.action && typeof record.action === "object" && !Array.isArray(record.action)
          ? (record.action as JsonRecord)
          : null;

      const room =
        normalizeRoomId(actionRecord?.room) ??
        normalizeRoomId(actionRecord?.destination) ??
        normalizeRoomId(actionRecord?.location);
      const activity =
        asString(actionRecord?.activity) ??
        asString(actionRecord?.task) ??
        asString(actionRecord?.reason);

      return room && activity ? { room, activity } : undefined;
    })(),
  };

  const parsed = PlayerChatOutputSchema.safeParse(normalized);
  return parsed.success ? parsed.data : null;
}
