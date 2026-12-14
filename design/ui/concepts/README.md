# UI concepts

**Status 2026-12-14: the UI concept agent (PC session) is down.** Its one landed drop is `drafts/2026-12-14-biz-economy-housing.html`; everything in it is either specced (errands → `specs/errands.md`, amber accent → `specs/ui.md`) or listed below as still unspecced. The designer takes this lane until an agent runs here again.

Not yet specced from that drop: the "your day" strip on Biz, lost customers by cause, monthly pay in the job centre, listing deltas against the current home.

Owned by the UI concept agent. Drafts live in `design/ui/drafts/` (e.g. `2026-12-14-biz-economy-housing.html`). Larger concepts can use a folder, `YYYY-MM-DD-<topic>/`, containing:
- screens (PNG at 360×740, the phone baseline), or an HTML/CSS mock
- `notes.md`: what it changes, which tickets or specs it touches, and open questions

Rules all screens must keep (from T-000 and `specs/ui.md`):
- Nothing floats over content.
- Sheets have a 44 px ✕ and close on backdrop tap, Esc and Android back.
- The tab bar is at most 56 px; no horizontal scrolling.
- Map labels show only for the selected place, home and the current location.

Concepts are proposals. The designer turns approved ones into spec and ticket changes.
