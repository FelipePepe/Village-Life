# Design: Village Life Technical Implementation

## Architecture Overview

Transformation requires changes across **5 layers**:
1. **Data Layer** — agent definitions, map data
2. **State Layer** — Zustand store
3. **Game Layer** — Phaser scenes, sprites
4. **UI Layer** — React components
5. **API Layer** — LLM prompts, routes

---

## 1. Data Layer Changes

### 1.1 Agent Definitions (`src/lib/agents.ts`)

**Current Structure:**
```typescript
const SDD_AGENTS = [
  { id: 'sdd-explore', emoji: '🔍', ... },
  { id: 'sdd-spec', emoji: '📋', ... },
  // ... 7 total
];
```

**New Structure:**
```typescript
export const VILLAGE_AGENTS: VillageAgent[] = [
  {
    id: 'mayor',
    name: 'Isabella',
    role: 'mayor',
    emoji: '👨‍💼',
    personality: 'Authoritative, diplomatic, strategic thinker',
    startPosition: { x: 256, y: 256 }, // plaza center
    dailyRoutine: [
      { time: '06:00', activity: 'wake_up', location: 'home' },
      { time: '08:00', activity: 'review_village', location: 'plaza' },
      { time: '12:00', activity: 'meet_villagers', location: 'plaza' },
      { time: '18:00', activity: 'socialize', location: 'tavern' },
      { time: '22:00', activity: 'sleep', location: 'home' },
    ],
  },
  // ... 9 more agents
];
```

### 1.2 Map Locations (`src/lib/locations.ts` — NEW FILE)

```typescript
export const VILLAGE_LOCATIONS: VillageLocation[] = [
  {
    id: 'plaza',
    name: 'Town Plaza',
    type: 'social',
    bounds: { x: 240, y: 240, width: 64, height: 64 },
    description: 'The heart of the village where villagers gather',
  },
  {
    id: 'tavern',
    name: 'The Rusty Mug Tavern',
    type: 'social',
    bounds: { x: 128, y: 320, width: 64, height: 48 },
    description: 'A cozy tavern where villagers share stories over drinks',
  },
  // ... all locations
];
```

### 1.3 Type Definitions (`src/types/agent.ts`)

**Add/Replace:**
```typescript
export type VillageRole =
  | 'mayor'
  | 'merchant'
  | 'blacksmith'
  | 'farmer'
  | 'baker'
  | 'innkeeper'
  | 'guard'
  | 'priest'
  | 'healer'
  | 'hunter';

export type LocationType = 'residence' | 'workplace' | 'social' | 'nature';

export interface VillageAgent {
  id: string;
  name: string;
  role: VillageRole;
  emoji: string;
  personality: string;
  startPosition: Position;
  dailyRoutine: RoutineEntry[];
}

export interface RoutineEntry {
  time: string; // HH:MM format
  activity: string;
  location: string; // location ID
}

export interface VillageLocation {
  id: string;
  name: string;
  type: LocationType;
  bounds: Rectangle;
  description: string;
}
```

---

## 2. State Layer Changes

### 2.1 Rename Store (`src/store/officeStore.ts` → `villageStore.ts`)

**Changes:**
```typescript
// Before
interface OfficeState {
  agents: Agent[];
  // ...
}

export const useOfficeStore = create<OfficeState>(...);

// After
interface VillageState {
  agents: VillageAgent[];
  locations: VillageLocation[];
  currentTime: string; // HH:MM
  // ...
}

export const useVillageStore = create<VillageState>(...);
```

**New Methods:**
```typescript
interface VillageState {
  // ... existing
  getCurrentTimeOfDay: () => 'dawn' | 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';
  getAgentsAt: (locationId: string) => VillageAgent[];
  getNearbyAgents: (agentId: string, radius: number) => VillageAgent[];
  advanceTime: () => void; // simulation time progression
}
```

---

## 3. Game Layer Changes

### 3.1 Scene Rename (`src/game/scenes/OfficeScene.ts` → `VillageScene.ts`)

**Key Changes:**
```typescript
export class VillageScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VillageScene' }); // was 'OfficeScene'
  }

  create() {
    // Load village tilemap instead of office
    const map = this.make.tilemap({ key: 'villageMap' });
    // ... rest
  }
}
```

