# Design: Village Life Transformation

## Status

**Implemented; retained as an architectural snapshot.**

The original transformation plan is obsolete as a to-do list. This file now summarizes the architecture that actually emerged after the office-to-village shift.

## Current Architecture

### 1. Product surface

- `src/app/page.tsx` renders the authenticated village app
- `src/components/village/VillageSimulation.tsx` is the active simulation shell
- `src/components/village/AgentHUD.tsx` and `AgentDetail.tsx` expose villager state, treasury, household, and relationship information

### 2. Canonical world ownership

The server owns the village state.

Flow:

1. client loads `/api/world`
2. Zustand hydrates from the returned snapshot
3. client requests ticks through `POST /api/world`
4. server advances the world and persists the updated snapshot
5. client rehydrates from the canonical response

### 3. Persistence

`src/server/world/` now contains:

- `db.ts` — SQLite bootstrap
- `schema.ts` — schema creation / compatibility columns
- `repository.ts` — snapshot load/save, catch-up, economy, relationships, births, aging, treasury actions

### 4. Simulation systems

The implemented village model includes:

- Year 0 / established phase state
- buildings and households
- structured relationship edges
- household formation
- births and descendants
- life-stage progression
- coming-of-age occupation hooks
- labor tax and treasury balance
- treasury spending actions

### 5. Rendering layer

- Phaser renders the tilemap and villager sprites
- the active scene is `src/game/scenes/VillageScene.ts`
- room zones and pathfinding live under `src/game/utils/`

### 6. LLM-backed behaviors

Routes under `src/app/api/agent/` and `src/app/api/village/` use the Copilot-backed OpenAI client for:

- plan generation
- villager chat
- reflection
- Year 0 role assembly

Dynamic villagers now need snapshot-aware resolution, not only static `INITIAL_AGENTS`.

## Remaining Design Debt

The main technical debt left from the transformation is not conceptual; it is structural:

- `src/server/world/repository.ts` is doing too much
- some technical identifiers still use `sdd-office`
- historical OpenSpec docs can still drift if not pruned periodically
