# Tasks: Persistent Village State and Tax System

## Current Status

The original checklist is now mostly implemented. The server owns the canonical world state, persists it in SQLite, and the client hydrates from `/api/world`.

## Phase 1: World Persistence Foundation

### Task 1.1: Add server world persistence module
- [x] Create `src/server/world/`
- [x] Add `db.ts`
- [x] Add `schema.ts`
- [x] Add `repository.ts`
- [x] Consolidate bootstrap logic inside the repository (`createInitialSnapshot`) instead of a separate `bootstrap.ts`

### Task 1.2: Define and run SQLite migrations
- [x] Create core tables for world state, tax policy, villagers, world events, buildings, households, and relationship edges
- [x] Configure WAL mode
- [x] Apply schema evolution incrementally in `ensureWorldSchema()`

### Task 1.3: Add world bootstrap
- [x] Seed world state from village defaults
- [x] Seed villagers from `src/lib/agents.ts`
- [x] Seed initial relationships and household/building state
- [x] Seed default tax policy

## Phase 2: Server-Owned Simulation

### Task 2.1: Create world snapshot model
- [x] Define load/save snapshot functions
- [x] Map persisted rows to runtime world state
- [x] Map runtime world state back to persistence

### Task 2.2: Move tick logic behind server simulator
- [x] Run canonical tick advancement on the server
- [x] Persist tick output transactionally
- [x] Keep the client store as a projection of the server snapshot
- [ ] Split `repository.ts` into smaller modules if world logic becomes harder to maintain

## Phase 3: Taxes

### Task 3.1: Add labor tax
- [x] Deduct labor tax from hourly wages
- [x] Credit treasury balance
- [x] Emit `tax_collected`-style world state changes through persisted tick/event flow

### Task 3.2: Add policy update mechanism
- [x] Create endpoint for tax policy updates
- [x] Persist regime and tax rates
- [x] Expose treasury state through world APIs

## Phase 4: Restart Survival

### Task 4.1: Add restart recovery
- [x] Persist `last_tick_at`
- [x] Replay missed ticks on startup/read
- [x] Add safety cap for long downtime catch-up

### Task 4.2: Add crash-safe persistence boundaries
- [x] Save world state transactionally per tick
- [x] Append world events in the same transaction
- [x] Keep recovery path deterministic through persisted snapshots

## Phase 5: UI Integration

### Task 5.1: Hydrate client from server snapshot
- [x] Add `GET /api/world`
- [x] Load initial world into Zustand
- [x] Stop relying on purely in-memory boot state

### Task 5.2: Show treasury and taxes
- [x] Add treasury panel / controls in the village UI
- [x] Show active tax rates
- [x] Surface government regime