### 3.2 Tilemap Configuration (`src/game/utils/tilemap.ts`)

**Update Loading:**
```typescript
// Before: office_map.json
// After: village_map.json

export const loadVillageTilemap = (scene: Phaser.Scene) => {
  scene.load.tilemapTiledJSON('villageMap', '/tileset/village_map.json');
  scene.load.image('villageTiles', '/tileset/village_tiles.png');
};
```

### 3.3 Sprite Factory (`src/game/spriteFactory.ts`)

**Update Sprite Keys:**
```typescript
const AGENT_SPRITE_MAP: Record<VillageRole, string> = {
  mayor: 'agent-mayor',
  merchant: 'agent-merchant',
  blacksmith: 'agent-blacksmith',
  farmer: 'agent-farmer',
  baker: 'agent-baker',
  innkeeper: 'agent-innkeeper',
  guard: 'agent-guard',
  priest: 'agent-priest',
  healer: 'agent-healer',
  hunter: 'agent-hunter',
};

export const loadAgentSprites = (scene: Phaser.Scene) => {
  Object.entries(AGENT_SPRITE_MAP).forEach(([role, key]) => {
    scene.load.image(key, `/sprites/${key}.png`);
  });
};
```

---

## 4. UI Layer Changes

### 4.1 Component Renames

| Old File | New File |
|---|---|
| `components/office/OfficeMap.tsx` | `components/village/VillageMap.tsx` |
| `components/office/OfficeSimulation.tsx` | `components/village/VillageSimulation.tsx` |
| `components/office/AgentSprite.tsx` | `components/village/AgentSprite.tsx` |
| `components/office/AgentHUD.tsx` | `components/village/AgentHUD.tsx` |
| `components/office/AgentDetail.tsx` | `components/village/AgentDetail.tsx` |

### 4.2 Import Updates

**All files importing from `office/` folder:**
```typescript
// Before
import { OfficeMap } from '@/components/office/OfficeMap';
import { useOfficeStore } from '@/store/officeStore';

// After
import { VillageMap } from '@/components/village/VillageMap';
import { useVillageStore } from '@/store/villageStore';
```

### 4.3 Component Logic Changes

**VillageSimulation.tsx:**
```typescript
// Add time display
const { currentTime, advanceTime } = useVillageStore();

// Show current time-of-day
<div className="time-display">
  🕐 {currentTime}
</div>

// Optional: time control
<button onClick={advanceTime}>Advance Time</button>
```

---

## 5. API Layer Changes

### 5.1 Prompt Updates (`src/lib/prompts.ts`)

**Planning Prompt:**
```typescript
export const generatePlanningPrompt = (agent: VillageAgent, context: Context) => `
You are ${agent.name}, the ${agent.role} of the village.

Personality: ${agent.personality}

Current situation:
- Time: ${context.currentTime}
- Location: ${context.currentLocation}
- Nearby villagers: ${context.nearbyAgents.map(a => a.name).join(', ')}

Your daily routine suggests:
${getCurrentRoutineActivity(agent, context.currentTime)}

Recent memories:
${context.recentMemories.slice(0, 5).map(m => `- ${m.description}`).join('\n')}

Based on this context, what do you want to do next? Respond with a short action description (e.g., "Walk to the tavern to have lunch" or "Continue working at the forge").
`;
```

**Conversation Prompt:**
```typescript
export const generateConversationPrompt = (
  agent: VillageAgent,
  other: VillageAgent,
  context: Context
) => `
You are ${agent.name} (${agent.role}), speaking with ${other.name} (${other.role}) at ${context.location}.

Your personality: ${agent.personality}
Their personality: ${other.personality}

Recent context:
${context.recentMemories.slice(0, 3).map(m => `- ${m.description}`).join('\n')}

Generate a natural, in-character message to ${other.name}. Keep it conversational and relevant to your roles and the village context. One or two sentences maximum.
`;
```

**Reflection Prompt:**
```typescript
export const generateReflectionPrompt = (agent: VillageAgent, memories: Memory[]) => `
You are ${agent.name}, the ${agent.role}.

Review your recent experiences:
${memories.map((m, i) => `${i + 1}. ${m.description}`).join('\n')}

What insights or high-level observations can you draw from these experiences? Generate 2-3 reflective thoughts that capture patterns, feelings, or lessons learned.
`;
```

