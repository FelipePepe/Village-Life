import { Agent, AgentActivitySource, AgentRole, AgentStatus, Position, RoomId, VillageEvent } from "@/types/agent";
import { WALKABLE, MAP_COLS, MAP_ROWS } from "@/game/config";
import { buildOfficeTilemap } from "@/game/utils/tilemap";

const NAV_GRID = buildOfficeTilemap();

const NIGHT_SLEEP_SPOTS: Record<Exclude<AgentRole, "guard">, Position> = {
  blacksmith: { x: 7, y: 19 },
  innkeeper: { x: 8, y: 19 },
  farmer: { x: 9, y: 19 },
  merchant: { x: 10, y: 19 },
  healer: { x: 10, y: 20 },
  mayor: { x: 10, y: 22 },
  baker: { x: 8, y: 22 },
  priest: { x: 9, y: 22 },
  hunter: { x: 12, y: 22 },
  villager: { x: 7, y: 22 },
};

function isNightHour(hour: number) {
  return hour >= 21 || hour < 6;
}

function isWalkablePosition(position: Position): boolean {
  return (
    position.x >= 0 &&
    position.x < MAP_COLS &&
    position.y >= 0 &&
    position.y < MAP_ROWS &&
    WALKABLE.has(NAV_GRID[position.y][position.x])
  );
}

export const ROOM_WAYPOINTS: Record<RoomId, Position[]> = {
  plaza:          [{ x: 18, y: 13 }, { x: 20, y: 15 }, { x: 17, y: 16 }, { x: 21, y: 13 }, { x: 22, y: 16 }],
  tavern:         [{ x: 7, y: 4 }, { x: 10, y: 6 }, { x: 11, y: 10 }, { x: 14, y: 9 }],
  blacksmith_shop:[{ x: 35, y: 5 }, { x: 37, y: 7 }, { x: 38, y: 8 }, { x: 39, y: 9 }],
  farm:           [{ x: 7, y: 22 }, { x: 7, y: 25 }, { x: 7, y: 28 }, { x: 32, y: 23 }, { x: 32, y: 27 }],
  market:         [{ x: 15, y: 23 }, { x: 19, y: 23 }, { x: 23, y: 23 }, { x: 27, y: 23 }],
  church:         [{ x: 24, y: 11 }, { x: 25, y: 11 }, { x: 26, y: 10 }, { x: 27, y: 11 }],
  inn:            [{ x: 10, y: 19 }, { x: 10, y: 20 }, { x: 10, y: 22 }, { x: 12, y: 23 }],
  town_hall:      [{ x: 34, y: 23 }, { x: 35, y: 24 }, { x: 36, y: 18 }, { x: 38, y: 24 }],
  guard_post:     [{ x: 34, y: 28 }, { x: 35, y: 29 }, { x: 36, y: 28 }],
  forest:         [{ x: 2, y: 5 }, { x: 4, y: 8 }, { x: 3, y: 14 }, { x: 5, y: 20 }, { x: 2, y: 26 }],
};

export const TRANSITION_WEIGHTS: Record<RoomId, Partial<Record<RoomId, number>>> = {
  plaza:          { plaza: 10, tavern: 20, market: 25, church: 10, inn: 10, town_hall: 10, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 5 },
  tavern:         { plaza: 25, tavern: 20, market: 15, church: 5, inn: 15, town_hall: 5, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 0 },
  blacksmith_shop:{ plaza: 20, tavern: 15, market: 15, church: 5, inn: 5, town_hall: 10, blacksmith_shop: 20, farm: 5, guard_post: 10, forest: 5 },
  farm:           { plaza: 10, tavern: 10, market: 30, church: 10, inn: 5, town_hall: 5, blacksmith_shop: 5, farm: 20, guard_post: 5, forest: 10 },
  market:         { plaza: 25, tavern: 15, market: 20, church: 5, inn: 10, town_hall: 10, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 0 },
  church:         { plaza: 20, tavern: 5, market: 10, church: 25, inn: 10, town_hall: 15, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 5 },
  inn:            { plaza: 20, tavern: 25, market: 15, church: 10, inn: 10, town_hall: 5, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 5 },
  town_hall:      { plaza: 25, tavern: 10, market: 15, church: 15, inn: 5, town_hall: 15, blacksmith_shop: 5, farm: 5, guard_post: 10, forest: 0 },
  guard_post:     { plaza: 20, tavern: 10, market: 15, church: 5, inn: 5, town_hall: 15, blacksmith_shop: 10, farm: 5, guard_post: 20, forest: 15 },
  forest:         { plaza: 15, tavern: 15, market: 10, church: 5, inn: 10, town_hall: 5, blacksmith_shop: 10, farm: 10, guard_post: 10, forest: 20 },
};

