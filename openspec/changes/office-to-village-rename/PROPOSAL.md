# Proposal: Transform SDD Office → Village Life

## Context
Current project has village agent logic implemented but still uses "office" naming in components and documentation.

## Proposed Change
Complete the transformation by renaming all "office" references to "village" to match the actual implementation.

### Changes Needed
1. Rename `components/office/` → `components/village/`
2. Rename component files: `OfficeMap` → `VillageMap`, `OfficeSimulation` → `VillageSimulation`
3. Rename store: `officeStore` → `villageStore`
4. Update all imports and references
5. Update README from "SDD Office" → "Village Life"
6. Update package.json name

## Benefits
- Code matches documentation
- Clear village theme throughout
- No confusing "office" references

## Implementation
Follow SDD process with SPEC, DESIGN, TASKS phases
