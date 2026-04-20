# Proposal: Village Life Transformation

## Status

**Implemented.**

This change captured the original transformation from the old office simulation into the current medieval village simulation. It should now be read as historical context, not as pending work.

## What Changed

- Replaced office-era framing with a village/world domain
- Introduced village roles, locations, and social routines
- Moved the live experience to `VillageSimulation`
- Added persistent world state in SQLite
- Added taxes, treasury actions, households, relationship edges, descendants, and aging
- Kept the core generative-agent loop: memory, planning, reflection, and social interaction

## Current Product Direction

The live product is a **persistent village simulation**, not a rename exercise.

The next meaningful work is not “transform office into village” again, but to deepen the village systems:

- richer descendants and profession inheritance
- world/system modularization
- balancing economy, politics, and household growth
- continued cleanup of stale historical docs when they stop being useful
