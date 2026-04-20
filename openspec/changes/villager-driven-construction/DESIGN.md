# Design: Villager-Driven Construction

## Guiding Principle

The map is a **consequence** of the simulation, not its scaffolding. Any permanent change to the village footprint must be reachable through villager actions in the server tick. Hand-edits to `tilemap.ts` are seed-only.

## Data Model

### Tile grid in the snapshot

Add to `WorldSnapshot`:

- `tiles: TileType[][]` — row-major grid, same dimensions as the current `MAP_ROWS × MAP_COLS`
- `tilesVersion: number` — monotonically incremented whenever `tiles` mutates, so the client can cheaply decide whether to rebuild Phaser graphics

Rationale: a full grid is ~55×35 = 1925 numbers, small enough to round-trip per tick without needing a diff layer. We can add diffing later if snapshot size becomes a problem.

On a fresh world, `repository.ts` seeds `tiles` from `buildVillageTilemap()`. Once seeded, `buildVillageTilemap` is never called again for that world.

### Resources

Add to `WorldSnapshot`:

- `resources: { wood: number; stone: number }` — village-level stockpiles

Per-agent carrying is out of scope; resources go straight into the communal pile when harvested. This keeps the first slice simple and matches the "communal" tone of Year 0.

### Construction projects

Add to `WorldSnapshot`:

```
constructionProjects: Record<string, ConstructionProject>
```

Where:

```
ConstructionProject {
  id: string
  plotBuildingId: string        // the expansion_plot being built on
  targetKind: Building["kind"]  // what it will become
  initiatorId: AgentId          // who started it
  approvalStatus: "private" | "pending_vote" | "approved" | "rejected"
  laborTicksRequired: number
  laborTicksCompleted: number
  resourceCost: { wood: number; stone: number }
  resourcesPaid: { wood: number; stone: number }
  startedAt: string
  completedAt?: string
}
```

The `Building` kind `expansion_plot` already exists; we add a `constructionProjectId?: string` field on `Building` so the render layer can show scaffolding.

## Tick Flow

Inside `advanceWorldTick`, after the existing economy/aging/relationship passes, add a **construction pass**:

1. **Needs appraisal** — compute pressures:
   - `housingPressure` = homeless agents + households over capacity
   - `foodPressure` = avg villager hunger
   - `securityPressure` = recent negative events (placeholder for later)

2. **Resource collection** — villagers whose `role` and current task make sense (hunter, farmer, idle villager) may produce wood (working a forest tile → `DIRT`, +1 wood) or stone (quarry placeholder → +1 stone). Only one harvester per tile per tick.

3. **Project initiation** — with probability scaled by pressure, an eligible villager proposes a project:
   - private house if they lack a home and have enough wood
   - public building if treasury + regime allow
   - selects a free `expansion_plot` closest to the initiator

4. **Approval** — depending on regime:
   - `autocracy` / `monarchy`: ruler's directive flag gates public builds; private builds auto-approved
   - `democracy`: public builds enter `pending_vote` and are resolved through the existing assembly machinery (`assemblyStatus` already has `deliberating` / `complete`)

5. **Labor application** — each approved project accumulates labor ticks from villagers within range of the plot. When `laborTicksCompleted >= laborTicksRequired` and resources are fully paid, the project completes.

6. **Completion** — rasterize the target building's footprint into `tiles`, bump `tilesVersion`, mutate the `Building` record (kind, label, capacity), free `constructionProjectId`, emit a `construction_completed` world event.

## Building → Tile Rasterization

A pure function `rasterizeBuilding(building, tiles)` writes walls/floor/door/windows based on `building.kind` and `building.position`. The same function seeds initial buildings from the seed grid so we have a single source of truth.

Each kind has a small template (e.g. house: 4×5 WALL rectangle, 3×3 WOOD_FLOOR interior, one DOOR on the south edge, two WINDOWs). Templates live in `src/server/world/buildingTemplates.ts`.

## Client Rendering

`VillageScene.create()` already calls `buildVillageTilemap()`. Change it to read `tiles` from the hydrated `villageStore` snapshot instead. When `tilesVersion` changes between ticks, call `drawTilemap()` again. Everything else (camera, pathfinding, room labels) stays the same, except `findPath` reads from the snapshot grid.

`ROOM_ZONES` stays hand-authored for now — room labels are cosmetic metadata, not gameplay state.

## Migration

- First boot after this change: existing snapshots have no `tiles`. Repository detects `tiles === undefined`, runs `buildVillageTilemap()` once, saves back. No data loss.
- `resources` and `constructionProjects` default to `{wood: 0, stone: 0}` and `{}` respectively for existing snapshots.

## Risks

### 1. Snapshot bloat

Full grid per tick. Mitigation: if payloads hurt, switch `tiles` to a run-length or diff-against-seed encoding. Measure before optimizing.

### 2. Construction spam

Villagers always wanting to build. Mitigation: per-villager cooldown, cap active projects per district, require resources before entering `pending_vote`.

### 3. Plot placement looking wrong

Rasterizing houses on the grid can produce unreachable doors. Mitigation: project initiation validates that the plot footprint + door tile has a walkable neighbor on a PATH or GRASS tile; reject otherwise.

### 4. Democracy deadlock

Assembly never approves, no public builds. Mitigation: private housing path does not require votes; democracy only blocks *public* construction. Population growth still gets homes.

### 5. Client desync after completion

Phaser graphics not redrawn after tile mutation. Mitigation: `tilesVersion` comparison drives a single `drawTilemap()` redraw per change.

## First Implementation Slice

The smallest vertical slice that proves the architecture:

1. Move `tiles` into `WorldSnapshot` and schema; render from snapshot.
2. Add `resources` + a minimal wood harvest from forest tiles (no stone yet).
3. Add `constructionProjects` and a single action: homeless villager → private house on nearest `expansion_plot`.
4. Rasterize the completed house back into `tiles`.
5. Assign the new building as the initiator's household home.

No governance, no public builds, no stone, no destruction in this slice. Those land in later phases.
