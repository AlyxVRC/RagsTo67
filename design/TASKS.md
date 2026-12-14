# Tasks for the implementer

Status: `open` → `doing` → `done` (add a one-line note) or `blocked` (explain in QUESTIONS.md).
Work top to bottom. Keep `npm run qa` green; update `scripts/qa.mjs` where it greps for literals that moved to JSON.

## T-001 · Load live data from design/data — open
Replace hard-coded arrays in `src/` with imports from `design/data/*.json`, filtered to `status: "live"`:
`needs` (needDefinitions), `skills` (skillNames + SkillKey list), `traits` (traitInfo), `activities` (makeActions), `jobs`, `courses`, `locations` + `neighbourhoods`, `furniture` (furnitureCatalog), `homes` (starter apartment rooms).
- Job `employer` is now a location id: drop the `employerLocation` maps.
- Use job `levels` for promotion thresholds, pay multipliers and titles.
- Use job `skillXp` for skill gain on paid hours; course `skillXp` for study gain.
- On course completion apply `qualifications.json` `sets` floors.
- Skill/need ids must stay string-typed from data (no new hard-coded unions that drift from JSON). Unknown skill ids in data (planned ones) should be ignored when the character doesn't track them yet.
- Add `node design/validate.mjs` to `npm run qa`.
- Done when: game plays the same as before; QA passes; changing a wage in `jobs.json` changes it in game.

## T-005 · Refit the UI to the Open Late reference layout — open (do right after T-001)
Implement `specs/ui.md`. Keep all current gameplay and the city node map; change layout, navigation and styling only. Reuse `design/ui/reference-style.css` tokens and `design/ui/reference-sprites.ts` icons (copy into `src/`). Compare against `design/ui/screens/*.png` at 390px and 360px width: no horizontal scrolling, all taps ≥44px. Update `scripts/qa.mjs` page-name checks to the new tabs (Do, Life, City, Biz, Money, Build).

## T-002 · Promote the planned skills — open
Set every skill in `skills.json` to live in code (the designer will flip `status` once you confirm): character tracks all skills 0–100, Character page groups them by `category`, `polarity: "negative"` shown red. No new effects yet beyond XP gain from T-001.

## T-003 · Housing listings, rent, bills, moving — open
Implement `specs/housing.md` with `homes.json` + two letting agents (`letting_budget`, `letting_prime` in `locations.json` → flip to live when done). City popup for a letting agent lists its homes with rent, floor size, rooms, requirement met / why not, and a "Sign lease" action.

## T-004 · Competing shops (groceries, furniture) — open
Activate the planned grocery and furniture stores in `locations.json`. Grocery `services.groceries` sets price/quality/illness risk per portion (store the quality of portions bought). Furniture stores sell `furniture.json` items by `tier` (`budget` store: budget+standard at ×0.75; `premium` store: standard+premium at ×1.6; standard store: standard at ×1.0). City page: filter chips by `companyType`.
