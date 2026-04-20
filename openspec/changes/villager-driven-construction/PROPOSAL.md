# Proposal: Villager-Driven Construction

## Context

The village now has:

- persistent world state in SQLite
- first-class `Building` records with kinds including `expansion_plot`
- households, relationships, descendants and aging
- a treasury, tax policy and regime (democracy / monarchy / autocracy)
- a canonical server tick (`advanceWorldTick`)

But the **map itself is still hand-authored**. `src/game/utils/tilemap.ts` hardcodes every wall, door, field and plaza in `buildVillageTilemap()`. Expansion plots exist as data but never become houses. If the population grows (births work), there is nowhere new to go.

Current map growth is a developer editing a file. We want map growth to be an **emergent consequence of the simulation** — villagers build, clear and occupy the village themselves, constrained by labor, resources, treasury and governance.

## Proposed Change

Make the tile grid part of the persisted `WorldSnapshot` and let villager actions mutate it during the server tick.

### Pillars

1. **Mutable map as world state**
   - grid of tiles lives in the snapshot, seeded once from `buildVillageTilemap`
   - the client renders from the snapshot, no longer rebuilds the grid on load

2. **Resources**
   - minimal first pass: `wood` and `stone` as world-level stockpiles
   - forest/quarry tiles produce wood/stone when worked by a villager
   - resources are consumed by construction

3. **Construction actions**
   - first action: convert an `expansion_plot` into a real building (`house`, `cottage`, `market_stall`, `farmstead`)
   - action runs over N ticks, reserves the plot, consumes resources and labor, and at completion mutates the tile grid (walls, doors, windows, floor) and upgrades the `Building` record in place
   - other actions land later: `clear_forest`, `pave_path`, `expand_farm`

4. **Governance gating**
   - private construction (own household house): only needs resources + labor
   - public construction (market stall, well, guard post, granary): needs treasury spend and is gated by the current regime — democracy requires assembly approval, monarchy/autocracy by the ruler

5. **Demand signals**
   - overcrowded households and homeless children produce a `housing_shortage` pressure that biases villagers toward building
   - food shortage biases toward farm expansion; insecurity biases toward guard posts

## Why

- Closes the loop between population growth (already implemented) and the physical village — today births happen but the village can't physically absorb them.
- Makes the existing systems (treasury, taxes, regime, assembly, relationships) load-bearing on visible outcomes instead of decorative.
- Removes the "developer edits tilemap.ts" bottleneck: future districts happen inside the simulation.
- Produces emergent, visible history — the map after 20 generations should not look like the map at year 0.

## Non-Goals

- No terrain generation, no procedural biomes. The initial seed stays hand-authored.
- No player-driven building placement from the UI (that may come later as a monarch action).
- No destruction/decay system in this change. Buildings only appear.
- No multi-tile pathing changes — pathfinding already works on any walkable tile, so it only needs to re-read the grid after a construction completes.

## Success Criteria

1. The grid in `WorldSnapshot` is the source of truth; `buildVillageTilemap` is only used as seed when there is no persisted snapshot.
2. A villager with enough wood, labor and (for public builds) treasury approval can turn an `expansion_plot` into a real building over several ticks, and the change survives reload.
3. At least one new house appears organically within 200 ticks of a fresh village under default settings.
4. In democracy mode, a public build cannot start without an assembly vote; in monarchy/autocracy, the ruler's directive is sufficient.
5. After the first villager-built house, children or new couples can be assigned to it as a household home.
