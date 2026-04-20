# Proposal: Editable Tax Policy Management

## Context

The village now has:

- persistent treasury balance
- labor tax applied during wage generation
- persisted tax policy in SQLite

But tax policy is still effectively static:

- no dedicated API to update it
- no UI to change it
- no event trail for fiscal policy changes

## Proposed Change

Add a small but complete tax policy management slice:

1. Dedicated server API for reading/updating tax policy
2. Persistent updates to SQLite
3. Event logging for fiscal policy changes
4. Mayor-only UI panel to:
   - increase/decrease labor tax
   - change government regime

## Why

This is the smallest meaningful next step after adding treasury persistence:

- it makes taxes governable instead of hard-coded
- it turns the treasury into an actual system
- it establishes the pattern for future policy controls

## Success Criteria

1. Labor tax can be edited from the UI
2. Regime can be changed from the UI
3. Changes survive restart
4. Policy changes are logged in `world_events`
