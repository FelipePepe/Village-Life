# Proposal: Office to Village Rename Cleanup

## Status

**Historical change, effectively completed.**

This proposal existed to finish the rename from the old office framing to the current village simulation. The active runtime/UI path now uses village terminology and village architecture.

## Outcome

- Active simulation components use `VillageSimulation`
- The Phaser scene now runs as `VillageScene`
- User-facing loading/error text now refers to the village
- Legacy `src/components/office/` files have been removed
- README / CLAUDE / OpenSpec task docs now reflect the village product

## Remaining Technical Identifiers

Some historical identifiers intentionally remain for compatibility or repository identity:

- repository name: `sdd-office`
- cookie name: `sdd-office-session`
- Copilot integration metadata in `src/lib/copilotClient.ts`
- default `world_name` value in SQLite schema

These are not active office-domain UX references anymore; they are technical identifiers and can be renamed later only if migration cost is justified.
