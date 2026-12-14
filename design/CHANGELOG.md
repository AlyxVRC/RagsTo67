# Design changelog

## 2026-12-14 — No Build; furniture is property-level; work & study lumped (owner decisions)
- **Build is not a thing.** Removed the entire Build subsystem from the game: `pageTitles.build`, the `tab==="build"` redirect, `openBuildSheet`/`buildSheetView`/`closeBuildSheet`, the `data-open-build`/`data-build-*` handlers, the "Open Build & Furnish" button, and the `tab:build` dashboard-tile links (now `city:home`). The variant ("approach") sheet and sheet auto-pause stay.
- **Furniture is bought and placed at the property, fitting its total floor area** — no per-room placement. The furniture store shows one "Place at <property>" button per property; the buy check is `usedFloor(property)+item.area<=property.floorSize`. The property's interior sheet lists its furniture flat with a floor bar; room names stay as a layout line only. Removed `usedRoomFloor`. Money → Properties shows a "View" that opens the home in the City.
- `homes.json` rooms remain the home's layout and floor-area total; they no longer gate furniture.
- **Work and study are lumped together** — a "Work & study" group in the Do tab (jobs then courses) and one combined dashboard tile replacing `work_week` + `study_month` in the default layout (both stay available in the Add sheet).
- Specs updated: `housing.md` (furniture belongs to the property; overflow to storage on move), `dashboard.md` (no Build), `business.md` (premises furnish the same way). `QUESTIONS.md` Q-005/Q-006/Q-008 marked superseded. `TASKS.md` T-003 carries a note for Codex.
- `scripts/qa.mjs`: furniture checks are property-level; guards assert no Build page/sheet/tab/link remains.

## 2026-12-14 — Errands (T-014 spec)
- `specs/errands.md`: everything you can trigger from a sheet becomes a routine row with the `1 2 3 4 –` control, not a forced "do now" (owner decision).
- Once vs repeats: repeats carry a trigger ("when pantry < 3", "every 14 days", "28th of the month") whose number the player can edit.
- Chains (business setup) are visible from the start. A locked step keeps its pre-set priority and starts itself when it unlocks.
- **Answer to the open question:** a one-off errand waits forever unless its template sets `deadlineDays`. Lease offers (7), viewings (14), medicine (7) and tax (3) have one, shown as a countdown chip; expiry logs a line and the flow can be restarted.
- New `data/errands.json`: 12 templates and the trigger grammar. New planned `errands` dashboard tile.
- `activities.json`: `biz_restock` can also happen at a wholesaler, which is what `specs/business.md` §3 always said.
- `validate.mjs`: checks modes, triggers, chains, deadlines and place selectors (plus the new `remote` selector).

## 2026-12-14 — Amber accent (owner decision, via UI concept agent)
- Purple is gone. `src/style.css` is recoloured to the `specs/ui.md` tokens: purple shades → amber; blue-grey neutrals → the nearest neutral token; greens, reds and blues → good, bad and info.
- Text on amber backgrounds is now dark.
- Priority chips and map badges are coloured per priority (`data-p`: 1 red, 2 amber, 3 olive, 4 blue).
- The city map ground is near-black.
- `ui/screens/7-dashboard.png` is regenerated from the live game.

## 2026-12-14 — Positions (T-013 spec)
- `specs/positions.md`: each place has several positions. The field (`building_types.firm.staff`) decides which jobs exist; company size (micro/small/medium/large) scales headcount and adds management posts with field titles (Shift Supervisor, Charge Nurse, Plant Manager, Principal…).
- New `data/positions.json`: sizes, growth review, management effects, default sizes by category, titles by field.
- `jobs.json`:
  - New planned templates `supervisor`, `manager` and `director` (`tier`).
  - New requirement forms: `tenure` (hours in the same field or tier) and `all`.
  - `line_supervisor` is now a supervisor-tier post, so it was removed from factory `staff`.
- `locations.json`: `firmSize` for 25 landmarks.
- `validate.mjs`: checks sizes, fields, tiers and tenure.
- Decision: one post per firm for the player; promotion is a move inside the firm.

## 2026-12-14 — T-012 wired (designer)
- Priorities now live on places in the game. The old per-action priority list is gone from the Do tab (now "Your routine").
- `scripts/qa.mjs`: the chooser and priority-screen checks now target the routine functions.

