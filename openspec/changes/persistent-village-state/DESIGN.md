# Design: Persistent Village State and Tax System

## Overview

This design splits persistence into two systems:

- **Engram**: persistent memory for the coding agent
- **Village SQLite**: persistent state for the simulated world

The world database must be able to answer:

1. What time is it in the village?
2. What is each villager's current durable state?
3. What political/economic rules govern the village?
4. What happened since the last checkpoint?
5. How do we advance the world after downtime?

## Core Principles

### 1. Server Owns World State

The source of truth must move from client Zustand to server-side SQLite-backed state.

Client responsibilities:

- render world snapshot
- issue player intents
- optimistically animate if desired

Server responsibilities:

- load world state
- run simulation ticks
- persist changes
- expose world snapshot APIs

### 2. Durable Snapshot + Event Log

Do not rely on events alone.

Use both:

- **current-state tables** for fast load and render
- **event log tables** for audit, debugging, and catch-up logic

### 3. Simulation Must Be Restart-Safe

Every tick should be reproducible enough that:

- either it is already persisted
- or it can be safely replayed after restart

### 4. Taxes Are a World Rule

Taxes must be attached to the government/world model, not to individual UI components.

## Proposed SQLite Schema

### Table: `world_state`

One row for the village world.

```sql
CREATE TABLE world_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  world_name TEXT NOT NULL DEFAULT 'sdd-office',
  phase TEXT NOT NULL CHECK (phase IN ('year0', 'established')),
  assembly_status TEXT NOT NULL CHECK (assembly_status IN ('idle', 'gathering', 'deliberating', 'complete')),
  regime TEXT NOT NULL DEFAULT 'democracy' CHECK (regime IN ('democracy', 'monarchy', 'autocracy')),
  simulation_time_minutes INTEGER NOT NULL,
  tick_count INTEGER NOT NULL DEFAULT 0,
  last_tick_at TEXT NOT NULL,
  last_persisted_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

Purpose:

- global phase
- political state
- canonical simulation clock
- checkpoint timestamps

### Table: `tax_policy`

Current active tax configuration.

```sql
CREATE TABLE tax_policy (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  regime TEXT NOT NULL CHECK (regime IN ('democracy', 'monarchy', 'autocracy')),
  labor_tax_per_hour INTEGER NOT NULL DEFAULT 0,
  market_tax_per_sale INTEGER NOT NULL DEFAULT 0,
  tavern_tax_per_meal INTEGER NOT NULL DEFAULT 0,
  church_tithe_rate REAL NOT NULL DEFAULT 0,
  treasury_balance INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

Purpose:

- current tax settings
- village treasury

Notes:

- `labor_tax_per_hour`: simple first implementation, taken when wage is earned
- `market_tax_per_sale`: reserved for later when trade transactions are explicit
- `tavern_tax_per_meal`: easy early sink/source tied to meal purchases
- `church_tithe_rate`: optional later mechanic for donation behavior

### Table: `villagers`

Durable canonical state for each agent.

```sql
CREATE TABLE villagers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  home_room TEXT,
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
  last_plan_generated_at TEXT,
  last_reflection_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

Purpose:

- exact resume point for each villager
- support progression while offline

Notes:

- `role` is nullable for Year 0
- `home_room` is useful later for nightly routines
- `tokens_used` is not game-critical, but useful if you want continuity in the UI

### Table: `villager_memories`

Persistent simulation memories per villager.

```sql
CREATE TABLE villager_memories (
  id TEXT PRIMARY KEY,
  villager_id TEXT NOT NULL REFERENCES villagers(id) ON DELETE CASCADE,
  memory_type TEXT NOT NULL CHECK (memory_type IN ('observation', 'reflection', 'plan')),
  content TEXT NOT NULL,
  importance INTEGER NOT NULL CHECK (importance BETWEEN 1 AND 10),
  timestamp_ms INTEGER NOT NULL,
  last_accessed_ms INTEGER NOT NULL,
  source TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_villager_memories_villager_time
  ON villager_memories(villager_id, timestamp_ms DESC);
```

Purpose:

- durable continuation of the current memory stream logic
- restore reflection/planning context after restart

### Table: `villager_relationships`

Durable relationship model.

```sql
CREATE TABLE villager_relationships (
  villager_id TEXT NOT NULL REFERENCES villagers(id) ON DELETE CASCADE,
  other_villager_id TEXT NOT NULL REFERENCES villagers(id) ON DELETE CASCADE,
  perception TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (villager_id, other_villager_id)
);
```

Purpose:

- preserve social continuity
- avoid wiping affinities and opinions on restart

### Table: `world_events`

Event ledger for important simulation events.

```sql
CREATE TABLE world_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  tick_number INTEGER NOT NULL,
  simulation_time_minutes INTEGER NOT NULL,
  actor_id TEXT,
  target_id TEXT,
  room_id TEXT,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_world_events_tick ON world_events(tick_number DESC);
CREATE INDEX idx_world_events_type ON world_events(event_type, created_at DESC);
```

Suggested `event_type` values:

- `assembly_started`
- `assembly_role_assigned`
- `assembly_completed`
- `wage_paid`
- `tax_collected`
- `meal_purchased`
- `villager_hungry`
- `reflection_created`
- `chat_occurred`
- `mayor_summons`
- `church_service`

Purpose:

- debugging
- observability
- post-hoc chronicles
- future replay/analytics

### Table: `simulation_checkpoints`

Optional but recommended.

```sql
CREATE TABLE simulation_checkpoints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tick_number INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

Purpose:

- crash recovery
- easier rollback during development
- support future diff/replay tooling

For v1 this can be omitted if `world_state + villagers + memories + relationships` are written transactionally each tick.

## Tax Model

## Phase 1: Minimal Tax Model

Implement the simplest viable system first:

1. Villager earns wage at workplace
2. Tax is deducted immediately from wage
3. Net pay goes to villager
4. Tax goes to `tax_policy.treasury_balance`
5. A `tax_collected` event is appended

Formula:

```text
gross_wage = WAGE_PER_WORK_HOUR
tax = labor_tax_per_hour
net_wage = max(0, gross_wage - tax)
```

Example:

- blacksmith earns `8`
- labor tax is `2`
- villager receives `6`
- treasury receives `2`

## Phase 2: Transaction Taxes

Once explicit trade transactions exist:

- meal purchase tax
- market transaction tax
- route/merchant tax

## Memory Model for the Village

The village should persist the existing per-agent memory stream, but with one key distinction:

- Engram stores project/development memory
- `villager_memories` stores simulation memory

Do not mix them.

Examples of simulation memories:

- "Aldric accepted the blacksmith role in the Year 0 assembly."
- "Mara paid tavern tax after serving the evening crowd."
- "Finn grew hungry after a long day in the forest."

## Catch-Up After Downtime

## Problem

If the server is offline for 2 hours, the village should not reset.
It should resume and progress.

## Strategy

Store:

- `world_state.last_tick_at`
- `world_state.simulation_time_minutes`
- `world_state.tick_count`

On startup:

1. Load `world_state`
2. Compute wall-clock downtime
3. Convert downtime into missed simulation ticks
4. Replay up to a safety cap
5. Persist final state

Example:

```text
tick interval = 15s
downtime = 10 minutes
missed_ticks = 40
```

Replay policy:

- if `missed_ticks <= 500`, replay all
- if larger, compress catch-up into coarse economic/social steps

This avoids massive startup stalls.

## Recommended Server Architecture

### New Modules

#### `src/server/world/schema.ts`

- SQL migration strings or schema builder

#### `src/server/world/db.ts`

- open SQLite database
- configure WAL
- busy timeout
- run migrations

#### `src/server/world/bootstrap.ts`

- create initial `world_state`
- seed `villagers`
- seed starting memories/relationships
- seed initial tax policy

#### `src/server/world/repository.ts`

- `loadWorldSnapshot()`
- `saveWorldSnapshot()`
- `appendWorldEvent()`
- `updateTaxPolicy()`

#### `src/server/world/simulator.ts`

- pure-ish simulation tick
- input: world snapshot
- output: next snapshot + events

#### `src/server/world/catchup.ts`

- replay missed ticks on startup/resume

## API Shape

### Read APIs

- `GET /api/world`
  - returns current world snapshot

- `GET /api/world/events`
  - returns recent world events

- `GET /api/world/treasury`
  - returns tax policy + treasury state

### Write APIs

- `POST /api/world/tick`
  - advances one tick
  - mostly internal/dev only

- `POST /api/world/bootstrap`
  - initialize fresh village database

- `POST /api/world/tax-policy`
  - update tax configuration or regime

## Integration Plan

## Step 1

Add SQLite world layer without changing gameplay behavior.

- serialize current in-memory state into SQLite
- load it back successfully

## Step 2

Move tick execution to the server simulation module.

- client reads snapshot
- server advances world

## Step 3

Persist villager memories and relationships.

## Step 4

Add tax deduction to wage and meal flows.

## Step 5

Add restart catch-up logic.

## Risks

### 1. LLM-Heavy Tick Loop on Server

If every catch-up tick calls LLM APIs, restart replay will be slow and expensive.

Mitigation:

- separate deterministic progression from expensive reflection/planning
- only generate plans/reflections at coarse intervals
- skip non-critical LLM steps during catch-up

### 2. Client/Server Drift

If Zustand can still mutate canonical state locally, the world will diverge.

Mitigation:

- make server snapshot authoritative
- restrict client to intents and render state

### 3. Memory Explosion

Persistent villager memories can grow quickly.

Mitigation:

- cap per-villager retained short-term memories
- archive low-importance memories
- keep reflections denser than raw observations

## Recommended First Migration

If you want the smallest viable first version, implement only:

- `world_state`
- `tax_policy`
- `villagers`
- `villager_memories`
- `villager_relationships`
- `world_events`

That is enough to survive restart and support taxes.
