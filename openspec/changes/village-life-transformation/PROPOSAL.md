# Proposal: Transform SDD Office → Village Life

## Context

Current project simulates **SDD agents in an office environment** (explore, spec, design, apply, verify) working collaboratively.

User wants to transform this into a **generic village simulation** inspired by the original Stanford/Google Research paper (Park et al., 2023).

## Proposed Change

### 1. Rename Project
- **sdd-office** → **village-life**
- Update all references in package.json, README, documentation

### 2. Replace Agent Roles
**Current (SDD roles):**
- sdd-explore 🔍
- sdd-propose 💡
- sdd-spec 📋
- sdd-design 🎨
- sdd-tasks 📝
- sdd-apply ⚙️
- sdd-verify ✅

**New (Village roles):**
- Mayor 👨‍💼 — leads village, makes decisions
- Merchant 🏪 — trades goods, manages store
- Blacksmith ⚒️ — crafts tools and weapons
- Farmer 🌾 — tends crops, manages fields
- Baker 🍞 — bakes bread, runs bakery
- Innkeeper 🍺 — runs tavern/inn
- Guard 🛡️ — protects village, patrols
- Priest ⛪ — spiritual guidance, ceremonies
- Healer 💊 — medical care, healing
- Hunter 🏹 — hunts in forest, provides food

### 3. Redesign Map
**Current:** Office layout (desks, meeting rooms, cafeteria)

**New:** Complete village with:
- **Plaza central** — town square for gatherings
- **Houses** — residential areas for villagers
- **Shops** — merchant store, bakery
- **Workplaces** — blacksmith forge, healer's hut
- **Tavern/Inn** — social gathering space
- **Fields/Farms** — agricultural areas
- **Forest** — hunting grounds, resource gathering
- **Church** — spiritual center
- **Guard post** — security station
- **Streets/Paths** — connecting all locations

### 4. Preserve Core Architecture
Keep the Paper's architecture intact:
- ✅ Memory Stream (observations + reflections)
- ✅ Retrieval (recency + importance + relevance)
- ✅ Planning (decide what to do next)
- ✅ Reflection (synthesize insights)
- ✅ Social Interaction (conversations when nearby)

### 5. Adapt Behaviors
- Replace office tasks (coding, reviewing) with village activities (farming, crafting, trading)
- Adjust conversations to village context
- Update daily routines (work, socialize, rest)

## Benefits

1. **Closer to original paper** — Smallville-style village simulation
2. **More intuitive** — village roles are universally understood
3. **Richer interactions** — diverse occupations create interesting social dynamics
4. **Expandable** — easier to add new villagers and locations

## Risks

- Large refactoring across entire codebase
- Need new sprites and tilemap assets
- Behavioral prompts need complete rewrite
- Existing memory data incompatible

## Next Steps

1. **SPEC** — Define detailed agent personalities, map layout, interaction rules
2. **DESIGN** — Plan technical changes (file renames, component refactors, data migrations)
3. **TASKS** — Break down implementation into atomic commits
4. **APPLY** — Execute transformation systematically
5. **VERIFY** — Test simulation, ensure behaviors work correctly
