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
GITHUB_CLIENT_ID=     # GitHub OAuth App — device flow only, no client secret
SESSION_SECRET=        # iron-session key, ≥ 32 chars
```

For mobile development on local network, add to `next.config.ts`:
```ts
allowedDevOrigins: ["192.168.1.x"]
```
Next.js 16 blocks cross-origin requests from non-localhost origins by default.

## Architecture

**Stack**: Next.js 16 (App Router) · Phaser 4 (Canvas) · Zustand · iron-session · openai (→ GitHub Copilot API)

### Auth flow

GitHub Device Flow (RFC 8628) — no OAuth callback URL needed.

```
/api/auth/device/start  → returns userCode + deviceCode
/api/auth/device/poll   → polls GitHub, writes iron-session cookie on success
/api/auth/me            → reads session, returns { user } or { user: null }
/api/auth/signout       → destroys cookie
```

Session is read server-side in every agent route via `getSession()` from `src/lib/session.ts`. The `accessToken` from the session is passed to `createCopilotClient()` to call the GitHub Copilot API (OpenAI-compatible: `https://api.githubcopilot.com`).

Client-side auth state lives in `src/hooks/useAuth.ts` — polls `/api/auth/me` on mount, no context provider needed.

### Simulation loop

```
useAgentTick (6 s interval)
  ├── picks 3 random agents per tick
  ├── moves each to a new room (weighted Markov transitions in src/lib/movement.ts)
  ├── fires LLM calls: /api/agent/plan · /api/agent/reflect · /api/agent/importance · /api/agent/chat
  └── writes results to Zustand (officeStore)

officeStore (Zustand) ← single source of truth for all agent state
  └── PhaserGame reads store → syncs speech bubbles + status tint to Phaser scene
```

Social interactions trigger when ≥ 2 agents share a social room (`meeting`, `cafeteria`, `reception`) with 40% probability and a 3-tick cooldown per pair.

Reflections fire when an agent's cumulative memory importance ≥ 150.

### Phaser integration

`PhaserGame.tsx` mounts Phaser with `Scale.RESIZE` — the canvas fills its container, camera handles all panning. The game is loaded via `next/dynamic` with `ssr: false`.

**Critical**: `scene.events` is `undefined` until the scene boots. All `scene.events.on(...)` calls must be inside `game.events.once("ready", ...)`.

Agent sprites are 16×16 pixel art textures created procedurally in `src/game/spriteFactory.ts` using `scene.textures.createCanvas()`. Each role has a unique accessory drawn on top of a shared base character. Call `tex.refresh()` after drawing or the texture won't update.

Drag-to-pan uses `p.x - p.prevPosition.x` (not `p.velocity`) — works correctly for both mouse and touch.

### LLM layer

All agent API routes (`src/app/api/agent/`) follow the same pattern:
1. Read session via `getSession()` → get `accessToken`
2. Call `createCopilotClient(accessToken)` → OpenAI client pointing to Copilot API
3. Parse response with Zod schema from `src/lib/schemas.ts`

Zod v4 + zod-to-json-schema v3: use `as any` cast when passing schemas — there's a known type mismatch between the two libraries.

### Key files

| Path | Purpose |
|---|---|
| `src/lib/session.ts` | iron-session config + `getSession()` helper |
| `src/lib/copilotClient.ts` | OpenAI client → `api.githubcopilot.com` |
| `src/lib/agents.ts` | Static agent definitions (id, color, emoji, starting position) |
| `src/store/officeStore.ts` | Zustand store — all mutable agent state |
| `src/hooks/useAgentTick.ts` | Main simulation loop |
| `src/lib/memoryStream.ts` | Memory creation helpers (observation/reflection/plan) |
| `src/lib/retrieval.ts` | Memory scoring: recency + importance + TF-IDF |
| `src/game/scenes/OfficeScene.ts` | Phaser scene — tilemap, sprites, camera, pathfinding |
| `src/game/spriteFactory.ts` | Procedural pixel art sprite generator |
| `src/game/utils/tilemap.ts` | Office layout definition + room zones |
| `src/game/utils/pathfinding.ts` | A* pathfinding on the tile grid |