## 2026-12-14 — UI drafts from the UI concept agent (PC session)
- `design/ui/drafts/2026-12-14-biz-economy-housing.html`: 7 phone mocks.
  - A: start a business
  - B: business running
  - C: market sheet
  - D: building sheet with economy
  - E: job centre
  - F: homes to rent
  - G: Do list with errands
- **These are drafts, not specs.**
- Owner feedback on the drafts:
  - Sheet actions and setup steps get the `1 2 3 4 –` priority control, not a forced "do now".
  - Errands are **once** or **repeats** (with a trigger, e.g. pantry < 3).
  - Locked steps can be pre-set.
  - → needs a spec (errands on top of `specs/routine.md`).
- Ideas that need a spec:
  - "Your day" strip on Biz
  - lost customers by cause
  - monthly pay in the job centre
  - listing deltas vs the current home
- Clashes, to be decided:
  1. Accent colour: purple in `7-dashboard.png` and the live code vs amber in `specs/ui.md`.
  2. `$` and weekly rent in reference screens 1–6 vs EUR/month.
  3. The reference tab bar still has Build.
  4. Auto-pause on sheet open is unspecified.
- Against `specs/routine.md`:
  - Mock G should group by place, not category.
  - Mock D needs "Work here 1-4/–" per job held.
  - Mock A's checklist fits if each step is tied to its place.
  - Open question: do one-off errands expire?

## 2026-12-14 — Routine: priorities on places
- Owner: "going to work is a priority on the workplace directly, same for every relevant action."
- New `specs/routine.md`.
- `activities.json`: every activity has `at` (home / employer / enrolled / premises / service:<id>), and variants may narrow it. The `location` field is removed (it was only on planned biz_* items). New planned activity `walk` (park).
- Validator checks `at` selectors against building services.
- `src/systems/routine.ts`: logic module, scenario-tested (one work entry per job, nearest place wins ties, closed places skipped, old-save migration).
- Ticket T-012 (claude claims the wiring after T-001).
- README: ownership table adds the designer writing code by claim and a UI concept agent lane (`design/ui/concepts/`). Concepts become binding only after owner approval.

## 2026-12-14 — T-011 built by the designer
- `src/ui/dashboard.ts` and its CSS. Hooks in `main.ts`: `dashHost`, `dashData`, `snapshotDay`, `bindDashboard` in `render()` and `updateDashboardLive` in `renderLive()`.
- The old Overview page is replaced. The activity-time graph moved to Finance.
- The bottom-nav "Menu" is now "Home".
- TASKS.md has a claiming rule for tickets.
- `scripts/qa.mjs`: checks for locations, furniture and activities now read `design/data` (they had stopped finding them in `main.ts` after T-001, so main QA failed).

## 2026-12-14 — Home dashboard + map gestures
- **Map pinch fixed directly in `src/` by the designer** (owner report "pinching is fucked"):
  - Pinch now zooms around the fingers.
  - Two-finger pan works, including when a finger starts on a building.
  - Drags never open a building.
  - Taps select on pointerup, because Chrome can swallow the click after a drag.
  - The pan is clamped so the map can't be lost.
- Added `specs/dashboard.md`, `data/tiles.json` (39 tiles: 19 live, 20 planned with unlock reasons; sizes s/m/w/l/xl; default layout) and mock `ui/screens/7-dashboard.png`.
- `specs/ui.md`: tab bar is now Home · Do · Life · City · Biz · Money; Build becomes a sheet.
- Validator checks tiles.
- Ticket T-011.

## 2026-12-14 — Living economy (buildings hire and drive markets)
- **T-000 fixed directly in `src/` by the designer** (owner asked): floored clock, stacked phone layout, closable city sheet (✕ / map tap / Esc / Android back), quiet map labels, Play/speed always visible.
- Added `specs/economy.md`, `markets.json` (15 consumer/export + 11 input markets, demand curves), `economy.json` (tuning + balance targets).
- `building_types.json`: `firm` block on 36 types (staff ranges, sells/produces with capacity, quality, rent); `jobs` now mirrors `firm.staff`.
- `jobs.json`: every job has `family`; 9 planned templates (factory_worker, line_supervisor, technician, clerk, driver, nurse, receptionist, teacher, waiter) without `employer` — any building whose firm lists them hires them. **`employer` is now legacy** (kept for live code until T-010).
- `locations.json`: `buildingType` on landmarks. `businesses.json`: `products[].market`. `qualifications.json`: `nursing-diploma` (planned).
- Validator checks markets, firms, buildingType, product markets.
- Ticket T-010.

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
