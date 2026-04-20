# Tasks: Villager-Driven Construction

## Phase 1: Map as World State

### Task 1.1: Move tile grid into WorldSnapshot
- [x] Add `tiles: TileType[][]` and `tilesVersion: number` to `WorldSnapshot` in `src/types/world.ts`
- [x] Persist in `src/server/world/schema.ts` (serialize grid as JSON blob, version as integer)
- [x] Seed from `buildVillageTilemap()` on first load in `src/server/world/repository.ts`
- [x] Return `tiles` and `tilesVersion` in every snapshot response

**Commit:** `feat(world): persist tile grid in world snapshot`

### Task 1.2: Client renders from snapshot grid
- [x] `useVillageStore` holds `tiles` and `tilesVersion`
- [x] `VillageScene` reads tiles from the store instead of calling `buildVillageTilemap`
- [x] Re-run `drawTilemap()` when `tilesVersion` changes
- [x] `findPath` / movement helpers read from snapshot-driven map state

**Commit:** `feat(render): drive Phaser tilemap from world snapshot`

## Phase 2: Resources and Harvest

### Task 2.1: Add communal resource stockpile
- [x] Add `resources: { wood: number; stone: number }` to `WorldSnapshot`
- [x] Persist in schema, default `{0, 0}`
- [x] Surface current stockpile in the HUD

**Commit:** `feat(world): add communal resource stockpile`

### Task 2.2: Wood harvest action
- [x] Extend movement/task assignment to let eligible villagers work a forest tile
- [x] On harvest: tile transitions `GRASS2 → DIRT`, `resources.wood += 1`, `tilesVersion++`
- [x] Emit `wood_harvested` world event

**Commit:** `feat(sim): villagers harvest wood from forest tiles`

## Phase 3: Private Construction

### Task 3.1: Building template rasterizer
- [x] Create `src/server/world/buildingTemplates.ts` with per-kind footprints
- [x] Pure `rasterizeBuilding(building, tiles)` writes walls/doors/windows/floor
- [ ] Re-seed initial map through the same function (proves parity with hand-authored grid)

**Commit:** `feat(world): add building template rasterizer`

### Task 3.2: Construction project model
- [ ] Add `ConstructionProject` type and `constructionProjects` map to `WorldSnapshot`
- [ ] Add `constructionProjectId?: string` on `Building`
- [ ] Persist new table in schema

**Commit:** `feat(world): add construction project model`

### Task 3.3: Private house construction action
- [ ] Homeless villager detects nearest free `expansion_plot`
- [ ] Validates footprint walkability and door neighbor
- [ ] Creates `ConstructionProject` with status `private` and required wood/labor
- [ ] Villager contributes labor each tick while nearby
- [ ] On completion: rasterize house into `tiles`, update Building kind/label/capacity, emit `construction_completed`

**Commit:** `feat(sim): private house construction by homeless villagers`

### Task 3.4: Assign new home to initiator's household
- [ ] Move initiator (and any dependents) into the new building
- [ ] Create/update `Household` record with the new `homeBuildingId`
- [ ] Surface the move through an agent memory and world event

**Commit:** `feat(sim): move villagers into newly built homes`

## Phase 4: Public Construction and Governance

### Task 4.1: Public build proposals
- [ ] Pressure signals: `housingPressure`, `foodPressure`, `securityPressure`
- [ ] Eligible proposers (mayor, elders, ruler) can initiate public builds (`market_stall`, `granary`, `farmstead`, `guard_post`)
- [ ] Projects start as `pending_vote` in democracy, `approved` otherwise

**Commit:** `feat(sim): public construction proposals`

### Task 4.2: Regime-gated approval
- [ ] Democracy: route `pending_vote` projects through the assembly; approve on quorum
- [ ] Monarchy/autocracy: leader directive approves
- [ ] Treasury debited when approved and resources paid
- [ ] Rejected projects release their plot

**Commit:** `feat(sim): gate public construction by regime`

### Task 4.3: Stone harvest
- [ ] Add quarry tile or designated stone source
- [ ] Stone harvest mirrors wood: tile change, stockpile increment
- [ ] Public builds can require stone in addition to wood

**Commit:** `feat(sim): stone resource and harvest`

## Phase 5: Demand and UX

### Task 5.1: Visualize construction in progress
- [ ] Scaffolding tile or overlay on active `expansion_plot`
- [ ] Villager detail shows current construction contribution
- [ ] HUD shows active projects and their progress

**Commit:** `feat(ui): visualize active construction projects`

### Task 5.2: Expose demand signals
- [ ] Show housing / food / security pressure in the HUD
- [ ] Emit world events when pressures cross thresholds

**Commit:** `feat(ui): expose village demand signals`

## Phase 6: Verification and SDD Sync

### Task 6.1: Keep SDD, memory and lint green
- [ ] Update OpenSpec docs with final implemented behavior
- [ ] Save implementation summary in Engram
- [ ] Run lint and typecheck after each phase

**Commit:** `chore(spec): sync villager-driven construction`
