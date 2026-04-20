# Proposal: Treasury Actions

## Context

The village now supports:

- persistent treasury balance
- editable labor tax
- persistent government regime

But the treasury still has no way to affect the world.

## Proposed Change

Add the first treasury spending actions, controlled from the mayor UI.

Initial scope:

1. `communal_meal`
   - spend treasury funds
   - reduce hunger across the village
   - add villager memories
   - log a world event
2. `guard_patrol_fund`
   - spend treasury funds
   - improve the guard's resources
   - add targeted memories
   - log a world event

## Why

This is the smallest useful next step after tax policy:

- taxes now have visible consequences
- the treasury becomes a gameplay loop instead of a counter
- it establishes the pattern for future public spending

## Success Criteria

1. The mayor can trigger a communal meal from the UI
2. The action is persisted in SQLite
3. Hunger is reduced for villagers
4. The treasury balance decreases
5. The action is logged in `world_events`
