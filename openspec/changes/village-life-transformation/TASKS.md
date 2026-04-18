# Tasks: Village Life Implementation

## Phase 1: Data & Types ✅

### Task 1.1: Update Type Definitions
**File:** `src/types/agent.ts`
**Changes:**
- [ ] Add `VillageRole` type
- [ ] Add `LocationType` type
- [ ] Add `VillageAgent` interface
- [ ] Add `RoutineEntry` interface
- [ ] Add `VillageLocation` interface
- [ ] Add `Position` and `Rectangle` types if missing

**Commit:** `feat(types): add village agent and location types`

---

### Task 1.2: Create Village Agents Data
**File:** `src/lib/agents.ts`
**Changes:**
- [ ] Remove/replace `SDD_AGENTS` array
- [ ] Create `VILLAGE_AGENTS` array with all 10 agents:
  - Mayor
  - Merchant
  - Blacksmith
  - Farmer
  - Baker
  - Innkeeper
  - Guard
  - Priest
  - Healer
  - Hunter
- [ ] Include full personality, start position, and daily routine for each

**Commit:** `feat(agents): define 10 village agent characters`

---

### Task 1.3: Create Village Locations Data
**File:** `src/lib/locations.ts` (NEW)
**Changes:**
- [ ] Create file
- [ ] Export `VILLAGE_LOCATIONS` array
- [ ] Define all locations:
  - Plaza
  - Church
  - Tavern
  - Shop
  - Forge
  - Bakery
  - Healer's Hut
  - Guard Post
  - Houses (5-6)
  - Fields
  - Forest

**Commit:** `feat(locations): define village map locations`

---

## Phase 2: State Management ✅

### Task 2.1: Rename Store File
**Action:** `mv src/store/officeStore.ts src/store/villageStore.ts`

**Commit:** `refactor(store): rename officeStore to villageStore`

---

### Task 2.2: Update Store Interface
**File:** `src/store/villageStore.ts`
**Changes:**
- [ ] Rename `OfficeState` → `VillageState`
- [ ] Rename `useOfficeStore` → `useVillageStore`
- [ ] Add `locations: VillageLocation[]` to state
- [ ] Add `currentTime: string` to state
- [ ] Update agent type to `VillageAgent[]`

**Commit:** `refactor(store): update village state interface`

---

### Task 2.3: Add Store Methods
**File:** `src/store/villageStore.ts`
**Changes:**
- [ ] Add `getCurrentTimeOfDay()` method
- [ ] Add `getAgentsAt(locationId)` method
- [ ] Add `getNearbyAgents(agentId, radius)` method
- [ ] Add `advanceTime()` method
- [ ] Initialize with `VILLAGE_AGENTS` and `VILLAGE_LOCATIONS`

**Commit:** `feat(store): add village-specific store methods`

---

## Phase 3: Game Layer ✅

### Task 3.1: Rename Scene File
**Action:** `mv src/game/scenes/OfficeScene.ts src/game/scenes/VillageScene.ts`

**Commit:** `refactor(game): rename OfficeScene to VillageScene`

---

### Task 3.2: Update Scene Class
**File:** `src/game/scenes/VillageScene.ts`
**Changes:**
- [ ] Rename class `OfficeScene` → `VillageScene`
- [ ] Update scene key to `'VillageScene'`
- [ ] Update tilemap key to `'villageMap'`
- [ ] Update comments/docs

**Commit:** `refactor(game): update VillageScene class and keys`

---

### Task 3.3: Update Game Config
**File:** `src/game/config.ts`
**Changes:**
- [ ] Import `VillageScene` instead of `OfficeScene`
- [ ] Update scene array

**Commit:** `refactor(game): use VillageScene in game config`

---

### Task 3.4: Update Sprite Factory
**File:** `src/game/spriteFactory.ts`
**Changes:**
- [ ] Replace `SDD_SPRITE_MAP` with `VILLAGE_SPRITE_MAP`
- [ ] Update sprite keys for 10 village roles
- [ ] Update `loadAgentSprites()` function

**Commit:** `refactor(game): update sprite factory for village agents`

---

### Task 3.5: Update Tilemap Utils
**File:** `src/game/utils/tilemap.ts`
**Changes:**
- [ ] Update tilemap loading to use `village_map.json`
- [ ] Update tile images if needed
- [ ] Rename functions if they reference "office"

**Commit:** `refactor(game): update tilemap loading for village`

---

## Phase 4: UI Components ✅

### Task 4.1: Rename Component Folder
**Action:** `mv src/components/office src/components/village`

**Commit:** `refactor(ui): rename office component folder to village`

