# City: a full, generated city

The city should contain every kind of place a life needs: homes and shops to rent, places to work, study, eat, heal, shop, and civic and political institutions. Data: `building_types.json` (what can exist), `districts.json` (how many of each per district), `name_pools.json` (names). The hand-made `locations.json` entries stay as **landmarks** and are always present.

## Generation (on new save, seeded like the current map)
1. For each district, roll a count in `[min, max]` for each building type in its `mix` (seeded RNG).
2. Place buildings around the district hub. Use the existing clustered placement and connect them to the street graph with the existing road builder.
3. Name each building from `name_pools.patterns[type]`, filling `{surname}`, `{street}` and `{adj}`. No duplicate names within a city.
4. Give each building:
   - `open` hours from its type.
   - Its `services`.
   - A **firm** from the type's `firm` block (staff, vacancies, prices): see `specs/economy.md`. Buildings are the employers; vacancies come from their staffing, not a fixed roll.
   - For `lease_residential`: vacant homes, picked from `homes.json` items whose `tier` is in `units.homeTiers`. Rent = home rent × district `rentMult` × (0.9–1.1 seeded). The count comes from `units.vacancies`.
   - For `lease_commercial`: vacant premises from `premises.json` whose `kind` is in `units.premisesKinds`. Rent and foot traffic are multiplied by the district values.
5. Landmarks from `locations.json` are added on top. A landmark with a `companyType` counts as one of that type, so `market` is a supermarket-like grocer.
6. Save the generated city in the save file. Don't regenerate it on load.

Target size: about 60–90 buildings. Performance: route distances are only computed on demand (current Dijkstra), so no change is needed.

## Who rents what
- Homes are listed by the **letting agent in the same district** (or the nearest one). They're also visible when tapping the building itself: "3 vacant units · from €420/month · Ask at <agent>".
- Premises are listed by the **commercial agent**, and also visible on the building.
- Buying property (`buy` role) is shown but disabled with "Mortgages coming later" until banks exist.

## City UI (with `specs/ui.md`)
- City tab: the map, plus a list under it with filter chips by **category** (Residential, Commercial property, Retail, Finance, Food & drink, Nightlife, Leisure, Education, Health, Manufacturing, Civic & political, Transport). Sort by travel time. Search by name.
- Map: dots coloured by category. Labels only for the selected building, home, work and current location (see T-000).
- Tapping a building opens a sheet with: name, type, district, open/closed, travel time, then sections per role: **Services** (actions), **Jobs here** (apply), **Homes to rent**, **Units to lease**, **Supplies** (businesses).
- `later: true` buildings appear on the map and in the list, greyed, with "Coming later" and no actions.

## Job centre
`job_centre` lists every vacancy in the city in one place, sorted by wage, with travel time from home. This replaces needing to visit each employer to see jobs. Applying stays remote.

## Later systems (placeholders only, don't build yet)
These building types exist now so the city feels complete. Their systems come later, and each will get its own spec.
- **Political:**
  - `party_office`: join a party, volunteer, campaign, run for council.
  - `city_hall`: council meetings and permits.
  - `union_hall`: organising, strikes that affect wages.
  - Effects could feed laws that change the economy: tax rates, minimum wage, rent caps, business permits.
- **Illegal:**
  - `back_alley`, `casino`, `pawn_shop` edges: fencing stolen goods, gambling, unlicensed trade, tax evasion for businesses.
  - District `crime` (0–1) drives risk, police (`police_station`) and courts (`courthouse`): fines, criminal record (blocks some jobs), jail time (lost days).
- **Transport:** `bus_station`, `train_station`, `garage`, `car_dealer` for Phase 5 travel modes.
- **Utilities and tax:** `power_plant`, `tax_office`.
