# Design: Generational Village Expansion

## Architecture

This change expands the world model in four directions:

1. **Space**
   - buildings
   - residences
   - expansion plots

2. **Social structure**
   - households
   - relationship graph

3. **Demography**
   - age
   - life stage
   - births
   - death/succession later

4. **History**
   - lineage events
   - family changes
   - settlement growth

## Phase Order

### Phase 1: Foundations

- persistent houses/buildings
- persistent households
- persistent relationship graph
- age/life-stage fields on agents

### Phase 2: Social Dynamics

- affinity/attraction updates
- cohabitation
- pairing and marriage

### Phase 3: Generational Dynamics

- pregnancy/birth or simplified descendant creation
- child agents
- growing up into adults

### Phase 4: Settlement Growth

- build/allocate new houses
- population pressure on map expansion

## Data Model

### Buildings

Introduce a persistent building model:

- `id`
- `kind`
- `room_id`
- `label`
- `position`
- `capacity`
- `occupant_ids`
- `upgrade_level`

Initial `kind` values:

- `house`
- `tavern`
- `church`
- `town_hall`
- `market_stall`
- `forge`
- `farmstead`
- `expansion_plot`

### Households

Introduce a persistent household model:

- `id`
- `home_building_id`
- `member_ids`
- `head_id`
- `formed_at`

Households are the core unit for:

- sleeping
- family grouping
- future domestic economy

### Relationships

Replace the current flat perception strings with structured edges:

- `agent_a`
- `agent_b`
- `affinity`
- `trust`
- `attraction`
- `rivalry`
- `kinship`
- `relationship_kind`
- `updated_at`

Suggested `relationship_kind` values:

- `stranger`
- `acquaintance`
- `friend`
- `rival`
- `courtship`
- `partner`
- `spouse`
- `parent`
- `child`
- `sibling`

### Agent Demography

Each agent needs:

- `homeId`
- `householdId`
- `ageYears`
- `lifeStage`
- optional `partnerId`
- optional `parentIds`

Initial `lifeStage` values:

- `child`
- `young_adult`
- `adult`
- `elder`

## Persistence

SQLite additions:

- `buildings`
- `households`
- `relationship_edges`

Agent table also gets:

- `home_id`
- `household_id`
- `age_years`
- `life_stage`
- `partner_id`
- `parent_ids_json`

## Map Strategy

Do not immediately redraw the full playable map for every future need.

Instead:

1. reserve expansion zones now
2. model buildings in persistence first
3. update rendered map progressively

This prevents repeated destructive map rewrites.

## Pairing and Marriage Logic

Do not start from marriage itself.

Use staged progression:

1. repeated positive interaction
2. rising attraction and trust
3. transition to `courtship`
4. cohabitation or formal union
5. transition to `partner` / `spouse`

## Descendants

The first descendant model can be simplified:

- create child agent entry
- assign parents
- assign home and household
- set lifeStage = `child`
- keep child mostly passive at first

Later phases can add:

- schooling
- inheritance
- profession choice
- adulthood transition

## Risks

### 1. Population explosion

Mitigation:

- cap births by housing capacity
- require household stability
- gate births by food/treasury/economic conditions later

### 2. Artificial relationships

Mitigation:

- add structured relationship state before adding marriage
- avoid direct random spouse generation

### 3. Map churn

Mitigation:

- persist building model before fully redrawing every district

## First Implementation Slice

The correct first code slice is:

1. persistent buildings
2. persistent households
3. structured relationship persistence
4. age/life-stage fields on villagers

That is enough foundation to support all later family systems.
