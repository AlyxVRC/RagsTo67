# Data format and loading

## Loading
Import JSON directly with Vite (`import jobs from "../design/data/jobs.json"`), or copy to `src/data/` at build time — implementer's choice. Prefer direct import so the designer's edits apply with no code change. Filter by `status === "live"` unless a task says otherwise.

## Requirements (`requires`)
Used by jobs, courses, bank products.
```
{ "skill": "accounting", "level": 12 }      // skill >= level
{ "qual": "forklift" }                       // has qualification
{ "anyOf": [ req, req, ... ] }               // any one passes
{ "savingsPctOfLoan": 15 }                   // bank only: cash+bank >= 15% of requested amount
null                                         // no requirement
```

## Furniture `effects`
Small, explicit vocabulary; ignore unknown keys.
- `{ "on": "finish:sleep", "need": "energy", "add": 10 }` — when an activity finishes (optionally `finish:<activity>.<variant>`, `@home` = only when done at home).
- `{ "on": "study@home", "skillMult": 1.25 }` — multiplies skill gain.
- `{ "unlocks": "relax" }` — activity (or `activity@home`) becomes available only if owned/placed.
- `{ "passive": "home", "need": "mood", "perDay": 1 }` — applies once per day while the item is in the current home.
- `{ "passive": "home", "needDecayMult": { "comfort": 0.85 } }` — while at home.
- `{ "business": "...", ... }` — reserved for Phase 3.

## Jobs
`levels` replaces the hard-coded promotion arrays (`[40,100,200]`, `[1,1.12,1.25,1.4]`, titles). `employer` is now a **location id** (was employer name) — this removes the `employerLocation` lookup tables in `canStart`/`activityTargetLocation`. `skillXp` = skill gain weights per paid hour (replaces the fixed discipline/accounting/business split for work).

## Courses / qualifications
On completion: add `grants` to `game.qualifications`, then for each `sets` entry raise the skill to at least that value (never lower). `fee` is charged on enrolment (0 for the current live courses). `monthlyHours` stays as the monthly target.

## Homes
See `specs/housing.md`.
