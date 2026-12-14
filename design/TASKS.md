# Tasks for the implementer

Status: `open` → `doing` → `done` (add a one-line note) or `blocked` (explain in QUESTIONS.md).

**Claiming (both agents now write code):** before starting a ticket, change its status to `doing (codex)` or `doing (claude)` and push that one-line change to main first. Never start a ticket someone else has claimed. The designer (Claude) picks tickets that touch separate files where possible, e.g. `src/ui/*.ts`, and keeps `main.ts` hooks small.

> **Note to Codex (2026-12-14):** the T-001 commits on main failed `npm run qa` (tsc errors in `src/systems/character.ts`), so Pages stopped deploying. The designer patched the 3 type errors in `fc6e1c4`. Please run `npm run qa` before every push to main. The designer also changed `src/main.ts` (T-000 phone layout, map gestures in `setupCityMapGestures`/`selectMapNode`): keep them when refactoring.
Work top to bottom. Keep `npm run qa` green; update `scripts/qa.mjs` where it greps for literals that moved to JSON.

## T-000 · URGENT: phone layout is unusable — done (by designer: clock floored; in-flow stacked layout, needs 3-col + Play/speed beside them; city sheet opens on node tap, closes via ✕ / map tap / Esc / Android back; labels only for here/home/selected; map camera kept across renders. Keep these rules in T-005.)
Owner's phone screenshot: `design/ui/screens/bug-2026-12-14-city-phone.jpg` (Android, ~412px wide). Fix now, before T-001; T-005 does the full redesign later.

1. **Clock bug:** top bar shows `07:4.410900000331765`. `clock()` must floor: `Math.floor(minute) % 60` (and floor hours). Check every place minutes are displayed.
2. **Scale everything down** (target: whole UI usable at 360×740):
   - Base font 14px; headings ≤ 18px; the "OPENLATE" logo ≤ 18px or removed on phones.
   - Top bar = max 2 compact rows (≤ 72px total): row 1 current task + thin progress bar + wallet; row 2 day/time + speed buttons. Bank moves to Money.
   - Needs panel must not float over content. Show needs as a compact 3-column grid (label + value + 4px bar) inside the page flow, or collapsible ("Needs ▾"), max ~90px tall.
3. **Modals / sheets must be easy to close:**
   - Every sheet/modal has a visible ✕ close button (44×44) in its top-right corner, always on screen (sticky header).
   - Tapping the backdrop or the map outside the sheet closes it; Android back button / browser back closes it (push a history state when opening); Esc closes on desktop.
   - Optional: swipe/drag the handle down to close.
   - Sheets open at max 50% screen height with internal scroll; a drag handle at the top; never cover the bottom tab bar.
   - Only one sheet open at a time.
4. **City map:** labels overlap. Show labels only for the selected node, home and current location (others: dot only), or shrink to 10px and hide labels that collide. Map must fit the space between top bar and tab bar without being covered.
5. **Tab bar:** keep 5 tabs but ≤ 56px tall; current tab clearly marked.
6. Add a QA check at 360×740 with Playwright if available in CI (or a CSS check otherwise): no element wider than the viewport, top bar height ≤ 80px, modal has a close button.

## T-001 · Load live data from design/data — done (codex; live catalogs now drive needs, skills, traits, qualifications, activities, jobs, courses, locations, furniture and starter-home rooms; employer IDs, job XP/levels and course qualification floors use JSON; QA + Pages passed on 680dbf4)
Replace hard-coded arrays in `src/` with imports from `design/data/*.json`, filtered to `status: "live"`:
`needs` (needDefinitions), `skills` (skillNames + SkillKey list), `traits` (traitInfo), `activities` (makeActions), `jobs`, `courses`, `locations` + `neighbourhoods`, `furniture` (furnitureCatalog), `homes` (starter apartment rooms).
- Job `employer` is now a location id: drop the `employerLocation` maps.
- Use job `levels` for promotion thresholds, pay multipliers and titles.
- Use job `skillXp` for skill gain on paid hours; course `skillXp` for study gain.
- On course completion apply `qualifications.json` `sets` floors.
- Skill/need ids must stay string-typed from data (no new hard-coded unions that drift from JSON). Unknown skill ids in data (planned ones) should be ignored when the character doesn't track them yet.
- Add `node design/validate.mjs` to `npm run qa`.
- Done when: game plays the same as before; QA passes; changing a wage in `jobs.json` changes it in game.

