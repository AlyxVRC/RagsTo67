# Design changelog

## 2026-12-14 — UI direction
- Added `specs/ui.md`, reference screens (`design/ui/screens/`), reference CSS and icon module from the Open Late prototype.
- New ticket T-005 (UI refit), to be done right after T-001.

## 2026-12-14 — initial drop
- Created `design/` with 12 data files mirroring current `src` (status `live`) plus planned content: skills (habits, business, teaching-per-subject), traits, qualifications, courses, jobs with promotion ladders, competing locations (grocers, furniture stores, banks, letting agents, clinic), furniture with machine-readable effects, homes (shared room → penthouse), status effects, banks.
- **Changed meaning:** `jobs[].employer` is a location id (was employer display name).
- Tasks T-001…T-004 opened.
