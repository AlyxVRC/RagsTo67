# OpenLate

A mobile-first life and business simulation prototype. Built as a lightweight web app first, with a possible Android port later.

## Run locally

Requirements: Node.js 20+

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build and QA

```bash
npm run build
npm run qa
npm run preview
```

## Current prototype

- Character needs, traits, skills and activity priorities.
- Manual and automatic activity simulation with time progression.
- Employment, education, qualifications and career progression.
- Wallet, bank transfers and activity income.
- City destinations, travel, groceries, local services and neighbourhood selection.
- Interactive top-down city map with selectable location nodes, road links and a persistent action popup.
- Coordinate-based destination positions and travel distance estimates.
- Home/office property, floor-space-limited furniture and furnishing buffs.
- Browser localStorage saves and migration for existing saves.

## Development phases

### Phase 1 — Core life simulation
- [x] Needs, traits, skills and activity loop.
- [x] Action priorities and automatic simulation.
- [x] Employment, education and qualifications.
- [x] Finance and activity history.

### Phase 2 — City, travel and property
- [x] City destinations and neighbourhoods.
- [x] Travel time, fares and location services.
- [x] Top-down minimalist node map with white road lines on black.
- [x] Location popup with travel and local actions that remains open after actions.
- [x] Seeded abstract city generation on new saves, with clustered building placement and varied road links.
- [x] Coordinate-based locations and route-distance-scaled travel.
- [x] Everyday city outings: meals, café breaks, cinema, parks, gym, nightlife and arcade visits; home sleep action.
- [x] Property ownership, floor area and furnishing.
- [x] Store location coordinates and road links in a reusable city layout model; estimate travel over the shortest connected road route.
- [ ] Room-by-room interiors, property variety, rent and recurring bills.

### Phase 3 — Business ownership and operations
- [ ] Business registration, ownership and startup funding.
- [ ] Premises and equipment matched to business type.
- [ ] Production, inventory, suppliers, sales and operating costs.
- [ ] Employees, wages, productivity and expansion.

### Phase 4 — Shared market simulation
- [ ] AI-operated competing businesses using the same market rules.
- [ ] Supply, demand, pricing and production chains.
- [ ] Lightweight periodic market updates and business performance.

### Phase 5 — Transport, lifestyle and world depth
- [ ] Vehicles, ownership costs, fuel and maintenance.
- [ ] More recreation, shopping, social and lifestyle systems.
- [ ] More neighbourhoods, amenities and city activities.

### Phase 6 — Mobile release preparation
- [ ] Performance, accessibility and save reliability review.
- [ ] Android packaging and device testing.
- [ ] Release build and store-readiness checklist.

## Design constraints

- Phone-first responsive UI with touch-friendly controls.
- Keep dependencies, animations and test overhead low.
- Preserve a path to a future Android port.
- Mark planned systems clearly; do not present placeholders as implemented features.
- Keep simulation systems separable from UI as the project grows.
