import type { DatabaseSync } from "node:sqlite";
import { INITIAL_AGENTS } from "@/lib/agents";
import { createInitialGrowth, ensureAgentGrowth } from "@/lib/agentGrowth";
import {
  createDefaultExpansionState,
  refreshExpansionState,
} from "@/lib/expansion";
import { createObservation } from "@/lib/memoryStream";
import { simulateSingleTick } from "@/server/world/simulation";
import { SIMULATION_MINUTES_PER_TICK, TICK_INTERVAL_MS } from "@/lib/simulation";
import type { Agent, AgentRole, RoomId } from "@/types/agent";
import type {
  Building,
  GovernmentRegime,
  Household,
  RelationshipEdge,
  TaxPolicy,
  WorldSnapshot,
} from "@/types/world";
import { getWorldDb } from "@/server/world/db";
import { ensureWorldSchema } from "@/server/world/schema";
import { MAP_COLS, MAP_ROWS, type TileType } from "@/game/config";
import type { VillageResources } from "@/types/world";
import { buildVillageTilemap } from "@/game/utils/tilemap";

type WorldRow = {
  phase: WorldSnapshot["villagePhase"];
  assembly_status: WorldSnapshot["assemblyStatus"];
  simulation_time_minutes: number;
  tick_count: number;
  next_agent_sequence: number;
  active_event_json: string | null;
  last_tick_at: string;
  tiles_json: string | null;
  tiles_version: number | null;
  resources_json: string | null;
  expansion_state_json: string | null;
};

const DEFAULT_RESOURCES: VillageResources = { wood: 0, stone: 0 };

type TaxRow = {
  regime: GovernmentRegime;
  labor_tax_per_hour: number;
  treasury_balance: number;
};

type VillagerRow = {
  id: string;
  name: string;
  role: Agent["role"];
  home_id: string | null;
  household_id: string | null;
  age_years: number | null;
  life_stage: Agent["lifeStage"] | null;
  partner_id: string | null;
  parent_ids_json: string | null;
  child_ids_json: string | null;
  generation: number | null;
  current_room: Agent["currentRoom"];
  position_x: number;
  position_y: number;
  target_room: Agent["targetRoom"] | null;
  target_x: number | null;
  target_y: number | null;
  status: Agent["status"];
  current_task: string | null;
  daily_plan: string | null;
  persona_note: string | null;
  player_controlled: number;
  money: number;
  hunger: number;
  tokens_used: number;
  desk_x: number;
  desk_y: number;
  speech: string | null;
  reflections_json: string;
  relationships_json: string;
  memories_json: string;
  growth_json: string | null;
  directive_json: string | null;
  activity_trace_json: string | null;
};

type BuildingRow = {
  id: string;
  kind: Building["kind"];
  label: string;
  room_id: string;
  position_x: number;
  position_y: number;
  capacity: number;
  occupant_ids_json: string;
  upgrade_level: number | null;
};

type HouseholdRow = {
  id: string;
  home_building_id: string;
  member_ids_json: string;
  head_id: string;
  formed_at: string;
  household_type: Household["householdType"] | null;
};

type RelationshipRow = {
  id: string;
  agent_a: string;
  agent_b: string;
  affinity: number;
  trust: number;
  attraction: number;
  rivalry: number;
  kinship: number;
  relationship_kind: RelationshipEdge["relationshipKind"];
  updated_at: string;
};

const DEFAULT_TAX_POLICY: TaxPolicy = {
  regime: "democracy",
  laborTaxPerHour: 1,
  treasuryBalance: 0,
};


export function getDefaultTaxPolicy(): TaxPolicy {
  return { ...DEFAULT_TAX_POLICY };
}

function toAgentMap(agents: Agent[]) {
  return Object.fromEntries(agents.map((agent) => [agent.id, agent]));
}

const LEGACY_HOME_MIGRATIONS: Record<string, string> = {
  "house-priest": "house-mayor",
  "house-merchant": "house-mara",
  "house-blacksmith": "house-rodric",
};

const SAFE_HOME_FALLBACKS: Array<{ roomId: RoomId; position: { x: number; y: number } }> = [
  { roomId: "housing_north", position: { x: 6, y: 5 } },
  { roomId: "housing_north", position: { x: 14, y: 5 } },
  { roomId: "housing_north", position: { x: 22, y: 5 } },
  { roomId: "housing_south", position: { x: 10, y: 31 } },
  { roomId: "housing_south", position: { x: 18, y: 31 } },
  { roomId: "housing_south", position: { x: 26, y: 31 } },
  { roomId: "housing_south", position: { x: 34, y: 31 } },
  { roomId: "housing_south", position: { x: 42, y: 31 } },
  { roomId: "housing_south", position: { x: 49, y: 31 } },
];

