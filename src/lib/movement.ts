import { Agent, AgentActivitySource, AgentRole, AgentStatus, Position, RoomId, VillageEvent } from "@/types/agent";
import { WALKABLE, MAP_COLS, MAP_ROWS } from "@/game/config";
import { buildVillageTilemap } from "@/game/utils/tilemap";
import { HUNGER_CRITICAL, HUNGER_MAX, HUNGER_PER_HOUR, MEAL_COST, MEAL_MIN_HUNGER } from "@/lib/economy";
import type { Building, VillageExpansionState } from "@/types/world";

const FALLBACK_SLEEP_SPOTS: Record<AgentRole, Position> = {
  blacksmith: { x: 7, y: 19 },
  innkeeper: { x: 8, y: 19 },
  farmer: { x: 9, y: 19 },
  guard: { x: 11, y: 19 },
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

function isWalkablePosition(position: Position, navGrid: ReturnType<typeof buildVillageTilemap>): boolean {
  return (
    position.x >= 0 &&
    position.x < Math.min(MAP_COLS, navGrid[0]?.length ?? MAP_COLS) &&
    position.y >= 0 &&
    position.y < Math.min(MAP_ROWS, navGrid.length) &&
    WALKABLE.has(navGrid[position.y][position.x])
  );
}

export const ROOM_WAYPOINTS: Record<RoomId, Position[]> = {
  plaza:          [{ x: 18, y: 13 }, { x: 20, y: 15 }, { x: 17, y: 16 }, { x: 21, y: 13 }, { x: 22, y: 16 }],
  tavern:         [{ x: 8, y: 12 }, { x: 13, y: 12 }, { x: 8, y: 13 }, { x: 11, y: 14 }, { x: 10, y: 15 }, { x: 13, y: 15 }],
  blacksmith_shop:[{ x: 45, y: 5 }, { x: 47, y: 7 }, { x: 48, y: 8 }, { x: 49, y: 9 }],
  farm:           [{ x: 7, y: 24 }, { x: 7, y: 28 }, { x: 14, y: 28 }, { x: 46, y: 29 }, { x: 50, y: 29 }],
  market:         [{ x: 20, y: 24 }, { x: 24, y: 24 }, { x: 28, y: 24 }, { x: 32, y: 24 }],
  church:         [{ x: 28, y: 11 }, { x: 29, y: 11 }, { x: 30, y: 10 }, { x: 31, y: 11 }],
  inn:            [{ x: 10, y: 19 }, { x: 10, y: 20 }, { x: 10, y: 22 }, { x: 12, y: 23 }],
  town_hall:      [{ x: 45, y: 24 }, { x: 46, y: 25 }, { x: 47, y: 19 }, { x: 48, y: 25 }],
  guard_post:     [{ x: 45, y: 31 }, { x: 46, y: 32 }, { x: 47, y: 31 }],
  forest:         [{ x: 2, y: 5 }, { x: 4, y: 8 }, { x: 3, y: 14 }, { x: 5, y: 20 }, { x: 2, y: 26 }],
  housing_north:  [{ x: 6, y: 6 }, { x: 14, y: 6 }, { x: 22, y: 6 }, { x: 30, y: 6 }, { x: 38, y: 6 }],
  housing_south:  [
    { x: 10, y: 31 },
    { x: 18, y: 31 },
    { x: 26, y: 31 },
    { x: 34, y: 31 },
    { x: 42, y: 31 },
    { x: 58, y: 12 },
    { x: 58, y: 24 },
    { x: 18, y: 39 },
    { x: 34, y: 39 },
    { x: 50, y: 39 },
  ],
};

export const TRANSITION_WEIGHTS: Record<RoomId, Partial<Record<RoomId, number>>> = {
  plaza:          { plaza: 10, tavern: 18, market: 24, church: 9, inn: 8, town_hall: 9, blacksmith_shop: 4, farm: 5, guard_post: 4, forest: 4, housing_north: 8, housing_south: 7 },
  tavern:         { plaza: 22, tavern: 20, market: 14, church: 4, inn: 14, town_hall: 4, blacksmith_shop: 4, farm: 4, guard_post: 4, forest: 0, housing_north: 8, housing_south: 6 },
  blacksmith_shop:{ plaza: 18, tavern: 12, market: 14, church: 4, inn: 3, town_hall: 8, blacksmith_shop: 24, farm: 4, guard_post: 9, forest: 4, housing_north: 10, housing_south: 6 },
  farm:           { plaza: 10, tavern: 8, market: 25, church: 7, inn: 4, town_hall: 4, blacksmith_shop: 4, farm: 20, guard_post: 4, forest: 7, housing_north: 3, housing_south: 8 },
  market:         { plaza: 20, tavern: 12, market: 22, church: 4, inn: 7, town_hall: 8, blacksmith_shop: 4, farm: 4, guard_post: 4, forest: 0, housing_north: 8, housing_south: 7 },
  church:         { plaza: 18, tavern: 4, market: 8, church: 25, inn: 8, town_hall: 12, blacksmith_shop: 4, farm: 4, guard_post: 4, forest: 4, housing_north: 5, housing_south: 4 },
  inn:            { plaza: 18, tavern: 22, market: 12, church: 8, inn: 10, town_hall: 4, blacksmith_shop: 4, farm: 4, guard_post: 4, forest: 4, housing_north: 6, housing_south: 8 },
  town_hall:      { plaza: 22, tavern: 8, market: 12, church: 12, inn: 4, town_hall: 18, blacksmith_shop: 4, farm: 4, guard_post: 10, forest: 0, housing_north: 6, housing_south: 6 },
  guard_post:     { plaza: 18, tavern: 8, market: 12, church: 4, inn: 4, town_hall: 12, blacksmith_shop: 8, farm: 4, guard_post: 22, forest: 12, housing_north: 4, housing_south: 10 },
  forest:         { plaza: 14, tavern: 10, market: 8, church: 4, inn: 8, town_hall: 4, blacksmith_shop: 8, farm: 10, guard_post: 10, forest: 18, housing_north: 3, housing_south: 3 },
  housing_north:  { plaza: 20, tavern: 16, market: 10, church: 9, inn: 4, town_hall: 8, blacksmith_shop: 8, farm: 3, guard_post: 3, forest: 1, housing_north: 12, housing_south: 6 },
  housing_south:  { plaza: 18, tavern: 10, market: 10, church: 5, inn: 6, town_hall: 6, blacksmith_shop: 3, farm: 8, guard_post: 8, forest: 3, housing_north: 5, housing_south: 18 },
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
  housing_north:  ["El barrio norte crece deprisa.", "Las familias nuevas necesitan techo.", "Esta casa huele a pan y brasero.", "Se oyen risas entre las casas.", "La aldea por fin parece hogar."],
  housing_south:  ["El barrio sur duerme en calma.", "Los niños corren entre las casas.", "Hay ropa tendida y humo en los hogares.", "Cada casa cuenta una historia.", "La aldea se expande hacia el sur.", "Las nuevas parcelas del borde ya empiezan a poblarse."],
};

export const ROLE_WORKPLACES: Record<AgentRole, RoomId> = {
  blacksmith: "blacksmith_shop",
  innkeeper: "tavern",
  farmer: "farm",
  guard: "guard_post",
  merchant: "market",
  healer: "inn",
  mayor: "town_hall",
  baker: "market",
  priest: "church",
  hunter: "forest",
  villager: "plaza",
};

export const ROLE_WORK_TASKS: Record<AgentRole, string> = {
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

function deriveStatus(role: AgentRole | null, room: RoomId, activity: string, hour: number): AgentStatus {
  const lower = activity.toLowerCase();

  if (lower.includes("eat") || lower.includes("meal") || lower.includes("comer") || lower.includes("cenar")) {
    return "eating";
  }
  if (room === "church" || lower.includes("pray")) return "praying";
  if (lower.includes("sleep") || lower.includes("resting") || (room === "inn" && isNightHour(hour))) {
    return "sleeping";
  }
  if (role && room === ROLE_WORKPLACES[role] && hour >= 8 && hour < 18) return "working";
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

function pickPositionForRoom(
  agent: Agent,
  room: RoomId,
  currentPosition?: Position,
  navGrid: ReturnType<typeof buildVillageTilemap> = buildVillageTilemap()
): Position {
  const workplace = agent.role ? ROLE_WORKPLACES[agent.role] : null;
  const waypointPool =
    workplace && room === workplace
      ? [agent.deskPosition, ...ROOM_WAYPOINTS[room]]
      : ROOM_WAYPOINTS[room];

  const uniqueWaypoints = waypointPool.filter(
    (position, index, all) =>
      all.findIndex((candidate) => samePosition(candidate, position)) === index
  );
  const walkableWaypoints = uniqueWaypoints.filter((position) => isWalkablePosition(position, navGrid));
  const candidates = walkableWaypoints.length > 0 ? walkableWaypoints : uniqueWaypoints;

  if (!currentPosition) {
    return pickRandom(candidates);
  }

  const alternatives = candidates.filter((position) => !samePosition(position, currentPosition));
  return pickRandom(alternatives.length > 0 ? alternatives : candidates);
}

const ROLELESS_WANDER_ROOMS: RoomId[] = ["plaza", "market", "tavern", "church"];

function getHomeAssignment(agent: Agent, buildings?: Record<string, Building>) {
  const home = agent.homeId && buildings ? buildings[agent.homeId] : null;
  const fallbackPosition =
    agent.role && FALLBACK_SLEEP_SPOTS[agent.role]
      ? FALLBACK_SLEEP_SPOTS[agent.role]
      : { x: 10, y: 22 };

  if (!home) {
    return {
      room: "inn" as RoomId,
      position: fallbackPosition,
      reason: "Night hours still send this villager to the inn because no persistent home is available.",
    };
  }

  const room = home.roomId === "housing_north" || home.roomId === "housing_south"
    ? home.roomId
    : "inn";
  const slot = Math.max(0, home.occupantIds.indexOf(agent.id));
  const offsets = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  const offset = offsets[slot % offsets.length] ?? { x: 0, y: 0 };

  return {
    room: room as RoomId,
    position: { x: home.position.x + offset.x, y: home.position.y + offset.y },
    reason: `Night hours send ${agent.name} back to ${home.label}.`,
  };
}

function fallbackTask(agent: Agent, hour: number): { room: RoomId; activity: string } {
  if (!agent.role) {
    if (hour >= 8 && hour < 18) {
      return {
        room: "plaza",
        activity: "wandering the plaza without a trade yet",
      };
    }
    if (hour >= 18 && hour < 21) {
      return {
        room: pickRandom(ROLELESS_WANDER_ROOMS),
        activity: "mingling with villagers, still undecided about a trade",
      };
    }
    return { room: "inn", activity: "resting for the night" };
  }

  const workplace = ROLE_WORKPLACES[agent.role];

  if (hour >= 8 && hour < 18) {
    return { room: workplace, activity: ROLE_WORK_TASKS[agent.role] };
  }

  if (hour >= 18 && hour < 21) {
    if (agent.role === "innkeeper") {
      return { room: "tavern", activity: "hosting the evening crowd" };
    }
    if (agent.role === "merchant" || agent.role === "baker") {
      return { room: "market", activity: "packing up stalls and gossiping with customers" };
    }
    return { room: "plaza", activity: "meeting other villagers after work" };
  }

  if (agent.role === "guard") {
    return { room: "guard_post", activity: "standing the night watch" };
  }

  return { room: "inn", activity: "resting for the night" };
}

function getNightAssignment(agent: Agent, buildings?: Record<string, Building>): TaskAssignment {
  if (agent.role === "guard") {
    return {
      room: "guard_post",
      activity: "standing the night watch",
      status: "working",
      position: pickPositionForRoom(agent, "guard_post", agent.currentRoom === "guard_post" ? agent.position : undefined),
      source: "night",
      reason: "Night hours keep the guard on watch while the rest of the village sleeps.",
    };
  }

  const home = getHomeAssignment(agent, buildings);
  const moved =
    agent.currentRoom !== home.room ||
    agent.position.x !== home.position.x ||
    agent.position.y !== home.position.y;

  return {
    room: home.room,
    activity: home.room === "inn" ? "sleeping at the inn" : "sleeping at home",
    status: moved ? "walking" : "sleeping",
    position: home.position,
    source: "night",
    reason: home.reason,
  };
}

function getMealAssignment(
  agent: Agent,
  buildings?: Record<string, Building>
): {
  room: RoomId;
  activity: string;
  position?: Position;
  reason: string;
} | null {
  const projectedHunger = Math.min(HUNGER_MAX, agent.hunger + HUNGER_PER_HOUR);
  if (projectedHunger < MEAL_MIN_HUNGER) {
    return null;
  }

  const isCritical = projectedHunger >= HUNGER_CRITICAL;
  const canAffordMeal = agent.money >= MEAL_COST;

  if (canAffordMeal) {
    const room: RoomId =
      agent.role === "merchant" || agent.role === "baker"
        ? "market"
        : "tavern";

    return {
      room,
      activity: isCritical ? "rushing to get food before collapsing from hunger" : "stopping to eat a proper meal",
      reason: isCritical
        ? `${agent.name} is too hungry to keep following the routine and must eat now.`
        : `${agent.name} is hungry enough to pause the routine for food.`,
    };
  }

  const home = getHomeAssignment(agent, buildings);
  if (home.room === "housing_north" || home.room === "housing_south") {
    return {
      room: home.room,
      position: home.position,
      activity: isCritical ? "going home to eat whatever is left before collapsing" : "heading home for a quick meal",
      reason: `${agent.name} cannot pay for tavern food, so hunger sends them back home for a meal.`,
    };
  }

  return null;
}

export function getTaskAssignment(
  agent: Agent,
  now: Date | number = new Date(),
  context?: { buildings?: Record<string, Building>; expansionState?: VillageExpansionState | null }
): TaskAssignment {
  const hour = resolveHour(now);
  const navGrid = buildVillageTilemap(context?.expansionState);

  const mealAssignment = getMealAssignment(agent, context?.buildings);
  if (mealAssignment) {
    const roomChanged = mealAssignment.room !== agent.currentRoom;
    return {
      room: mealAssignment.room,
      activity: mealAssignment.activity,
      status: roomChanged ? "walking" : "eating",
      position:
        mealAssignment.position ??
        (roomChanged
          ? pickPositionForRoom(agent, mealAssignment.room, undefined, navGrid)
          : pickPositionForRoom(agent, mealAssignment.room, agent.position, navGrid)),
      source: "hunger",
      reason: mealAssignment.reason,
    };
  }

  if (isNightHour(hour)) {
    return getNightAssignment(agent, context?.buildings);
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
  const status = deriveStatus(agent.role, nextTask.room, nextTask.activity, hour);
  const roleLabel = agent.role ?? "citizen without a trade";

  return {
    room: nextTask.room,
    activity: nextTask.activity,
    status,
    position:
      status === "sleeping"
        ? roomChanged
          ? pickPositionForRoom(agent, nextTask.room, undefined, navGrid)
          : agent.position
        : pickPositionForRoom(agent, nextTask.room, roomChanged ? undefined : agent.position, navGrid),
    source: plannedTask ? "plan" : "routine",
    reason: plannedTask
      ? `Following the closest planned task for this hour: ${plannedTask.activity}.`
      : `Following the default routine for a ${roleLabel} at this time of day.`,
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
        ? agent.role === "priest"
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

export function getWorkplace(role: AgentRole | null): RoomId | null {
  if (!role) return null;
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
