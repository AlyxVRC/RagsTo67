# Design changelog

## 2026-12-14 — Urgent phone fix + full city
- **T-000 (urgent):** the live phone build is unusable (owner screenshot `design/ui/screens/bug-2026-12-14-city-phone.jpg`): clock float bug, oversized UI, sheets hard to close, map labels overlap.
- Added `specs/city.md`, `building_types.json` (~60 building types incl. manufacturing, education, health, civic & political; illegal/political/transport as `later` placeholders), `districts.json` (district mixes, rent/traffic/crime), `name_pools.json`.
- Ticket T-009 (generated city).

## 2026-12-14 — Business (Phase 3)
- Added `specs/business.md`.
- New data: `businesses.json` (coffee kiosk, street food, print shop, repair bench), `premises.json` (6 commercial listings), `business_events.json` (8 events).
- `furniture.json`: 10 business equipment items (rooms `shopfloor`, `backroom`).
- `locations.json`: `commercial_agent`, two wholesalers, two static rivals, `civic.services.registerBusiness`.
- `activities.json`: 7 business tasks (category `Business`, location `premises`).
- Validator checks businesses and premises.
- Tickets T-006 (solo shop), T-007 (staff), T-008 (events).

## 2026-12-14 — UI direction
- Added `specs/ui.md`, reference screens (`design/ui/screens/`), reference CSS and icon module from the Open Late prototype.
- New ticket T-005 (UI refit), to be done right after T-001.

## 2026-12-14 — initial drop
- Created `design/` with 12 data files mirroring current `src` (status `live`) plus planned content: skills (habits, business, teaching-per-subject), traits, qualifications, courses, jobs with promotion ladders, competing locations (grocers, furniture stores, banks, letting agents, clinic), furniture with machine-readable effects, homes (shared room → penthouse), status effects, banks.
- **Changed meaning:** `jobs[].employer` is a location id (was employer display name).
- Tasks T-001…T-004 opened.
