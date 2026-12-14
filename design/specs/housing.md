# Housing: listings, rent, moving

Covers README Phase 2 item "Room-by-room interiors, property variety, rent and recurring bills".

## Listings
`data/homes.json`. A home = rooms (each with `floorSize`), monthly rent, optional `buyPrice`, deposit in months, quality, prestige, fixtures, `minCredit` (ignore until the bank exists; treat as 0), letting agent location.

## Renting
- Sign at the letting agent's location (character travels there). Pay deposit (`depositMonths × rentPerMonth`) + first month.
- Requirement until the bank exists: monthly income ≥ 2.5 × rent, OR cash+bank ≥ 6 × rent. Monthly income = Σ jobs (wage × level payMult × weeklyHours × 4.3).
- Rent is charged every 30 days from the bank balance (then wallet). If both are short: log a warning and record arrears (eviction comes later).

## Recurring bills
Utilities: `8% of rent` per month, charged with rent. Show both on the Finance page as upcoming bills with due day.

## Moving
- After signing, a "Move house" activity becomes available (priority 1 default): variant **Hire movers** (120 min, €180) or **DIY** (360 min, free, energy −30, mood −8).
- On move: refund old deposit, set home position to the new neighbourhood (existing `moveHomeToNeighbourhood`), replace the home `Property` with the listing's rooms.
- Furniture belongs to the property, not to rooms (owner decision 2026-12-14: you buy furniture and it fits against the property's total floor area — there is no Build mode and no per-room placement). On move: carry the old home's furniture to the new one, keeping items in order while they fit the new floor area; anything that overflows goes to **storage** (`game.storage: string[]`) and can be re-bought/placed later when there is room. Rooms in `homes.json` remain the home's described layout and its floor-area total; they don't gate furniture.

## Effects
- `quality` 0–3: comfort decays slower at home (`×(1 − 0.08×quality)`).
- `prestige` 0–10: +0.3 × prestige mood per day.
- Fixtures: `shared_bathroom` → shower restores 20% less hygiene; `shared_kitchen`/`kitchenette` allow cooking without a kitchen counter; `kitchen_premium` counts as a kitchen counter with +5 extra hunger.
- The starting home stays `apartment` (live). New saves keep it; existing saves map their current home to `apartment`.
