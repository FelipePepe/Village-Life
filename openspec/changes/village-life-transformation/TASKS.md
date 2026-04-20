# Tasks: Village Life Transformation

## Status

**Implemented.**

This checklist originally described the office-to-village migration as pending work. The transformation is now complete enough that the old task-by-task plan is misleading, so this file now records the result instead of pretending the repo is still mid-rename.

## Completed Outcomes

### Product and UX
- [x] Main app surface uses village simulation terminology
- [x] Village simulation is the active authenticated experience
- [x] User-facing loading/error states describe a village, not an office

### Runtime architecture
- [x] Active Phaser scene is `VillageScene`
- [x] Active store is `villageStore`
- [x] Village tilemap, room zones, sprites, and movement routines are in place

### Simulation systems
- [x] Village roles and daily activity logic replaced office-era behavior
- [x] Server-owned world snapshots replaced purely in-memory client boot flow
- [x] Persistent world state, taxes, treasury, households, relationships, descendants, and aging were added

### Documentation
- [x] README and CLAUDE guidance now describe the village simulation
- [x] Obsolete proposal/design docs were collapsed into historical summaries
- [x] Legacy `components/office/` files were removed

## Remaining Follow-up

The transformation itself is no longer the bottleneck. Remaining work belongs to normal product evolution:

- deeper descendant profession systems
- world module refactoring
- balancing economy / politics / household growth
- periodic pruning of stale historical docs

## Planned Next Slice: Agent-Driven Expansion and Persistent Social Memory

This follow-up plan captures the next major product step after the office-to-village transformation. The goal is to let the village grow because agents decide it should grow, while also making social and family memory reliable enough that villagers can speak coherently about their own lives.

### Expansion driven by agents, not freeform map edits

- [ ] Add expansion state to the canonical world snapshot so border growth is modeled explicitly instead of inferred from a fixed tilemap
- [ ] Let government roles detect housing pressure and propose opening new edge districts or border bands
- [ ] Keep the server simulator as the authority that approves and applies each expansion stage
- [ ] Rebuild generated tiles, zones, plots, and navigation from expansion state rather than from a static map definition

### Social memory that cannot contradict world facts

- [ ] Inject factual social context into prompts: partner, parents, children, household, home, strongest relationship edges, and recent family events
- [ ] Persist episodic village memories for major events such as unions, moves, births, deaths, role changes, and expansion decisions
- [ ] Reuse the same factual memory block across player chat, planning, reflection, and agent-to-agent dialogue
- [ ] Ensure agents can answer basic questions about their own family and household without depending on semantic retrieval luck

### Agent improvement with decision impact

- [ ] Introduce persistent growth signals (experience, traits, competence, or equivalent) instead of relying on vague emergent learning
- [ ] Update those signals from work, governance, family life, and notable events
- [ ] Feed growth state back into planning, conversation, and expansion proposals so older villagers can make better decisions over time

### Delivery order

- [ ] First: make map state and navigation fully snapshot-driven
- [ ] Second: make factual social memory deterministic in prompts
- [ ] Third: add agent-triggered expansion proposals and execution
- [ ] Fourth: layer richer progression and balancing on top of the stable systems
