# Village Life 🏘️

> A persistent medieval village simulation inspired by [Park et al. (2023)](https://arxiv.org/abs/2304.03442), where generative villagers live, work, remember, form households, pay taxes, raise descendants, and evolve over time.

## Overview

The current project is no longer an office sim. The active product is a **village/world simulation** with:

- **Persistent world state** in SQLite
- **Server-owned ticks** exposed through `/api/world`
- **Villager memory, plans, chat, and reflection** powered by the Copilot API
- **Households, relationship edges, descendants, and life-stage progression**
- **Tax policy and treasury actions** that affect the whole village

## Stack

- **Frontend**: Next.js 16 + TypeScript + Tailwind CSS + Phaser 4
- **Backend**: App Router route handlers + GitHub Device Flow + Copilot-backed OpenAI client
- **State**: Zustand on the client, canonical SQLite world state on the server

## Getting Started

```bash
npm install
npm run dev
npm run lint
```

Open [http://localhost:3000](http://localhost:3000).

## Core Architecture

### Auth

GitHub Device Flow is required before the simulation APIs can run.

### Canonical world flow

```
client UI
  -> GET /api/world
  -> hydrate useVillageStore

tick loop
  -> POST /api/world { mode: "tick" }
  -> advanceWorldTick()
  -> persist updated snapshot
  -> return canonical world snapshot
```

### World systems

- `src/server/world/db.ts` — SQLite bootstrap and WAL configuration
- `src/server/world/schema.ts` — schema creation / incremental migration hygiene
- `src/server/world/repository.ts` — snapshot load/save, tick advancement, restart catch-up, taxes, treasury, births, aging, and relationships
- `src/store/villageStore.ts` — client projection of the canonical world

## Key Features

1. **Year 0 to established village** foundations
2. **Home and household persistence**
3. **Structured relationship graph**
4. **Couples, families, births, and descendants**
5. **Coming-of-age transitions with occupation paths**
6. **Tax policy and treasury spending**
7. **Phaser village rendering with room zones and pathfinding**

## Notes

- The repository name is still `sdd-office`, but the product domain is **village-life**.
- Some legacy `office` file names remain for compatibility, but active behavior and docs should be interpreted in village terms.
