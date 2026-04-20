# Design: Editable Tax Policy Management

## Scope

This change manages only:

- `laborTaxPerHour`
- `regime`

It does not yet add:

- treasury spending
- market taxes
- tavern-specific taxes
- political legitimacy/discontent mechanics

## API

### `GET /api/world/tax-policy`

Returns:

```json
{
  "regime": "democracy",
  "laborTaxPerHour": 1,
  "treasuryBalance": 42
}
```

### `POST /api/world/tax-policy`

Accepts partial updates:

```json
{
  "laborTaxPerHour": 2,
  "regime": "monarchy"
}
```

Rules:

- `laborTaxPerHour` must be integer `0..8`
- `regime` must be one of `democracy | monarchy | autocracy`

## Persistence

Repository adds:

- `getTaxPolicy()`
- `updateTaxPolicy(patch)`

`updateTaxPolicy()` must:

1. load current policy
2. merge validated patch
3. persist to `tax_policy`
4. append `tax_policy_updated` event to `world_events`

## UI

Mayor detail view gets a control panel:

- tax decrement button
- tax increment button
- regime buttons

Behavior:

- optimistic local update only after server success
- disabled while request in flight
- errors shown inline

## State

Zustand already stores:

- `laborTaxPerHour`
- `treasuryBalance`
- `regime`

This change only needs a clean update path from API back into store.
