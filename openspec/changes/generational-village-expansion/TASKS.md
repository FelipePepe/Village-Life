# Tasks: Generational Village Expansion

## Phase 1: Foundations

### Task 1.1: Add building persistence
- [x] Add building types to world model
- [x] Add `buildings` SQLite table
- [x] Seed initial houses and civic buildings

**Commit:** `feat(world): add persistent village buildings`

### Task 1.2: Add household persistence
- [x] Add household types to world model
- [x] Add `households` SQLite table
- [x] Seed initial households

**Commit:** `feat(world): add persistent households`

### Task 1.3: Add structured relationships
- [x] Add relationship edge type to world model
- [x] Add `relationship_edges` SQLite table
- [x] Seed baseline relationships from current villager data

**Commit:** `feat(world): add persistent relationship graph`

### Task 1.4: Add agent demographic fields
- [x] Add `homeId`
- [x] Add `householdId`
- [x] Add `ageYears`
- [x] Add `lifeStage`
- [x] Add optional lineage fields

**Commit:** `feat(world): add villager demographic fields`

## Phase 2: Map and Housing

### Task 2.1: Expand map for housing growth
- [x] Expand the playable tilemap for residential districts
- [x] Add visible houses in north and south housing zones
- [x] Add reserved expansion plots and align them with building coordinates
- [x] Add room zones and waypoints for new housing districts
- [x] Render building occupancy in UI and scene labels

**Commit:** `feat(map): expand village layout for homes and growth`

### Task 2.2: Make homes part of daily life
- [x] Route night routines to each villager home instead of the inn
- [x] Use household/home data to assign sleep positions
- [x] Keep guard and special roles on their own exceptions only when needed

**Commit:** `feat(sim): route villagers to persistent homes`

## Phase 3: Social Dynamics

### Task 3.1: Add relationship evolution rules
- [x] Update affinity/trust/attraction over time based on proximity and shared life
- [x] Add rivalry drift for conflicting interactions
- [x] Add courtship transitions
- [x] Add partner transitions
- [x] Add spouse transitions

**Commit:** `feat(sim): add relationship evolution`

### Task 3.2: Add household formation rules
- [x] Support cohabitation
- [x] Support new households after unions
- [x] Reassign buildings and household membership when couples form
- [x] Persist household type and head changes

**Commit:** `feat(sim): add household formation`

### Task 3.3: Add social visibility
- [x] Show partner, parents, children and strongest bonds in agent detail
- [x] Show household members and residence in UI
- [x] Surface relationship changes through world events and memories

**Commit:** `feat(ui): expose family and relationship state`

## Phase 4: Descendants

### Task 4.1: Add child agent creation
- [x] Allow dynamic non-fixed agent ids
- [x] Add child creation logic
- [x] Persist parent/child links
- [x] Add sibling links
- [x] Add world events for births
- [x] Add initial child household/home assignment

**Commit:** `feat(sim): add descendant generation`

### Task 4.2: Add life-stage progression
- [x] Age villagers over simulation time
- [x] Transition life stage thresholds automatically
- [x] Promote children into young adults
- [x] Keep adulthood hooks ready for future profession assignment

**Commit:** `feat(sim): add aging and life-stage progression`

## Phase 5: Verification and Persistence Hygiene

### Task 5.1: Keep SDD and memory in sync
- [x] Update OpenSpec docs with implemented behavior
- [x] Save the implementation summary in Engram
- [x] Re-run lint and typecheck after the generational slice

**Commit:** `chore(spec): sync generational implementation and memory`