export const ROOM_SPEECH: Record<RoomId, string[]> = {
  plaza:          ["¡Buenos días, vecinos!", "¿Escuchasteis las noticias?", "El mercado abre pronto.", "Qué buen día hace.", "¿Alguien vio al alcalde?"],
  tavern:         ["Una jarra de cerveza, por favor.", "¿Queda algún asiento libre?", "Oí que los bandidos se acercan...", "¡Por el reino!", "Esta noche hay buena comida."],
  blacksmith_shop:["El hierro no se forja solo.", "Este acero necesita más calor.", "Traedme más carbón.", "Entregad vuestras espadas para afilar.", "El yunque habla por sí solo."],
  farm:           ["La tierra está seca hoy.", "Buena cosecha se espera.", "Estas semillas son las mejores.", "El arado no descansa.", "¿Viste cómo creció el trigo?"],
  market:         ["¡Venid, venid! ¡Mejores precios!", "¿Cuánto por ese paño?", "Las especias llegaron de lejos.", "Negocio cerrado, ¡es un trato!", "Hoy el pan está recién hecho."],
  church:         ["Que la luz os guíe.", "Oremos juntos.", "La fe sostiene al pueblo.", "El solsticio se acerca.", "Paz a todos."],
  inn:            ["Esta cama es muy cómoda.", "¿Tenéis habitaciones libres?", "Lyra me curó la fiebre.", "Descansad, viajeros.", "El fuego de la posada calienta el alma."],
  town_hall:      ["El alcalde nos convoca.", "Hay que votar la nueva ley.", "Los impuestos son necesarios.", "¿Dónde están las actas del consejo?", "El orden es la base del pueblo."],
  guard_post:     ["¡Alto! ¿Quién va?", "Patrulla nocturna asignada.", "Sin novedades en el perímetro.", "Los lobos rondan de noche.", "¡Guardias, a vuestros puestos!"],
  forest:         ["El bosque guarda secretos.", "Hay rastros de lobo por aquí.", "La caza fue buena hoy.", "Silencio... algo se mueve.", "Las hierbas están frescas esta mañana."],
};

const ROLE_WORKPLACES: Record<AgentRole, RoomId> = {
  blacksmith: "blacksmith_shop",
  innkeeper: "tavern",
  farmer: "farm",
  guard: "guard_post",
  merchant: "market",
  healer: "inn",
  mayor: "town_hall",
  baker: "plaza",
  priest: "church",
  hunter: "forest",
  villager: "plaza",
};

const ROLE_WORK_TASKS: Record<AgentRole, string> = {
  blacksmith: "forging tools and weapons",
  innkeeper: "serving food and ale to guests",
  farmer: "tending crops and checking the harvest",
  guard: "patrolling and keeping watch",
  merchant: "trading goods with villagers",
  healer: "treating patients and preparing remedies",
  mayor: "handling village business and hearing petitions",
  baker: "selling bread and preparing fresh loaves",
  priest: "guiding prayer and tending the church",
  hunter: "tracking game and scouting the woods",
  villager: "walking the village and helping with odd jobs",
};

type PlannedTask = {
  hour: number;
  activity: string;
  room: RoomId;
};

export type TaskAssignment = {
  room: RoomId;
  activity: string;
  status: AgentStatus;
  position: Position;
  source: AgentActivitySource;
  reason: string;
};

function resolveHour(now: Date | number): number {
  if (typeof now === "number") {
    const minutes = ((now % 1440) + 1440) % 1440;
    return Math.floor(minutes / 60);
  }

  return now.getHours();
}

