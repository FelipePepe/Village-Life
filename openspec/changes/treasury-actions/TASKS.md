# Tasks: Treasury Actions

## Status

This slice is implemented in code and supports multiple treasury sinks.

## Phase 1: Server Spending Action

### Task 1.1: Add repository helper
- [x] Add `applyTreasuryAction("communal_meal")`
- [x] Validate treasury balance
- [x] Persist updated snapshot and world event

### Task 1.2: Add API route
- [x] Create `src/app/api/world/treasury-action/route.ts`
- [x] Return updated world snapshot

## Phase 2: Mayor UI

### Task 2.1: Add treasury spending control
- [x] Add `Banquete comunal` button
- [x] Add `Fondo de patrulla` button
- [x] Disable if treasury is insufficient
- [x] Hydrate store from updated snapshot
