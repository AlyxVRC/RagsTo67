# design/ — game design hand-off

This folder is the contract between the **designer** (Claude, via the owner) and the **implementer** (Codex).

| Who | Owns | Never edits |
| --- | --- | --- |
| Designer (Claude) | `design/` (data, specs, tasks, changelog); also writes code for tickets it claims, preferring separate modules (`src/systems/*.ts`, `src/ui/*.ts`) | tickets claimed by someone else |
| Implementer (Codex) | `src/`, `scripts/`, workflows | `design/data`, `design/specs` (ask in `QUESTIONS.md` instead) |
| UI concept agent (Claude twin) | `design/ui/concepts/` (concept screens, HTML/CSS mocks, notes) | `src/`, `design/data`, `design/specs` |

UI concepts are proposals. A concept becomes binding only when the owner approves it and the designer folds it into `specs/ui.md` (or a feature spec) with a ticket. Until then, the implementer follows the specs.

**Claiming:** before starting a ticket, set its status to `doing (codex)` / `doing (claude)` and push that line first. Run `npm run qa` before every push to main.

The implementer **may** edit `TASKS.md` (status/notes) and `QUESTIONS.md`.

## Files

- `data/*.json` — the game databases. Every file is `{ "_doc": "...", "items": [...] }` (locations also has `neighbourhoods`). Every item has a unique `id` and a `status`:
  - `live` — already in `src/`. The JSON mirrors the current code; once a task moves it to load from JSON, the JSON is the source of truth.
  - `planned` — designed, not built. Only build it when a task in `TASKS.md` asks.
- `specs/*.md` — rules, formulas and edge cases per system. Start with `specs/data-format.md`.
- `TASKS.md` — numbered tickets for the implementer, in priority order.
- `QUESTIONS.md` — implementer → designer questions and problems. Designer answers inline.
- `CHANGELOG.md` — what changed in data/specs per drop, so the implementer knows what to re-check.
- `validate.mjs` — `node design/validate.mjs` checks ids and cross-references. Errors fail; warnings (a live item using planned data) don't.

## Loop

1. Owner asks the designer for a feature.
2. Designer updates data + spec, adds a ticket, logs it in `CHANGELOG.md`.
3. Owner tells the implementer: "do the open tickets in `design/TASKS.md`".
4. Implementer builds, sets the ticket to `done` with a one-line note, and writes any questions or conflicts in `QUESTIONS.md`.
5. Designer reads the implementer's notes/questions next round and adjusts.

## Rules of thumb

- Numbers live in data, not code. If code needs a constant that isn't in data, ask for it in `QUESTIONS.md` (or add it to code with a `// TODO(design)` and note it).
- Keep ids stable. Renames go through `CHANGELOG.md` with a migration note.
- Money is EUR. Time: minutes in-game; weeks = 7 days, months = 30 days (matches `src`).
- Skills and needs are 0–100 (matches `src`).
