# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev     # dev server (Next.js + Turbopack)
npm run lint    # ESLint
```

Never run `npm run build` after changes — per project rules.

Kill the dev server by port, not by a stale PID:

```bash
kill $(lsof -ti :3000)
```

## Environment

`.env.local` is required. Minimum variables:

```
GITHUB_CLIENT_ID=   # GitHub OAuth App — device flow only, no client secret
SESSION_SECRET=     # iron-session key, >= 32 chars
```

For mobile development on local network, add to `next.config.ts`:

```ts
allowedDevOrigins: ["192.168.1.x"]
```

Next.js 16 blocks cross-origin requests from non-localhost origins by default.

## Architecture

**Current product**: a persistent medieval village simulation. The old "office" framing is legacy; the active gameplay and server model are village/world-based.

**Stack**: Next.js 16 (App Router) · Phaser 4 (Canvas) · Zustand · iron-session · OpenAI client pointed at GitHub Copilot API · `node:sqlite`

## Auth flow

GitHub Device Flow (RFC 8628) — no OAuth callback URL needed.

```
/api/auth/device/start  -> returns userCode + deviceCode
/api/auth/device/poll   -> polls GitHub, writes iron-session cookie on success
/api/auth/me            -> reads session, returns { user } or { user: null }
/api/auth/signout       -> destroys cookie
```

Session is read server-side via `getSession()` from `src/lib/session.ts`. The `accessToken` from the session is passed to `createCopilotClient()` for Copilot-backed LLM calls.

## App structure

`src/app/page.tsx` is the active entry point:

```
AuthGuard
  -> VillageSimulation
  -> AgentHUD
```

Village UI components under `src/components/village/` are the primary surface. `src/components/office/` is legacy unless the current code path explicitly references it.

## Canonical world flow

The **server-side world snapshot is the source of truth**. Do not move core simulation authority back into the client.

```
useAgentTick
  -> POST /api/world { mode: "tick" }
  -> advanceWorldTick() in src/server/world/repository.ts
  -> persist snapshot in SQLite
  -> hydrate useVillageStore with returned snapshot
```

`/api/world` also supports:

- `GET` -> load + catch up the persisted world snapshot
- `POST` with `mode: "snapshot"` -> save a full snapshot

## World model

`WorldSnapshot` in `src/types/world.ts` currently includes:

- agents and agent directives
- buildings
- households
- relationship edges
- simulation time and tick count
- active event
- village phase: `year0` or `established`
- assembly status: `idle`, `gathering`, `deliberating`, `complete`
- tax policy and treasury balance
- `lastTickAt`

The project now models more than movement/chat. It includes homes, family structure, demographic progression, relationships, taxes, treasury actions, and generational hooks.

## Village systems

### Year 0 and role assembly

The village starts in a bootstrap phase. Role assignment is handled through `/api/village/role-assembly`, which:

1. reads session auth
2. builds a village-specific prompt
3. calls the Copilot API
4. normalizes the JSON response

### Economy, taxes, and treasury

Tax policy is managed through `/api/world/tax-policy`.

- `regime`: `democracy` | `monarchy` | `autocracy`
- `laborTaxPerHour`: integer 0..8

Treasury actions currently go through `/api/world/treasury-action`:

- `communal_meal`
- `guard_patrol_fund`

### Persistence

World persistence lives in `src/server/world/`.

- `db.ts` -> opens the SQLite database
- `schema.ts` -> ensures schema
- `repository.ts` -> loads, advances, catches up, and saves world state

This layer persists world state, tax policy, villagers, buildings, households, relationships, and world events.

## Client state

`src/store/villageStore.ts` is the active Zustand store. It holds:

- agents
- chat history
- buildings, households, relationship edges
- phase/assembly state
- tax policy and treasury balance
- selected agent and active event
- hydration from canonical world snapshots

Prefer extending `villageStore` over reviving `officeStore` patterns unless you are explicitly working in untouched legacy code.

## Phaser integration

`src/game/PhaserGame.tsx` still powers the canvas layer and is loaded with `next/dynamic` and `ssr: false`.

Important engine details still apply:

- `scene.events` is unavailable until the scene boots; bind scene events inside `game.events.once("ready", ...)`
- procedural sprite textures created with `scene.textures.createCanvas()` need `tex.refresh()`
- drag-to-pan should use position deltas, not pointer velocity

## LLM layer

LLM-backed routes follow the same basic pattern:

1. read session with `getSession()`
2. create a Copilot-backed OpenAI client with `createCopilotClient()`
3. parse/normalize the result before applying it to the world

Zod v4 + `zod-to-json-schema` v3 still need the existing `as any` workaround where that integration is used.

## Key files

| Path | Purpose |
|---|---|
| `src/app/page.tsx` | Main authenticated village UI entry |
| `src/components/village/VillageSimulation.tsx` | Primary village simulation surface |
| `src/components/village/AgentHUD.tsx` | Right-side HUD and villager detail surface |
| `src/store/villageStore.ts` | Active Zustand store for village state |
| `src/hooks/useAgentTick.ts` | Client loop that requests canonical world ticks |
| `src/types/world.ts` | World snapshot, buildings, households, relationships, tax policy |
| `src/server/world/repository.ts` | Canonical world load/save/tick/catch-up logic |
| `src/server/world/schema.ts` | SQLite schema for persisted world state |
| `src/server/world/db.ts` | SQLite connection bootstrap |
| `src/app/api/world/route.ts` | Snapshot load/save and tick endpoint |
| `src/app/api/world/tax-policy/route.ts` | Tax policy read/update API |
| `src/app/api/world/treasury-action/route.ts` | Treasury spending actions |
| `src/app/api/village/role-assembly/route.ts` | LLM role assignment during village bootstrap |
| `src/lib/economy.ts` | Economy tick logic, wages, hunger, money, taxation |
| `src/lib/memoryStream.ts` | Memory creation helpers used by villagers |
| `src/lib/movement.ts` | Movement/task assignment logic across village locations |
| `src/lib/agents.ts` | Base villager definitions and identity helpers |

## Working assumptions

- If `CLAUDE.md`, old README text, and current code disagree, trust the current code.
- Existing "office" names may survive in legacy files, but new work should follow the village/world model unless there is a deliberate migration task.
- Preserve canonical server persistence; avoid client-only simulation shortcuts.