---

### Task 4.2: Rename Component Files
**Actions:**
```bash
mv src/components/village/OfficeMap.tsx src/components/village/VillageMap.tsx
mv src/components/village/OfficeSimulation.tsx src/components/village/VillageSimulation.tsx
mv src/components/village/AgentDetail.tsx src/components/village/AgentDetail.tsx  # no rename
mv src/components/village/AgentHUD.tsx src/components/village/AgentHUD.tsx  # no rename
mv src/components/village/AgentSprite.tsx src/components/village/AgentSprite.tsx  # no rename
```

**Commit:** `refactor(ui): rename component files to village naming`

---

### Task 4.3: Update Component Internals
**Files:** All components in `src/components/village/`
**Changes:**
- [ ] Rename component names (`OfficeMap` → `VillageMap`, etc.)
- [ ] Update imports (`useOfficeStore` → `useVillageStore`)
- [ ] Update scene key references
- [ ] Remove "office" text/comments

**Commit:** `refactor(ui): update village component internals`

---

### Task 4.4: Update Page Component
**File:** `src/app/page.tsx`
**Changes:**
- [ ] Import from `@/components/village/` instead of `/office/`
- [ ] Use `<VillageSimulation />` instead of `<OfficeSimulation />`

**Commit:** `refactor(ui): use village components in main page`

---

## Phase 5: LLM Integration ✅

### Task 5.1: Update Planning Prompt
**File:** `src/lib/prompts.ts`
**Changes:**
- [ ] Update `generatePlanningPrompt()` to use village context
- [ ] Reference village locations, roles, time-of-day
- [ ] Remove SDD-specific language

**Commit:** `feat(prompts): update planning prompt for village context`

---

### Task 5.2: Update Conversation Prompt
**File:** `src/lib/prompts.ts`
**Changes:**
- [ ] Update `generateConversationPrompt()` for village roles
- [ ] Adjust tone/style to village setting

**Commit:** `feat(prompts): update conversation prompt for village`

---

### Task 5.3: Update Reflection Prompt
**File:** `src/lib/prompts.ts`
**Changes:**
- [ ] Update `generateReflectionPrompt()` if needed
- [ ] Ensure village context

**Commit:** `feat(prompts): update reflection prompt for village`

---

## Phase 6: Assets ✅

### Task 6.1: Generate Agent Sprites
**Action:** Run sprite generation script
**Files Created:**
- `public/sprites/agent-mayor.png`
- `public/sprites/agent-merchant.png`
- `public/sprites/agent-blacksmith.png`
- `public/sprites/agent-farmer.png`
- `public/sprites/agent-baker.png`
- `public/sprites/agent-innkeeper.png`
- `public/sprites/agent-guard.png`
- `public/sprites/agent-priest.png`
- `public/sprites/agent-healer.png`
- `public/sprites/agent-hunter.png`

**Command:**
```bash
python scripts/generate_sprites.py
```

**Commit:** `feat(assets): generate village agent sprites`

---

### Task 6.2: Create Village Tilemap
**Tool:** Tiled Map Editor or manual JSON
**File:** `public/tileset/village_map.json`
**Changes:**
- [ ] Design 32x32 tile village layout
- [ ] Include all specified locations
- [ ] Set collision layers
- [ ] Export as JSON

**Commit:** `feat(assets): create village tilemap`

---

### Task 6.3: Remove Old Office Assets
**Action:** Delete unused office-specific assets
**Files:**
- Old sprites (if any `agent-sdd-*.png`)
- Old tilemap (`office_map.json` if exists)

**Commit:** `chore(assets): remove old office assets`

---

## Phase 7: Documentation & Cleanup ✅

### Task 7.1: Update README
**File:** `README.md`
**Changes:**
- [ ] Change title to `# Village Life 🏘️`
- [ ] Update description
- [ ] Replace "office" references with "village"
- [ ] Update feature list (10 village agents)
- [ ] Keep paper reference (Park et al., 2023)

**Commit:** `docs(readme): update for village life project`

---

### Task 7.2: Update package.json
**File:** `package.json`
**Changes:**
- [ ] `"name": "village-life"`
- [ ] Update description

**Commit:** `chore(package): rename project to village-life`

---

### Task 7.3: Update AGENTS.md
**File:** `AGENTS.md`
**Changes:**
- [ ] Replace SDD agent descriptions with village agents
- [ ] Include personalities, routines

**Commit:** `docs(agents): document village agent roles`

---

### Task 7.4: Global Search & Replace
**Action:** Find and replace remaining "office" references
**Tools:** `grep -r "office" src/` or IDE search
**Changes:**
- [ ] Comments
- [ ] Variable names
- [ ] Console logs
- [ ] Test files

