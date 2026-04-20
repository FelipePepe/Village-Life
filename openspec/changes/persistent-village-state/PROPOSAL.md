# Proposal: Persistent Village State and Tax System

## Context

The current simulation keeps the village world in client/runtime memory:

- Zustand stores the live agent state
- agent memories are in-memory arrays
- simulation time advances only while the app is running

This means the village effectively resets if the server restarts, the browser reloads, or the process crashes.

We also now have the beginnings of a real economy:

- villagers have `money`
- villagers have `hunger`
- work generates wages
- meals cost money
- Sandman can earn charm income

The next missing layer is durable world progression plus taxes.

## Proposed Change

Add a dedicated SQLite-backed world persistence layer for the simulation, separate from Engram.

### Goals

1. Persist the village world across server restarts
2. Resume simulation from the last durable checkpoint
3. Support "catch-up" progression after downtime
4. Add taxes and a village treasury
5. Keep Engram for coding-agent memory only

### Non-Goals

1. Replacing Engram
2. Persisting Phaser/UI-only state
3. Building a full multiplayer backend
4. Perfect real-time simulation while the server is offline

## Why Separate This From Engram

Engram stores development memory and long-lived coding context.
It should not be the source of truth for:

- world time
- villager money/hunger
- government state
- treasury balance
- per-agent simulation memories

The village needs its own transactional state model.

## High-Level Design

Introduce a new server-side persistence module:

- `src/server/world/db.ts` — SQLite connection + migrations
- `src/server/world/repository.ts` — load/save world state
- `src/server/world/simulator.ts` — deterministic tick progression
- `src/server/world/bootstrap.ts` — initialize a fresh village

Zustand becomes a client projection of server state instead of the canonical source of truth.

## Success Criteria

1. Restarting the app does not reset the village
2. Agents keep their role, money, hunger, memories, and relationships
3. Simulation time resumes from SQLite
4. Taxes accumulate into a treasury
5. The village can advance by replaying missed ticks after downtime