function createInitialBuildings(agents: Agent[]): Record<string, Building> {
  const buildings: Building[] = [
    { id: "town-hall", kind: "town_hall", label: "Ayuntamiento", roomId: "town_hall", position: { x: 46, y: 24 }, capacity: 3, occupantIds: ["mayor"], upgradeLevel: 1 },
    { id: "tavern-main", kind: "tavern", label: "Taberna", roomId: "tavern", position: { x: 11, y: 14 }, capacity: 6, occupantIds: ["innkeeper"], upgradeLevel: 1 },
    { id: "church-main", kind: "church", label: "Iglesia", roomId: "church", position: { x: 29, y: 6 }, capacity: 4, occupantIds: ["priest"], upgradeLevel: 1 },
    { id: "forge-main", kind: "forge", label: "Herreria", roomId: "blacksmith_shop", position: { x: 48, y: 6 }, capacity: 3, occupantIds: ["blacksmith"], upgradeLevel: 1 },
    { id: "farmstead-west", kind: "farmstead", label: "Granja Oeste", roomId: "farm", position: { x: 7, y: 28 }, capacity: 4, occupantIds: ["farmer"], upgradeLevel: 1 },
    { id: "granary-main", kind: "granary", label: "Granero", roomId: "farm", position: { x: 14, y: 28 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "market-stall-east", kind: "market_stall", label: "Puesto del Mercado", roomId: "market", position: { x: 24, y: 24 }, capacity: 4, occupantIds: ["merchant"], upgradeLevel: 1 },
    { id: "bakery-main", kind: "bakery", label: "Panaderia", roomId: "market", position: { x: 30, y: 24 }, capacity: 3, occupantIds: ["baker"], upgradeLevel: 1 },
    { id: "house-mayor", kind: "house", label: "Casa del Alcalde", roomId: "housing_north", position: { x: 22, y: 5 }, capacity: 4, occupantIds: ["mayor", "priest"], upgradeLevel: 1 },
    { id: "house-mara", kind: "house", label: "Casa de Mara", roomId: "housing_north", position: { x: 14, y: 5 }, capacity: 4, occupantIds: ["innkeeper", "merchant"], upgradeLevel: 1 },
    { id: "house-tilda", kind: "house", label: "Casa de Tilda", roomId: "housing_north", position: { x: 6, y: 5 }, capacity: 4, occupantIds: ["baker"], upgradeLevel: 1 },
    { id: "house-lyra", kind: "house", label: "Casa de Lyra", roomId: "housing_south", position: { x: 18, y: 31 }, capacity: 4, occupantIds: ["healer"], upgradeLevel: 1 },
    { id: "house-finn", kind: "cottage", label: "Cabana de Finn", roomId: "housing_south", position: { x: 26, y: 31 }, capacity: 3, occupantIds: ["hunter"], upgradeLevel: 1 },
    { id: "house-rodric", kind: "house", label: "Casa de Rodric", roomId: "housing_south", position: { x: 34, y: 31 }, capacity: 4, occupantIds: ["guard", "blacksmith"], upgradeLevel: 1 },
    { id: "house-sandman", kind: "house", label: "Choza de Sandman", roomId: "housing_south", position: { x: 42, y: 31 }, capacity: 3, occupantIds: ["villager"], upgradeLevel: 1 },
    { id: "cemetery-hill", kind: "cemetery", label: "Camposanto", roomId: "church", position: { x: 37, y: 8 }, capacity: 12, occupantIds: [], upgradeLevel: 1 },
    // Expansion plots — open land between north district and main road, and southeast open area
    { id: "expansion-1", kind: "expansion_plot", label: "Parcela Norte A", roomId: "housing_north", position: { x: 16, y: 10 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-2", kind: "expansion_plot", label: "Parcela Norte B", roomId: "housing_north", position: { x: 22, y: 10 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-3", kind: "expansion_plot", label: "Parcela Este A",  roomId: "housing_south", position: { x: 36, y: 18 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
    { id: "expansion-4", kind: "expansion_plot", label: "Parcela Este B",  roomId: "housing_south", position: { x: 36, y: 23 }, capacity: 4, occupantIds: [], upgradeLevel: 1 },
  ];
  const usedFallbackKeys = new Set(
    buildings
      .filter((building) => building.kind === "house" || building.kind === "cottage")
      .map((building) => `${building.roomId}:${building.position.x}:${building.position.y}`)
  );

  for (const agent of agents) {
    if (
      buildings.some(
        (building) =>
          (building.kind === "house" || building.kind === "cottage") &&
          building.occupantIds.includes(agent.id)
      )
    ) {
      continue;
    }

    const homePlan = SAFE_HOME_FALLBACKS.find((entry) => {
      const key = `${entry.roomId}:${entry.position.x}:${entry.position.y}`;
      return !usedFallbackKeys.has(key);
    });
    if (homePlan) {
      usedFallbackKeys.add(`${homePlan.roomId}:${homePlan.position.x}:${homePlan.position.y}`);
    }

    buildings.push({
      id: `house-${agent.id}`,
      kind: "house",
      label: `Casa de ${agent.name}`,
      roomId: homePlan?.roomId ?? "housing_south",
      position: homePlan?.position ?? { x: 49, y: 31 },
      capacity: 3,
      occupantIds: [agent.id],
      upgradeLevel: 1,
    });
  }

  return Object.fromEntries(buildings.map((building) => [building.id, building]));
}

function mergeUniqueIds(...values: string[][]) {
  return [...new Set(values.flat())];
}

function normalizeFixedBuildings(
  buildings: Record<string, Building>,
  baseBuildings: Record<string, Building>
) {
  const nextBuildings = structuredClone(buildings);
  const tavern = nextBuildings["tavern-main"];
  const baseTavern = baseBuildings["tavern-main"];

  if (tavern && baseTavern) {
    nextBuildings["tavern-main"] = {
      ...tavern,
      kind: baseTavern.kind,
      label: baseTavern.label,
      roomId: baseTavern.roomId,
      position: baseTavern.position,
      capacity: baseTavern.capacity,
    };
  }

  return nextBuildings;
}

function normalizeLegacyHomes(
  buildings: Record<string, Building>,
  households: Record<string, Household>
) {
  const nextBuildings = structuredClone(buildings);
  const nextHouseholds = structuredClone(households);

  for (const [legacyId, targetId] of Object.entries(LEGACY_HOME_MIGRATIONS)) {
    const legacyBuilding = nextBuildings[legacyId];
    const targetBuilding = nextBuildings[targetId];
    if (!legacyBuilding || !targetBuilding) {
      delete nextBuildings[legacyId];
      continue;
    }

    targetBuilding.occupantIds = mergeUniqueIds(targetBuilding.occupantIds, legacyBuilding.occupantIds);
    delete nextBuildings[legacyId];

    const targetHousehold = Object.values(nextHouseholds).find((household) => household.homeBuildingId === targetId);
    const legacyHouseholds = Object.values(nextHouseholds).filter((household) => household.homeBuildingId === legacyId);

    if (!targetHousehold) {
      const [firstLegacyHousehold, ...restLegacyHouseholds] = legacyHouseholds;
      if (firstLegacyHousehold) {
        firstLegacyHousehold.homeBuildingId = targetId;
        firstLegacyHousehold.memberIds = mergeUniqueIds(firstLegacyHousehold.memberIds, legacyBuilding.occupantIds);
      }
      for (const household of restLegacyHouseholds) {
        delete nextHouseholds[household.id];
      }
      continue;
    }

    targetHousehold.memberIds = mergeUniqueIds(
      targetHousehold.memberIds,
      legacyBuilding.occupantIds,
      ...legacyHouseholds.map((household) => household.memberIds)
    );
    targetHousehold.householdType = targetHousehold.memberIds.length > 1 ? "family" : "single";

    for (const household of legacyHouseholds) {
      delete nextHouseholds[household.id];
    }
  }

  return {
    buildings: nextBuildings,
    households: nextHouseholds,
  };
}

function createInitialHouseholds(buildings: Record<string, Building>, nowIso: string): Record<string, Household> {
  const households: Household[] = Object.values(buildings)
    .filter((building) => building.kind === "house" || building.kind === "cottage")
    .map((building) => ({
      id: `household-${building.id}`,
      homeBuildingId: building.id,
      memberIds: [...building.occupantIds],
      headId: building.occupantIds[0] ?? "mayor",
      formedAt: nowIso,
      householdType: building.occupantIds.length > 1 ? "family" : "single",
    }));

  return Object.fromEntries(households.map((household) => [household.id, household]));
}

function createInitialRelationshipEdges(agents: Agent[], nowIso: string): Record<string, RelationshipEdge> {
  const edges = new Map<string, RelationshipEdge>();

  for (const agent of agents) {
    for (const [otherId, perception] of Object.entries(agent.relationships)) {
      const ids = [agent.id, otherId].sort();
      const edgeId = `rel-${ids[0]}-${ids[1]}`;
      if (edges.has(edgeId)) {
        continue;
      }

      const lower = perception.toLowerCase();
      edges.set(edgeId, {
        id: edgeId,
        agentA: ids[0],
        agentB: ids[1],
        affinity: lower.includes("friend") || lower.includes("amig") ? 65 : 50,
        trust: lower.includes("trust") || lower.includes("leal") ? 65 : 50,
        attraction: 0,
        rivalry: lower.includes("rival") || lower.includes("dispute") ? 40 : 0,
        kinship: 0,
        relationshipKind: lower.includes("friend") || lower.includes("amig") ? "friend" : lower.includes("rival") ? "rival" : "acquaintance",
        updatedAt: nowIso,
      });
    }
  }

  const seededEdges: RelationshipEdge[] = [
    { id: "rel-innkeeper-baker", agentA: "baker", agentB: "innkeeper", affinity: 82, trust: 84, attraction: 35, rivalry: 0, kinship: 0, relationshipKind: "friend", updatedAt: nowIso },
    { id: "rel-healer-priest", agentA: "healer", agentB: "priest", affinity: 74, trust: 80, attraction: 12, rivalry: 0, kinship: 0, relationshipKind: "friend", updatedAt: nowIso },
    { id: "rel-blacksmith-guard", agentA: "blacksmith", agentB: "guard", affinity: 76, trust: 79, attraction: 8, rivalry: 0, kinship: 0, relationshipKind: "friend", updatedAt: nowIso },
    { id: "rel-mayor-innkeeper", agentA: "innkeeper", agentB: "mayor", affinity: 72, trust: 76, attraction: 58, rivalry: 0, kinship: 0, relationshipKind: "courtship", updatedAt: nowIso },
    { id: "rel-healer-hunter", agentA: "healer", agentB: "hunter", affinity: 69, trust: 63, attraction: 61, rivalry: 0, kinship: 0, relationshipKind: "courtship", updatedAt: nowIso },
    { id: "rel-baker-farmer", agentA: "baker", agentB: "farmer", affinity: 67, trust: 64, attraction: 56, rivalry: 0, kinship: 0, relationshipKind: "acquaintance", updatedAt: nowIso },
    { id: "rel-merchant-blacksmith", agentA: "blacksmith", agentB: "merchant", affinity: 45, trust: 41, attraction: 18, rivalry: 26, kinship: 0, relationshipKind: "rival", updatedAt: nowIso },
  ];

  for (const edge of seededEdges) {
    edges.set(edge.id, edge);
  }

  return Object.fromEntries(edges.values().map((edge) => [edge.id, edge]));
}

function assignHouseholdDemographics(
  agents: Agent[],
  households: Record<string, Household>,
  buildings: Record<string, Building>
): Agent[] {
  const ageByAgent: Partial<Record<AgentRole, number>> = {
    mayor: 47,
    priest: 53,
    blacksmith: 38,
    innkeeper: 34,
    farmer: 36,
    guard: 33,
    merchant: 31,
    healer: 29,
    baker: 28,
    hunter: 22,
    villager: 27,
  };

  return agents.map((agent) => {
    const home = Object.values(buildings).find(
      (building) =>
        (building.kind === "house" || building.kind === "cottage") &&
        building.occupantIds.includes(agent.id)
    );
    const household = home
      ? Object.values(households).find((entry) => entry.homeBuildingId === home.id)
      : null;
    const ageYears = ageByAgent[agent.id as AgentRole] ?? 30;

    const lifeStage: NonNullable<Agent["lifeStage"]> =
      ageYears >= 50 ? "elder" : ageYears <= 24 ? "young_adult" : "adult";

    return {
      ...agent,
      homeId: home?.id ?? null,
      householdId: household?.id ?? null,
      ageYears,
      lifeStage,
      partnerId: null,
      parentIds: [],
      childIds: [],
      generation: 0,
    };
  });
}

function isValidTileGrid(value: unknown): value is TileType[][] {
  if (!Array.isArray(value) || value.length !== MAP_ROWS) {
    return false;
  }
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== MAP_COLS) {
      return false;
    }
  }
  return true;
}

function seedTiles(snapshot?: Pick<WorldSnapshot, "expansionState">): TileType[][] {
  return buildVillageTilemap(snapshot?.expansionState);
}

function createInitialSnapshot(now = new Date()): WorldSnapshot {
  const simulationTimeMinutes = now.getHours() * 60 + now.getMinutes();
  const nowIso = now.toISOString();
  const buildings = createInitialBuildings(INITIAL_AGENTS);
  const households = createInitialHouseholds(buildings, nowIso);
  const agents = assignHouseholdDemographics(INITIAL_AGENTS, households, buildings);
  const relationshipEdges = createInitialRelationshipEdges(agents, nowIso);

  const snapshot: WorldSnapshot = {
    agents: toAgentMap(agents),
    agentDirectives: {},
    buildings,
    households,
    relationshipEdges,
    constructionProjects: {},
    tiles: seedTiles(),
    tilesVersion: 1,
    resources: { ...DEFAULT_RESOURCES },
    simulationTimeMinutes,
    tick: 0,
    nextAgentSequence: 0,
    activeEvent: null,
    villagePhase: "year0",
    assemblyStatus: "idle",
    expansionState: createDefaultExpansionState(),
    taxPolicy: DEFAULT_TAX_POLICY,
    lastTickAt: now.toISOString(),
  };

  snapshot.expansionState = refreshExpansionState(snapshot);
  snapshot.tiles = seedTiles(snapshot);
  return snapshot;
}

function safeParseJson<T>(value: string | null, fallback: T): T {
  if (!value) {
    return fallback;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToAgent(row: VillagerRow): Agent {
  return {
    id: row.id,
    role: row.role,
    homeId: row.home_id,
    householdId: row.household_id,
    ageYears: row.age_years ?? undefined,
    lifeStage: row.life_stage ?? undefined,
    partnerId: row.partner_id ?? undefined,
    parentIds: safeParseJson(row.parent_ids_json, []),
    childIds: safeParseJson(row.child_ids_json, []),
    generation: row.generation ?? 0,
    name: row.name,
    emoji: INITIAL_AGENTS.find((agent) => agent.id === row.id)?.emoji ?? "🧑",
    color: INITIAL_AGENTS.find((agent) => agent.id === row.id)?.color ?? "#64748b",
    accentColor: INITIAL_AGENTS.find((agent) => agent.id === row.id)?.accentColor ?? "#cbd5e1",
    status: row.status,
    currentRoom: row.current_room,
    position: { x: row.position_x, y: row.position_y },
    targetRoom: row.target_room,
    targetPosition:
      row.target_x !== null && row.target_y !== null
        ? { x: row.target_x, y: row.target_y }
        : null,
    deskPosition: { x: row.desk_x, y: row.desk_y },
    tokensUsed: row.tokens_used,
    money: row.money,
    hunger: row.hunger,
    memories: safeParseJson(row.memories_json, []),
    currentTask: row.current_task,
    activityTrace: safeParseJson(row.activity_trace_json, null),
    speech: row.speech,
    dailyPlan: row.daily_plan,
    personaNote: row.persona_note,
    playerControlled: Boolean(row.player_controlled),
    reflections: safeParseJson(row.reflections_json, []),
    relationships: safeParseJson(row.relationships_json, {}),
    growth: safeParseJson(row.growth_json, createInitialGrowth(row.role)),
  };
}

function rowToBuilding(row: BuildingRow): Building {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    roomId: row.room_id,
    position: { x: row.position_x, y: row.position_y },
    capacity: row.capacity,
    occupantIds: safeParseJson(row.occupant_ids_json, []),
    upgradeLevel: row.upgrade_level ?? 1,
  };
}

function rowToHousehold(row: HouseholdRow): Household {
  return {
    id: row.id,
    homeBuildingId: row.home_building_id,
    memberIds: safeParseJson(row.member_ids_json, []),
    headId: row.head_id,
    formedAt: row.formed_at,
    householdType: row.household_type ?? "single",
  };
}

function rowToRelationshipEdge(row: RelationshipRow): RelationshipEdge {
  return {
    id: row.id,
    agentA: row.agent_a,
    agentB: row.agent_b,
    affinity: row.affinity,
    trust: row.trust,
    attraction: row.attraction,
    rivalry: row.rivalry,
    kinship: row.kinship,
    relationshipKind: row.relationship_kind,
    updatedAt: row.updated_at,
  };
}

function upsertWorldState(db: DatabaseSync, snapshot: WorldSnapshot) {
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO world_state (
      id, phase, assembly_status, simulation_time_minutes, tick_count, next_agent_sequence, active_event_json,
      last_tick_at, last_persisted_at, created_at, tiles_json, tiles_version, resources_json, expansion_state_json
    ) VALUES (
      1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      phase = excluded.phase,
      assembly_status = excluded.assembly_status,
      simulation_time_minutes = excluded.simulation_time_minutes,
      tick_count = excluded.tick_count,
      next_agent_sequence = excluded.next_agent_sequence,
      active_event_json = excluded.active_event_json,
      last_tick_at = excluded.last_tick_at,
      last_persisted_at = excluded.last_persisted_at,
      tiles_json = excluded.tiles_json,
      tiles_version = excluded.tiles_version,
      resources_json = excluded.resources_json,
      expansion_state_json = excluded.expansion_state_json
  `).run(
    snapshot.villagePhase,
    snapshot.assemblyStatus,
    snapshot.simulationTimeMinutes,
    snapshot.tick,
    snapshot.nextAgentSequence,
    snapshot.activeEvent ? JSON.stringify(snapshot.activeEvent) : null,
    snapshot.lastTickAt,
    nowIso,
    nowIso,
    JSON.stringify(snapshot.tiles),
    snapshot.tilesVersion,
    JSON.stringify(snapshot.resources),
    JSON.stringify(snapshot.expansionState)
  );
}

function upsertTaxPolicy(db: DatabaseSync, taxPolicy: TaxPolicy) {
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO tax_policy (
      id, regime, labor_tax_per_hour, treasury_balance, updated_at, created_at
    ) VALUES (
      1, ?, ?, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      regime = excluded.regime,
      labor_tax_per_hour = excluded.labor_tax_per_hour,
      treasury_balance = excluded.treasury_balance,
      updated_at = excluded.updated_at
  `).run(
    taxPolicy.regime,
    taxPolicy.laborTaxPerHour,
    taxPolicy.treasuryBalance,
    nowIso,
    nowIso
  );
}

function readTaxPolicy(db: DatabaseSync): TaxPolicy {
  const taxRow = db.prepare("SELECT * FROM tax_policy WHERE id = 1").get() as TaxRow | undefined;
  return taxRow
    ? {
        regime: taxRow.regime,
        laborTaxPerHour: taxRow.labor_tax_per_hour,
        treasuryBalance: taxRow.treasury_balance,
      }
    : getDefaultTaxPolicy();
}

function replaceVillagers(db: DatabaseSync, snapshot: WorldSnapshot) {
  db.exec("DELETE FROM villagers;");

  const stmt = db.prepare(`
    INSERT INTO villagers (
      id, name, role, current_room, position_x, position_y, target_room, target_x, target_y,
      status, current_task, daily_plan, persona_note, home_id, household_id, age_years, life_stage, partner_id, parent_ids_json, child_ids_json, generation, player_controlled, money, hunger,
      tokens_used, desk_x, desk_y, speech, reflections_json, relationships_json, memories_json, growth_json,
      directive_json, activity_trace_json, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);

  const nowIso = new Date().toISOString();

  Object.values(snapshot.agents).forEach((agent) => {
    stmt.run(
      agent.id,
      agent.name,
      agent.role,
      agent.currentRoom,
      agent.position.x,
      agent.position.y,
      agent.targetRoom ?? null,
      agent.targetPosition?.x ?? null,
      agent.targetPosition?.y ?? null,
      agent.status,
      agent.currentTask,
      agent.dailyPlan,
      agent.personaNote ?? null,
      agent.homeId ?? null,
      agent.householdId ?? null,
      agent.ageYears ?? null,
      agent.lifeStage ?? null,
      agent.partnerId ?? null,
      JSON.stringify(agent.parentIds ?? []),
      JSON.stringify(agent.childIds ?? []),
      agent.generation ?? 0,
      agent.playerControlled ? 1 : 0,
      agent.money,
      agent.hunger,
      agent.tokensUsed,
      agent.deskPosition.x,
      agent.deskPosition.y,
      agent.speech,
      JSON.stringify(agent.reflections),
      JSON.stringify(agent.relationships),
      JSON.stringify(agent.memories),
      JSON.stringify(ensureAgentGrowth(agent)),
      snapshot.agentDirectives[agent.id] ? JSON.stringify(snapshot.agentDirectives[agent.id]) : null,
      agent.activityTrace ? JSON.stringify(agent.activityTrace) : null,
      nowIso,
      nowIso
    );
  });
}

function replaceBuildings(db: DatabaseSync, snapshot: WorldSnapshot) {
  db.exec("DELETE FROM buildings;");
  const stmt = db.prepare(`
    INSERT INTO buildings (
      id, kind, label, room_id, position_x, position_y, capacity, occupant_ids_json, upgrade_level
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  Object.values(snapshot.buildings).forEach((building) => {
    stmt.run(
      building.id,
      building.kind,
      building.label,
      building.roomId,
      building.position.x,
      building.position.y,
      building.capacity,
      JSON.stringify(building.occupantIds),
      building.upgradeLevel ?? 1
    );
  });
}

function replaceHouseholds(db: DatabaseSync, snapshot: WorldSnapshot) {
  db.exec("DELETE FROM households;");
  const stmt = db.prepare(`
    INSERT INTO households (
      id, home_building_id, member_ids_json, head_id, formed_at, household_type
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  Object.values(snapshot.households).forEach((household) => {
    stmt.run(
      household.id,
      household.homeBuildingId,
      JSON.stringify(household.memberIds),
      household.headId,
      household.formedAt,
      household.householdType ?? "single"
    );
  });
}

function replaceRelationshipEdges(db: DatabaseSync, snapshot: WorldSnapshot) {
  db.exec("DELETE FROM relationship_edges;");
  const stmt = db.prepare(`
    INSERT INTO relationship_edges (
      id, agent_a, agent_b, affinity, trust, attraction, rivalry, kinship, relationship_kind, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  Object.values(snapshot.relationshipEdges).forEach((edge) => {
    stmt.run(
      edge.id,
      edge.agentA,
      edge.agentB,
      edge.affinity,
      edge.trust,
      edge.attraction,
      edge.rivalry,
      edge.kinship,
      edge.relationshipKind,
      edge.updatedAt
    );
  });
}

function appendEvent(db: DatabaseSync, snapshot: WorldSnapshot, eventType: string, payload: object) {
  db.prepare(`
    INSERT INTO world_events (
      event_type, tick_number, simulation_time_minutes, actor_id, payload_json, created_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?
    )
  `).run(
    eventType,
    snapshot.tick,
    snapshot.simulationTimeMinutes,
    null,
    JSON.stringify(payload),
    new Date().toISOString()
  );
}

function persistSnapshotState(db: DatabaseSync, snapshot: WorldSnapshot) {
  upsertWorldState(db, snapshot);
  upsertTaxPolicy(db, snapshot.taxPolicy);
  replaceVillagers(db, snapshot);
  replaceBuildings(db, snapshot);
  replaceHouseholds(db, snapshot);
  replaceRelationshipEdges(db, snapshot);
}

function createEventSnapshotContext(snapshot: WorldSnapshot, taxPolicy = snapshot.taxPolicy): WorldSnapshot {
  return {
    agents: {},
    agentDirectives: {},
    buildings: {},
    households: {},
    relationshipEdges: {},
    constructionProjects: {},
    tiles: snapshot.tiles,
    tilesVersion: snapshot.tilesVersion,
    resources: { ...snapshot.resources },
    simulationTimeMinutes: snapshot.simulationTimeMinutes,
    tick: snapshot.tick,
    nextAgentSequence: snapshot.nextAgentSequence,
    activeEvent: snapshot.activeEvent,
    villagePhase: snapshot.villagePhase,
    assemblyStatus: snapshot.assemblyStatus,
    expansionState: snapshot.expansionState,
    taxPolicy,
    lastTickAt: new Date().toISOString(),
  };
}

function backfillWorldStructures(snapshot: WorldSnapshot): WorldSnapshot {
  const baseSnapshot = createInitialSnapshot(new Date(snapshot.lastTickAt));
  const rawBuildings =
    Object.keys(snapshot.buildings).length > 0 ? snapshot.buildings : structuredClone(baseSnapshot.buildings);
  const rawHouseholds =
    Object.keys(snapshot.households).length > 0 ? snapshot.households : structuredClone(baseSnapshot.households);
  const normalizedBuildings = normalizeFixedBuildings(rawBuildings, baseSnapshot.buildings);
  const { buildings, households } = normalizeLegacyHomes(normalizedBuildings, rawHouseholds);
  const relationshipEdges =
    Object.keys(snapshot.relationshipEdges).length > 0
      ? snapshot.relationshipEdges
      : structuredClone(baseSnapshot.relationshipEdges);
  const tiles = isValidTileGrid(snapshot.tiles) ? snapshot.tiles : baseSnapshot.tiles;
  const tilesVersion = isValidTileGrid(snapshot.tiles)
    ? snapshot.tilesVersion || 1
    : baseSnapshot.tilesVersion;

  const agents = structuredClone(snapshot.agents);

  for (const household of Object.values(households)) {
    for (const memberId of household.memberIds) {
      const member = agents[memberId];
      if (!member) continue;
      member.householdId = household.id;
      member.homeId = household.homeBuildingId;
      member.growth = ensureAgentGrowth(member);
    }
  }

  for (const building of Object.values(buildings)) {
    if (building.kind !== "house" && building.kind !== "cottage") {
      continue;
    }

    for (const occupantId of building.occupantIds) {
      const occupant = agents[occupantId];
      if (occupant && !occupant.homeId) {
        occupant.homeId = building.id;
      }
      if (occupant) {
        occupant.growth = ensureAgentGrowth(occupant);
      }
    }
  }

  const nextSnapshot: WorldSnapshot = {
    ...snapshot,
    agents,
    buildings,
    households,
    relationshipEdges,
    constructionProjects: snapshot.constructionProjects ?? {},
    tiles,
    tilesVersion,
    resources: snapshot.resources ?? { ...DEFAULT_RESOURCES },
    expansionState: snapshot.expansionState ?? createDefaultExpansionState(),
  };

  nextSnapshot.expansionState = refreshExpansionState(nextSnapshot);
  return nextSnapshot;
}

export function saveWorldSnapshot(snapshot: WorldSnapshot) {
  ensureWorldSchema();
  const db = getWorldDb();

  db.exec("BEGIN IMMEDIATE;");
  try {
    persistSnapshotState(db, snapshot);
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

export function loadWorldSnapshot() {
  ensureWorldSchema();
  const db = getWorldDb();
  const worldRow = db.prepare("SELECT * FROM world_state WHERE id = 1").get() as WorldRow | undefined;

  if (!worldRow) {
    const initial = createInitialSnapshot();
    saveWorldSnapshot(initial);
    appendEvent(db, initial, "world_bootstrapped", { phase: initial.villagePhase });
    return initial;
  }

  const villagerRows = db.prepare("SELECT * FROM villagers ORDER BY id ASC").all() as VillagerRow[];
  const buildingRows = db.prepare("SELECT * FROM buildings ORDER BY id ASC").all() as BuildingRow[];
  const householdRows = db.prepare("SELECT * FROM households ORDER BY id ASC").all() as HouseholdRow[];
  const relationshipRows = db.prepare("SELECT * FROM relationship_edges ORDER BY id ASC").all() as RelationshipRow[];

  const rawTiles = safeParseJson<unknown>(worldRow.tiles_json, null);
  const hasValidTiles = isValidTileGrid(rawTiles);
  const tiles = hasValidTiles ? rawTiles : seedTiles();
  const tilesVersion = hasValidTiles ? worldRow.tiles_version ?? 1 : 1;

  const rawResources = safeParseJson<VillageResources | null>(worldRow.resources_json, null);
  const resources: VillageResources = {
    wood: rawResources?.wood ?? 0,
    stone: rawResources?.stone ?? 0,
  };
  const expansionState = safeParseJson(worldRow.expansion_state_json, createDefaultExpansionState());

  return backfillWorldStructures({
    agents: Object.fromEntries(villagerRows.map((row) => [row.id, rowToAgent(row)])),
    agentDirectives: Object.fromEntries(
      villagerRows.flatMap((row) => {
        const directive = safeParseJson(row.directive_json, null);
        return directive ? [[row.id, directive]] : [];
      })
    ) as WorldSnapshot["agentDirectives"],
    buildings: Object.fromEntries(buildingRows.map((row) => [row.id, rowToBuilding(row)])),
    households: Object.fromEntries(householdRows.map((row) => [row.id, rowToHousehold(row)])),
    relationshipEdges: Object.fromEntries(relationshipRows.map((row) => [row.id, rowToRelationshipEdge(row)])),
    constructionProjects: {},
    tiles,
    tilesVersion,
    resources,
    simulationTimeMinutes: worldRow.simulation_time_minutes,
    tick: worldRow.tick_count,
    nextAgentSequence: worldRow.next_agent_sequence ?? 0,
    activeEvent: safeParseJson(worldRow.active_event_json, null),
    villagePhase: worldRow.phase,
    assemblyStatus: worldRow.assembly_status,
    expansionState,
    taxPolicy: readTaxPolicy(db),
    lastTickAt: worldRow.last_tick_at,
  } satisfies WorldSnapshot);
}

export function getTaxPolicy() {
  ensureWorldSchema();
  return readTaxPolicy(getWorldDb());
}

export function updateTaxPolicy(patch: Partial<Pick<TaxPolicy, "regime" | "laborTaxPerHour">>) {
  ensureWorldSchema();
  const db = getWorldDb();
  const currentSnapshot = loadWorldSnapshot();
  const current = currentSnapshot.taxPolicy;
  const next: TaxPolicy = {
    ...current,
    ...patch,
  };

  db.exec("BEGIN IMMEDIATE;");
  try {
    upsertTaxPolicy(db, next);
    appendEvent(
      db,
      createEventSnapshotContext(currentSnapshot, next),
      "tax_policy_updated",
      {
        laborTaxPerHour: next.laborTaxPerHour,
        regime: next.regime,
      }
    );
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }

  return next;
}

export function applyTreasuryAction(action: "communal_meal" | "guard_patrol_fund") {
  ensureWorldSchema();
  const db = getWorldDb();
  const snapshot = loadWorldSnapshot();

  const cost = action === "communal_meal" ? 25 : action === "guard_patrol_fund" ? 18 : 0;
  if (cost <= 0) {
    throw new Error("Unknown treasury action");
  }
  if (snapshot.taxPolicy.treasuryBalance < cost) {
    throw new Error("Insufficient treasury funds");
  }

  const nextSnapshot: WorldSnapshot = {
    ...snapshot,
    agents: structuredClone(snapshot.agents),
    agentDirectives: structuredClone(snapshot.agentDirectives),
    taxPolicy: {
      ...snapshot.taxPolicy,
      treasuryBalance: snapshot.taxPolicy.treasuryBalance - cost,
    },
    lastTickAt: new Date().toISOString(),
  };

  if (action === "communal_meal") {
    Object.values(nextSnapshot.agents).forEach((agent) => {
      const nextHunger = Math.max(0, agent.hunger - 20);
      agent.hunger = nextHunger;
      agent.memories = [
        ...agent.memories,
        createObservation(
          "El tesoro del pueblo financio un banquete comunal que alivio el hambre de la aldea.",
          7
        ),
      ];
    });
  }

  if (action === "guard_patrol_fund") {
    const guard = nextSnapshot.agents.guard;
    const mayor = nextSnapshot.agents.mayor;
    if (guard) {
      guard.money += 12;
      guard.memories = [
        ...guard.memories,
        createObservation(
          "El ayuntamiento financio una patrulla extra y Rodric recibio recursos para reforzar la vigilancia.",
          8
        ),
      ];
    }
    if (mayor) {
      mayor.memories = [
        ...mayor.memories,
        createObservation(
          "El tesoro del pueblo se uso para financiar una patrulla adicional en nombre de la seguridad comun.",
          7
        ),
      ];
    }
  }

  db.exec("BEGIN IMMEDIATE;");
  try {
    persistSnapshotState(db, nextSnapshot);
    appendEvent(db, nextSnapshot, "treasury_action", {
      action,
      cost,
      treasuryBalance: nextSnapshot.taxPolicy.treasuryBalance,
    });
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }

  return nextSnapshot;
}

function cloneSnapshot(snapshot: WorldSnapshot): WorldSnapshot {
  return {
    ...snapshot,
    agents: structuredClone(snapshot.agents),
    agentDirectives: structuredClone(snapshot.agentDirectives),
    buildings: structuredClone(snapshot.buildings),
    households: structuredClone(snapshot.households),
    relationshipEdges: structuredClone(snapshot.relationshipEdges),
    constructionProjects: structuredClone(snapshot.constructionProjects),
    tiles: structuredClone(snapshot.tiles),
    resources: { ...snapshot.resources },
    expansionState: structuredClone(snapshot.expansionState),
    taxPolicy: { ...snapshot.taxPolicy },
  };
}

export function advanceWorldTick(options?: { ticks?: number; skipToDawn?: boolean }) {
  ensureWorldSchema();
  const db = getWorldDb();
  const base = loadWorldSnapshot();
  const nextSnapshot = cloneSnapshot(base);

  let ticks = Math.max(1, options?.ticks ?? 1);

  if (options?.skipToDawn) {
    const currentMinutes = ((nextSnapshot.simulationTimeMinutes % 1440) + 1440) % 1440;
    const dawnMinutes = 6 * 60;
    const advanceBy =
      currentMinutes < dawnMinutes
        ? dawnMinutes - currentMinutes
        : 1440 - currentMinutes + dawnMinutes;
    ticks = Math.max(1, Math.ceil(advanceBy / SIMULATION_MINUTES_PER_TICK));
  }

  const pendingEvents: Array<{ type: string; payload: object }> = [];
  for (let i = 0; i < ticks; i++) {
    pendingEvents.push(...simulateSingleTick(nextSnapshot));
  }

  nextSnapshot.lastTickAt = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE;");
  try {
    persistSnapshotState(db, nextSnapshot);
    for (const event of pendingEvents) {
      appendEvent(db, nextSnapshot, event.type, event.payload);
    }
    appendEvent(db, nextSnapshot, "world_tick", {
      ticks,
      skipToDawn: Boolean(options?.skipToDawn),
    });
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }

  return nextSnapshot;
}

export function catchUpWorldSnapshot(snapshot: WorldSnapshot, now = new Date()) {
  const lastTickMs = Date.parse(snapshot.lastTickAt);
  if (Number.isNaN(lastTickMs)) {
    return snapshot;
  }

  const missedTicks = Math.min(
    Math.floor((now.getTime() - lastTickMs) / TICK_INTERVAL_MS),
    240
  );

  if (missedTicks <= 0) {
    return snapshot;
  }

  const nextSnapshot = cloneSnapshot(snapshot);
  for (let i = 0; i < missedTicks; i++) {
    simulateSingleTick(nextSnapshot);
  }

  nextSnapshot.lastTickAt = now.toISOString();
  return nextSnapshot;
}
