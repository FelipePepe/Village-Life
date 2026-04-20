# Tasks: Editable Tax Policy Management

## Status

This slice is implemented in code and should now be treated as complete.

## Phase 1: Server API

### Task 1.1: Add repository helpers
- [x] Add `getTaxPolicy()`
- [x] Add `updateTaxPolicy()`
- [x] Append tax policy update events

### Task 1.2: Add API route
- [x] Create `src/app/api/world/tax-policy/route.ts`
- [x] Validate tax/rule updates
- [x] Return updated policy payload

## Phase 2: UI

### Task 2.1: Add mayor fiscal controls
- [x] Add tax increment/decrement controls
- [x] Add regime switch controls
- [x] Handle loading/error state

### Task 2.2: Sync store with API result
- [x] Update store policy fields from API response
- [x] Keep treasury display in sync