function parseTaskHour(content: string): number | null {
  const match = content.match(/(\d{1,2}):\d{2}\s*(AM|PM)?/i);
  if (!match) return null;

  let hour = Number.parseInt(match[1], 10);
  const meridiem = match[2]?.toUpperCase();

  if (meridiem === "PM" && hour < 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;

  return hour;
}

function parsePlanTask(content: string): PlannedTask | null {
  const hour = parseTaskHour(content);
  const roomMatch = content.match(/\(([^)]+)\)\s*$/);

  if (hour === null || !roomMatch) {
    return null;
  }

  const room = roomMatch[1] as RoomId;
  const activityPrefix = content.slice(0, roomMatch.index).trim();
  const activity = activityPrefix.replace(/^\d{1,2}:\d{2}\s*(?:AM|PM)?\s*:\s*/i, "").trim();

  return activity
    ? { hour, room, activity }
    : null;
}

function deriveStatus(role: AgentRole, room: RoomId, activity: string, hour: number): AgentStatus {
  const lower = activity.toLowerCase();

  if (room === "church" || lower.includes("pray")) return "praying";
  if (lower.includes("sleep") || lower.includes("resting") || (room === "inn" && isNightHour(hour))) {
    return "sleeping";
  }
  if (room === ROLE_WORKPLACES[role] && hour >= 8 && hour < 18) return "working";
  if (room === "tavern") return role === "innkeeper" ? "working" : "eating";
  if (room === "plaza") return "chatting";
  if (lower.includes("patrol") || lower.includes("scout") || lower.includes("track")) return "working";

  return "idle";
}

function normalizeTask(task: { room: RoomId; activity: string }, hour: number) {
  const lower = task.activity.toLowerCase();

  if (lower.includes("sleep") || lower.includes("resting") || (task.room === "inn" && isNightHour(hour))) {
    return {
      room: "inn" as RoomId,
      activity: task.activity,
    };
  }

  return task;
}

function samePosition(a: Position, b: Position) {
  return a.x === b.x && a.y === b.y;
}

function pickPositionForRoom(agent: Agent, room: RoomId, currentPosition?: Position): Position {
  const waypointPool =
    room === ROLE_WORKPLACES[agent.id]
      ? [agent.deskPosition, ...ROOM_WAYPOINTS[room]]
      : ROOM_WAYPOINTS[room];

  const uniqueWaypoints = waypointPool.filter(
    (position, index, all) =>
      all.findIndex((candidate) => samePosition(candidate, position)) === index
  );
  const walkableWaypoints = uniqueWaypoints.filter(isWalkablePosition);
  const candidates = walkableWaypoints.length > 0 ? walkableWaypoints : uniqueWaypoints;

  if (!currentPosition) {
    return pickRandom(candidates);
  }

  const alternatives = candidates.filter((position) => !samePosition(position, currentPosition));
  return pickRandom(alternatives.length > 0 ? alternatives : candidates);
}

function fallbackTask(agent: Agent, hour: number): { room: RoomId; activity: string } {
  const workplace = ROLE_WORKPLACES[agent.id];

  if (hour >= 8 && hour < 18) {
    return { room: workplace, activity: ROLE_WORK_TASKS[agent.id] };
  }

  if (hour >= 18 && hour < 21) {
    if (agent.id === "innkeeper") {
      return { room: "tavern", activity: "hosting the evening crowd" };
    }
    if (agent.id === "merchant" || agent.id === "baker") {
      return { room: "market", activity: "packing up stalls and gossiping with customers" };
    }
    return { room: "plaza", activity: "meeting other villagers after work" };
  }

  if (agent.id === "guard") {
    return { room: "guard_post", activity: "standing the night watch" };
  }

  return { room: "inn", activity: "resting for the night" };
}