**Commit:** `refactor: remove remaining 'office' references`

---

## Phase 8: Testing & Validation ✅

### Task 8.1: Type Check
**Command:** `npm run type-check` (or `tsc --noEmit`)
**Expected:** ✅ No errors

---

### Task 8.2: Build Check
**Command:** `npm run build`
**Expected:** ✅ Successful build

---

### Task 8.3: Dev Server Test
**Command:** `npm run dev`
**Expected:**
- ✅ Server starts
- ✅ Page loads
- ✅ Village map renders
- ✅ 10 agents spawn
- ✅ No console errors

---

### Task 8.4: Manual Testing Checklist
- [ ] All agents visible on map
- [ ] Agents navigate between locations
- [ ] Clicking agent shows detail panel
- [ ] Memory stream updates
- [ ] Planning generates appropriate actions
- [ ] Conversations trigger when agents meet
- [ ] Reflection happens at appropriate times
- [ ] Time display shows current time (if implemented)

---

## Phase 9: Finalization ✅

### Task 9.1: Commit OpenSpec Documents
**Action:** Add and commit the spec documents
**Files:**
- `openspec/changes/village-life-transformation/PROPOSAL.md`
- `openspec/changes/village-life-transformation/SPEC.md`
- `openspec/changes/village-life-transformation/DESIGN.md`
- `openspec/changes/village-life-transformation/TASKS.md`

**Commit:** `docs(openspec): add village-life transformation specs`

---

### Task 9.2: Final Review
**Checklist:**
- [ ] All tasks above completed
- [ ] No TypeScript errors
- [ ] No lint errors
- [ ] Build succeeds
- [ ] Application runs correctly
- [ ] Git history clean with conventional commits
- [ ] No WIP or debug commits
- [ ] All tests pass

---

### Task 9.3: Prepare PR
**Action:** Create PR description
**Template:**
```markdown
## 🏘️ Transform SDD Office → Village Life

### Summary
Complete transformation from office simulation with SDD agents to village simulation with generic roles (mayor, merchant, blacksmith, etc.), inspired by the original Stanford/Google Research paper (Park et al., 2023).

### Changes
- ✅ 10 new village agent roles with personalities and routines
- ✅ Complete village map (plaza, tavern, shops, fields, forest)
- ✅ Renamed all "office" components to "village"
- ✅ Updated LLM prompts for village context
- ✅ New sprites and tilemap assets
- ✅ Preserved core architecture (memory, planning, reflection, social interaction)

### OpenSpec Artifacts
- [PROPOSAL](./openspec/changes/village-life-transformation/PROPOSAL.md)
- [SPEC](./openspec/changes/village-life-transformation/SPEC.md)
- [DESIGN](./openspec/changes/village-life-transformation/DESIGN.md)
- [TASKS](./openspec/changes/village-life-transformation/TASKS.md)

### Testing
- ✅ TypeScript compilation
- ✅ Build succeeds
- ✅ Manual testing: agents spawn, navigate, interact
- ✅ LLM integration functional

### Screenshots
[Add screenshots of village map, agents in action]

---

Closes #[issue-number]
```

**Commit:** `chore: prepare PR for village-life transformation`

---

## Task Execution Order (Optimized)

**Batch 1 — Data:**
1.1, 1.2, 1.3

**Batch 2 — State:**
2.1, 2.2, 2.3

**Batch 3 — Game:**
3.1, 3.2, 3.3, 3.4, 3.5

**Batch 4 — UI:**
4.1, 4.2, 4.3, 4.4

**Batch 5 — Prompts:**
5.1, 5.2, 5.3

**Batch 6 — Assets:**
6.1, 6.2, 6.3

**Batch 7 — Docs:**
7.1, 7.2, 7.3, 7.4

**Batch 8 — Testing:**
8.1, 8.2, 8.3, 8.4

**Batch 9 — Finalize:**
9.1, 9.2, 9.3

---

## Rollback Points

After each batch, commit changes. If something breaks:
```bash
git reset --hard HEAD~1  # rollback last commit
```

---

## Estimated Time

- **Batch 1-3:** 1-2 hours (code changes)
- **Batch 4-5:** 1 hour (UI + prompts)
- **Batch 6:** 1 hour (assets creation)
- **Batch 7-9:** 30 min (docs + testing)

**Total:** ~3-4 hours

---

## Notes

- Keep commits atomic and use conventional commit messages
- Test after each batch
- Update this document if you encounter blockers or changes
- Document any deviations in DESIGN.md updates section
