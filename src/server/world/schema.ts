import { getWorldDb } from "@/server/world/db";

let migrated = false;

function ensureVillagerColumn(columnName: string, sqlType: string) {
  const db = getWorldDb();
  const columns = db.prepare("PRAGMA table_info(villagers)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE villagers ADD COLUMN ${columnName} ${sqlType};`);
  }
}

function ensureWorldStateColumn(columnName: string, sqlType: string) {
  const db = getWorldDb();
  const columns = db.prepare("PRAGMA table_info(world_state)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE world_state ADD COLUMN ${columnName} ${sqlType};`);
  }
}

function ensureBuildingColumn(columnName: string, sqlType: string) {
  const db = getWorldDb();
  const columns = db.prepare("PRAGMA table_info(buildings)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE buildings ADD COLUMN ${columnName} ${sqlType};`);
  }
}

function ensureHouseholdColumn(columnName: string, sqlType: string) {
  const db = getWorldDb();
  const columns = db.prepare("PRAGMA table_info(households)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE households ADD COLUMN ${columnName} ${sqlType};`);
  }
}

export function ensureWorldSchema() {
  if (migrated) {
    return;
  }

  const db = getWorldDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS world_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      world_name TEXT NOT NULL DEFAULT 'sdd-office',
      phase TEXT NOT NULL,
      assembly_status TEXT NOT NULL,
      simulation_time_minutes INTEGER NOT NULL,
      tick_count INTEGER NOT NULL DEFAULT 0,
      next_agent_sequence INTEGER NOT NULL DEFAULT 0,
      active_event_json TEXT,
      last_tick_at TEXT NOT NULL,
      last_persisted_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tax_policy (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      regime TEXT NOT NULL,
      labor_tax_per_hour INTEGER NOT NULL DEFAULT 0,
      treasury_balance INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS villagers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT,
      current_room TEXT NOT NULL,
      position_x INTEGER NOT NULL,
      position_y INTEGER NOT NULL,
      target_room TEXT,
      target_x INTEGER,
      target_y INTEGER,
      status TEXT NOT NULL,
      current_task TEXT,
      daily_plan TEXT,
      persona_note TEXT,
      player_controlled INTEGER NOT NULL DEFAULT 0,
      money INTEGER NOT NULL DEFAULT 0,
      hunger INTEGER NOT NULL DEFAULT 0,
      tokens_used INTEGER NOT NULL DEFAULT 0,
      desk_x INTEGER NOT NULL,
      desk_y INTEGER NOT NULL,
      speech TEXT,
      reflections_json TEXT NOT NULL,
      relationships_json TEXT NOT NULL,
      memories_json TEXT NOT NULL,
      directive_json TEXT,
      activity_trace_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      tick_number INTEGER NOT NULL,
      simulation_time_minutes INTEGER NOT NULL,
      actor_id TEXT,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS buildings (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      room_id TEXT NOT NULL,
      position_x INTEGER NOT NULL,
      position_y INTEGER NOT NULL,
      capacity INTEGER NOT NULL,
      occupant_ids_json TEXT NOT NULL,
      upgrade_level INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      home_building_id TEXT NOT NULL,
      member_ids_json TEXT NOT NULL,
      head_id TEXT NOT NULL,
      formed_at TEXT NOT NULL,
      household_type TEXT NOT NULL DEFAULT 'single'
    );

    CREATE TABLE IF NOT EXISTS relationship_edges (
      id TEXT PRIMARY KEY,
      agent_a TEXT NOT NULL,
      agent_b TEXT NOT NULL,
      affinity INTEGER NOT NULL,
      trust INTEGER NOT NULL,
      attraction INTEGER NOT NULL,
      rivalry INTEGER NOT NULL,
      kinship INTEGER NOT NULL,
      relationship_kind TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  ensureWorldStateColumn("next_agent_sequence", "INTEGER NOT NULL DEFAULT 0");
  ensureWorldStateColumn("tiles_json", "TEXT");
  ensureWorldStateColumn("tiles_version", "INTEGER NOT NULL DEFAULT 0");
  ensureWorldStateColumn("resources_json", "TEXT");
  ensureWorldStateColumn("expansion_state_json", "TEXT");
  ensureWorldStateColumn("construction_projects_json", "TEXT");
  ensureBuildingColumn("construction_project_id", "TEXT");
  ensureVillagerColumn("home_id", "TEXT");
  ensureVillagerColumn("household_id", "TEXT");
  ensureVillagerColumn("age_years", "INTEGER");
  ensureVillagerColumn("life_stage", "TEXT");
  ensureVillagerColumn("partner_id", "TEXT");
  ensureVillagerColumn("parent_ids_json", "TEXT");
  ensureVillagerColumn("child_ids_json", "TEXT");
  ensureVillagerColumn("generation", "INTEGER");
  ensureVillagerColumn("growth_json", "TEXT");
  ensureBuildingColumn("upgrade_level", "INTEGER NOT NULL DEFAULT 1");
  ensureHouseholdColumn("household_type", "TEXT NOT NULL DEFAULT 'single'");

  migrated = true;
}
