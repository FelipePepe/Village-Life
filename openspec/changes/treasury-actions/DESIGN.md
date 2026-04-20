# Design: Treasury Actions

## Scope

This slice adds one treasury action:

- `communal_meal`
- `guard_patrol_fund`

No new tax rules are introduced here.

## Action Semantics

### `communal_meal`

Cost:

- `25` coins from treasury

Effects:

- reduce hunger by `20` for every villager
- append an observation memory to each villager
- append `treasury_action` world event

Failure cases:

- treasury balance below cost
- unknown action id

### `guard_patrol_fund`

Cost:

- `18` coins from treasury

Effects:

- increase guard money by `12`
- append a high-importance memory to the guard
- append a governance memory to the mayor
- append `treasury_action` world event

## API

### `POST /api/world/treasury-action`

Request:

```json
{
  "action": "communal_meal"
}
```

Response:

```json
{
  "ok": true,
  "snapshot": { ...world snapshot... }
}
```

## Repository

Add repository helper:

- `applyTreasuryAction(action)`

Responsibilities:

1. load current world snapshot
2. validate treasury balance
3. mutate world state transactionally
4. persist new world snapshot
5. append event
6. return updated snapshot

## UI

Mayor treasury panel gets:

- button `Banquete comunal`

Behavior:

- disabled if treasury < 25
- disabled while request is in flight
- hydrates store with returned snapshot on success

## Future Extensions

The same pattern can later support:

- `guard_patrol_fund`
- `church_renovation`
- `market_festival`
- `well_repair`