function getNightAssignment(agent: Agent): TaskAssignment {
  if (agent.id === "guard") {
    return {
      room: "guard_post",
      activity: "standing the night watch",
      status: "working",
      position: pickPositionForRoom(agent, "guard_post", agent.currentRoom === "guard_post" ? agent.position : undefined),
      source: "night",
      reason: "Night hours keep the guard on watch while the rest of the village sleeps.",
    };
  }

  const sleepPosition = NIGHT_SLEEP_SPOTS[agent.id];
  const moved =
    agent.currentRoom !== "inn" ||
    agent.position.x !== sleepPosition.x ||
    agent.position.y !== sleepPosition.y;

  return {
    room: "inn",
    activity: "sleeping at the inn",
    status: moved ? "walking" : "sleeping",
    position: sleepPosition,
    source: "night",
    reason: "Night hours send villagers to the inn because the village has no houses yet.",
  };
}

export function getTaskAssignment(agent: Agent, now: Date | number = new Date()): TaskAssignment {
  const hour = resolveHour(now);

  if (isNightHour(hour)) {
    return getNightAssignment(agent);
  }

  const plannedTasks = agent.memories
    .filter((memory) => memory.type === "plan")
    .map((memory) => parsePlanTask(memory.content))
    .filter((task): task is PlannedTask => task !== null);

  const plannedTask = plannedTasks
    .filter((task) => Math.abs(task.hour - hour) <= 1)
    .sort((a, b) => Math.abs(a.hour - hour) - Math.abs(b.hour - hour))[0];

  const nextTask = normalizeTask(plannedTask ?? fallbackTask(agent, hour), hour);
  const roomChanged = nextTask.room !== agent.currentRoom;
  const status = deriveStatus(agent.id, nextTask.room, nextTask.activity, hour);

  return {
    room: nextTask.room,
    activity: nextTask.activity,
    status,
    position:
      status === "sleeping"
        ? roomChanged
          ? pickPositionForRoom(agent, nextTask.room)
          : agent.position
        : pickPositionForRoom(agent, nextTask.room, roomChanged ? undefined : agent.position),
    source: plannedTask ? "plan" : "routine",
    reason: plannedTask
      ? `Following the closest planned task for this hour: ${plannedTask.activity}.`
      : `Following the default routine for a ${agent.id} at this time of day.`,
  };
}

export function getMeetingPosition(room: RoomId, ...positions: Position[]): Position {
  const waypoints = ROOM_WAYPOINTS[room];

  if (positions.length === 0) {
    return pickRandom(waypoints);
  }

  const midpoint = positions.reduce(
    (acc, position) => ({
      x: acc.x + position.x / positions.length,
      y: acc.y + position.y / positions.length,
    }),
    { x: 0, y: 0 }
  );

  return [...waypoints].sort((a, b) => {
    const aDistance = Math.abs(a.x - midpoint.x) + Math.abs(a.y - midpoint.y);
    const bDistance = Math.abs(b.x - midpoint.x) + Math.abs(b.y - midpoint.y);
    return aDistance - bDistance;
  })[0];
}

export function getEventAssignment(agent: Agent, event: VillageEvent, mayorPosition: Position): TaskAssignment {
  const position =
    event.type === "church-service"
      ? pickPositionForRoom(agent, "church", agent.currentRoom === "church" ? agent.position : undefined)
      : getMeetingPosition(event.room, agent.position, mayorPosition);

  return {
    room: event.room,
    activity:
      event.type === "church-service"
        ? agent.id === "priest"
          ? "leading the daily church service"
          : "attending the daily church service"
        : "attending the mayor's summons",
    status:
      event.type === "church-service"
        ? "praying"
        : event.room === "town_hall"
          ? "thinking"
          : "chatting",
    position,
    source: "event",
    reason:
      event.type === "church-service"
        ? `The whole village gathers at the church at this fixed hour: ${event.reason}.`
        : `The mayor is gathering villagers because: ${event.reason}.`,
  };
}

export function getActionPosition(agent: Agent, room: RoomId): Position {
  return pickPositionForRoom(agent, room, agent.position);
}

export function getWorkplace(role: AgentRole): RoomId {
  return ROLE_WORKPLACES[role];
}

export function pickWeighted<T extends string>(
  weights: Partial<Record<T, number>>
): T {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [key, w] of entries) {
    r -= w;
    if (r <= 0) return key;
  }
  return entries[0][0];
}

export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