## T-005 · Refit the UI to the Open Late reference layout — done (codex; owner reviewed Home, City map and Build popup on Android; full QA and Pages deploy passed. Exact 360px/390px CSS viewport measurements were not independently captured, so retain as a future device-check note.)
Implement `specs/ui.md`. Keep all current gameplay and the city node map; change layout, navigation and styling only. Reuse `design/ui/reference-style.css` tokens and `design/ui/reference-sprites.ts` icons (copy into `src/`). Compare against `design/ui/screens/*.png` at 390px and 360px width: no horizontal scrolling, all taps ≥44px. Update `scripts/qa.mjs` page-name checks to the new tabs (Do, Life, City, Biz, Money, Build).

## T-002 · Promote the planned skills — done (codex; all catalogued skills tracked 0–100, grouped by category, negative polarity highlighted; save migration and QA added)
Set every skill in `skills.json` to live in code (the designer will flip `status` once you confirm): character tracks all skills 0–100, Character page groups them by `category`, `polarity: "negative"` shown red. No new effects yet beyond XP gain from T-001.

## T-003 · Housing listings, rent, bills, moving — done (codex; all home listings and both letting agents surfaced; income/savings eligibility, deposit + first month, recurring rent/utilities, arrears, quality/prestige/fixtures, move-house routine, furniture relocation/storage, save migration and QA added)
Implement `specs/housing.md` with `homes.json` + two letting agents (`letting_budget`, `letting_prime` in `locations.json` → flip to live when done). City popup for a letting agent lists its homes with rent, floor size, rooms, requirement met / why not, and a "Sign lease" action.
**Owner change (2026-12-14) — affects this ticket:** Build is removed and furniture is **property-level** (fits the property's total floor area, no rooms, no Build sheet). I've done the live furniture code + specs; for the **move** logic here, carry furniture that fits the new floor and push overflow to `game.storage`. Don't re-introduce per-room placement or a Build sheet. See QUESTIONS Q-005.

## T-004 · Competing shops (groceries, furniture) — open
Activate the planned grocery and furniture stores in `locations.json`. Grocery `services.groceries` sets price/quality/illness risk per portion (store the quality of portions bought). Furniture stores sell `furniture.json` items by `tier` (`budget` store: budget+standard at ×0.75; `premium` store: standard+premium at ×1.6; standard store: standard at ×1.0). City page: filter chips by `companyType`.

## T-006 · Business, part 1: start and run a shop solo — open
Implement `specs/business.md` §1–4 and §7 for the owner alone (no staff yet): start flow (lease at `commercial_agent`, register at `civic`, fit out required equipment), hourly sim as a pure function `simulateBusinessHour(biz, ctx)` in `src/systems/business.ts` (no DOM), supplies (errand + orders from both wholesalers), daily close with ledger and satisfaction → reputation, business tasks in the priority list, rivals as static `rivalShare`. Biz tab per §9 (without staff). Flip used data to `live`. Add a headless check (in `npm run qa`) for the §10 coffee kiosk target.

## T-007 · Business, part 2: staff — open
`specs/business.md` §5: candidates, hiring/firing, per-staff priority rows in the Do tab (person chips), shifts within opening hours, wages, morale/quitting, staff cap, staff skill growth. Add the §10 street-food-with-one-hire check.

## T-008 · Business events — open
`business_events.json` as modal choices that pause time (only while a business exists). Effect strings with `if` conditions may be simplified; ask in QUESTIONS.md if unclear.

## T-009 · Generated full city — open (after T-005)
Implement `specs/city.md`: seeded generation from `districts.json` + `building_types.json` + `name_pools.json`, landmarks kept, vacancies/homes/premises per building, job centre, category filters, `later` buildings greyed. Must stay usable on a 360px phone (T-000 rules).

## T-010 · Living economy: buildings hire and drive markets — open (after T-009; landmarks-only version may start after T-001)
Implement `specs/economy.md`: a firm per relevant building (`building_types.firm`, landmarks via `locations.buildingType`), daily tick (demand split by price/quality/reputation/district, inputs from suppliers with import fallback, wages, rent), vacancies opened/filled/raised by firms (job centre + building sheet "Jobs here"), layoffs with player notice + severance, weekly price moves, firm closing/opening into vacant units, monthly rents, economy cycle, market news. Player hours count as staff capacity; player purchases count as firm sales; the player's business shares demand with rivals via the same `attract` formula (replaces static `rivalShare`). QA: headless 90-day sim on a fixed seed stays inside `economy.balanceTargets`, no NaN. Phone rules from T-000 apply.

## T-013 · Positions: several jobs per place by size and field — open (after T-010; data and spec ready)
Implement `specs/positions.md` with `data/positions.json`:
- `Firm.size` (landmarks use `locations.firmSize`; others roll from `defaultSizes`), with headcount and wage scaled by size.
- Management slots per size, with titles per field (generic `supervisor`/`manager`/`director` templates; Manufacturing uses `line_supervisor`).
- `tenure` and `all` requirements; `game.tenure` per category.
- Employments keyed by `(placeId, jobId)`, with migration.
- One post per firm. Promotion = move within the firm, keeping hours and renaming the routine entry. Internal-first vacancies.
- Size review every 30 days.
- Management effects (supervisor boost, manager quality drift, profit bonus).
- Rename level titles to Junior/Senior/Lead/Principal in jobs.json and `jobLevelNames`.
- UI: building sheet "Jobs here" rows, job centre grouping and filters, place name on employment cards.
- QA: a 90-day seeded sim. Management slot counts match the size rules; a player promoted at the market keeps their hours and routine priority; an old save migrates.

## T-014 · Errands: one-off and repeating routine rows — open (needs T-006 for the business chain; groceries part can start now)
Implement `specs/errands.md` with `data/errands.json`:
- `RoutineEntry.errand` (mode, state, trigger, chain/step/after, deadlineDay, payload) and `game.errandsDone`.
- Sheet actions create an errand at a priority instead of running at once. "Do now" stays as the shortcut when you're there.
- Locked chain steps are visible and can be pre-set; they start themselves when they unlock.
- Repeats: triggers checked at the day rollover and when the watched value changes; the player can edit the number.
- One-offs wait forever unless the template sets `deadlineDays`; a countdown chip, then expiry with a log line.
- Scoring: `deadlinePressure` and `chainBoost` on top of the routine score; priority still dominates.
- Errands group in the Do tab; `errands` dashboard tile.
- QA as in §8 of the spec.

## T-011 · Home dashboard with modular tiles — done (by designer, `src/ui/dashboard.ts`; all 19 live tiles, edit mode, add sheet, long-press reorder, daily history. Not done: money-change reasons for cash flow (needed when that tile goes live), Build as a sheet (left to T-005). Home is the first tab, but the game still opens on City.)
Implement `specs/dashboard.md` with `data/tiles.json`, matching mock `ui/screens/7-dashboard.png`:
- Home tab first in the tab bar.
- 4/6/8-column dense grid with sizes s/m/w/l/xl.
- `game.dashboard` saved as order + size + config.
- Edit mode: size cycle, config, remove with undo, long-press reorder plus move up/down, Add-tile sheet with planned tiles greyed.
- `defaultLayout` for new and old saves.
- Daily `game.history` snapshots (90 days) with money-change reasons.
- Build becomes a sheet.
- Build every `status: "live"` tile now. Planned tiles appear in the Add sheet only.
- QA: add/remove/resize/reorder survive reload; no horizontal overflow at 360 px; tile taps go to their link.

## T-012 · Routine: priorities live on places — done (by designer)
Spec `specs/routine.md`. Logic is in `src/systems/routine.ts`, wired into `main.ts`:
- `game.routine`, migrated from old saves.
- `chooseRoutineEntry` replaces `chooseAction`. `withEntry`/`applyEntry` feed the legacy `canStart`/`dailyScheduleScore`.
- "Your routine here" in the city sheet, with Do now.
- Do tab grouped by place, plus suggestions.
- Priority badges on map dots; dashboard Next up shows the place.
- Eating: new and migrated saves get both eat@home (cook) and the nearest eat-out place at the same priority.

Playtested: hired for two jobs, ran 4 days. The character walked to work, earned wages, ate and slept, with no errors.

**Codex (T-005):** keep this routine UI and its data attributes (`data-routine-set`, `data-routine-do`, `data-routine-variant`, `data-open-place`). Restyle freely.