### 5.2 API Routes (No changes needed)
Routes in `src/app/api/agent/` remain functionally the same, just use updated types and prompts.

---

## 6. Configuration Changes

### 6.1 Project Metadata

**package.json:**
```json
{
  "name": "village-life",
  "version": "0.1.0",
  "description": "A generative agent village simulation inspired by Park et al. (2023)",
  ...
}
```

**README.md:**
- Update title: `# Village Life 🏘️`
- Update description
- Replace "office" references with "village"

### 6.2 Game Config (`src/game/config.ts`)

```typescript
export const gameConfig: Phaser.Types.Core.GameConfig = {
  // ... existing config
  scene: [VillageScene], // was OfficeScene
};
```

---

## 7. Asset Pipeline Changes

### 7.1 Sprite Generation Script

**Update `scripts/generate_sprites.py`:**
```python
AGENTS = [
    ('mayor', '👨‍💼'),
    ('merchant', '🏪'),
    ('blacksmith', '⚒️'),
    ('farmer', '🌾'),
    ('baker', '🍞'),
    ('innkeeper', '🍺'),
    ('guard', '🛡️'),
    ('priest', '⛪'),
    ('healer', '💊'),
    ('hunter', '🏹'),
]

for agent_id, emoji in AGENTS:
    generate_sprite(emoji, f'public/sprites/agent-{agent_id}.png')
```

### 7.2 Tilemap Creation

**Tool:** Tiled Map Editor (https://www.mapeditor.org/)
**Output:** `public/tileset/village_map.json` + `village_tiles.png`

**Layers:**
1. Ground (grass, paths)
2. Buildings (walls, roofs)
3. Objects (trees, crops, furniture)
4. Collision (walkable areas)

**Dimensions:** 32x32 tiles × 16px = 512x512px

---

## 8. Migration Strategy

### Phase 1: Data & Types
1. Create new type definitions
2. Create VILLAGE_AGENTS array
3. Create VILLAGE_LOCATIONS array
4. Update agent.ts types

### Phase 2: State
1. Rename officeStore → villageStore
2. Update state interface
3. Add new methods (time, location queries)

### Phase 3: Game
1. Rename OfficeScene → VillageScene
2. Update tilemap loading
3. Update sprite keys

### Phase 4: UI
1. Rename office/ → village/ folder
2. Update all component names
3. Fix all imports

### Phase 5: API
1. Update prompts
2. Test LLM integration

### Phase 6: Assets
1. Generate 10 agent sprites
2. Create village tilemap
3. Replace old office assets

### Phase 7: Cleanup
1. Remove all "office" references
2. Update documentation
3. Clean unused files

---

## 9. Testing Strategy

### Unit Tests
- ✅ Agent data structure validity
- ✅ Location bounds calculations
- ✅ Time-of-day calculations
- ✅ Store methods

### Integration Tests
- ✅ Pathfinding between locations
- ✅ Agent proximity detection
- ✅ Memory retrieval
- ✅ Planning generation

### E2E Tests
- ✅ Load village map
- ✅ Spawn all 10 agents
- ✅ Agents navigate to locations
- ✅ Agents interact when nearby
- ✅ Time progresses correctly

### Manual Testing
- ✅ Visual: map looks correct
- ✅ Visual: sprites display properly
- ✅ Behavioral: agents follow routines
- ✅ Behavioral: conversations make sense
- ✅ Performance: 60 FPS maintained

---

## 10. Rollback Plan

If critical issues arise:

1. **Keep feature branch** — don't merge to develop
2. **Document blockers** in GitHub issue
3. **Revert to develop** for production
4. **Fix in isolation** on feature branch
5. **Re-test** before attempting merge again

Git makes this safe:
```bash
# Rollback command
git checkout develop
git branch -D feature/village-life  # delete if needed
```

---

## Success Criteria

✅ All TypeScript compiles without errors
✅ All imports resolve correctly
✅ Game loads and renders village map
✅ 10 agents spawn at correct locations
✅ Agents navigate using pathfinding
✅ Conversations trigger appropriately
✅ Memory/planning/reflection systems functional
✅ No "office" or "SDD" references remain
✅ README and docs updated
✅ Clean git history with conventional commits
