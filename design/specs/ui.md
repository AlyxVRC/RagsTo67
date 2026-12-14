# UI: match the Open Late reference layout

The owner prefers the UI of the earlier "Open Late" prototype. Refit the current gameplay into that layout. Screens: `design/ui/screens/*.png` (390×844 phone). Reference CSS and icons: `design/ui/reference-*.{css,ts}` (from that prototype; copy freely into `src/`, they have no dependencies).

## Principles
- Phone portrait first, max content width 560px, centred on desktop.
- Dark theme. Tokens (from `reference-style.css`):
  `--bg #16181f`, `--panel #1f222b`, `--panel2 #282c37`, `--line #353a47`, `--text #e8e9ee`, `--dim #9aa0ad`, `--accent #e0a040`, `--good #5fbf7a`, `--bad #e2685f`, `--info #6aa7e8`; priority colours `--p1 #e2685f`, `--p2 #e0a040`, `--p3 #c9c36a`, `--p4 #6f8fb0`.
  - **Owner decision 2026-12-14: the accent is amber, everywhere. No purple.** Chosen priority buttons and map badges use `--p1…--p4` through `data-p`. Text on amber is dark (`--bg`), not white. The city map ground is near-black `#0e1015`, with roads in `--panel`.
- System font, 15px base. Every tap target ≥ 44px. **No horizontal scrolling anywhere**, at 360px width too.
- Flat inline-SVG icons from `reference-sprites.ts` (`sprite(key)`, `avatar(seed)`); no emoji or image files.
- Lists are vertical cards; detail opens as a bottom sheet/modal, not a new page.

## Layout (always visible)
1. **Sticky top bar** (`1-do.png` top):
   - Row 1: character name + age (left), wallet € (right).
   - Row 2 (small, dim): `Home: <home name> · €<rent>/month`.
   - Row 3: `Day N · Weekday HH:MM` (left); speed buttons `II`, `1x`, `4x`, `⏩` (opens a menu with 16x / 64x / skip to morning / 1 day / 1 week) (right). Active speed highlighted in accent.
2. **Status block** under the top bar on the Do tab: icon of the current activity (sprite), activity name, one line "where · minutes left · what's next", a mood chip on the right ("Content 66"), progress bar. Below: needs as a **3-column grid** of label + value + thin bar (green ≥50, amber 25–49, red <25). Only active needs (trait-dependent) are shown.
3. **Bottom tab bar**, fixed, 6 equal tabs (Home · Do · Life · City · Biz · Money, see `specs/dashboard.md`), text labels, active tab in accent with a top indicator line.

## Tabs (map current pages → tabs)
| Tab | Content | Replaces |
| --- | --- | --- |
| **Home** | Modular tile dashboard (`specs/dashboard.md`), opens on load | Overview |
| **Do** | Status block; fulfilment bar (compact); **Your routine**: priorities grouped by place (`specs/routine.md`) | Overview (metrics move to Money/Life), Priorities |
| **Life** | Character (traits, skills grouped by category, negative habits red), Work (jobs with weekly-hours bars, apply list), Education (courses with progress, enrol list), activity log at the bottom | Character, Work, Education |
| **City** | The node map (keep it — it's good) above a filterable building list (chips by type, sorted by travel time). Tap a building/node → bottom sheet with its services/offerings and "Go there" / action buttons | City |
| **Biz** | Placeholder card "Start a business (Phase 3)" until business exists | — |
| **Money** | Wallet, bank, transfer, upcoming bills (rent, utilities), income breakdown, average activity time graph | Finance, Overview metrics |
| **Build** (sheet, not a tab — opened from Properties tiles, home/office building sheet, Money → Properties) | Home/Office toggle; floor space bar `used / total m²`; rooms as cards with their furniture (sell), storage list, catalog | property interior views |

## Priority list (Do tab) — the key screen (`1-do.png`)
> Since `specs/routine.md`, rows are grouped by **place** (home first) rather than by category; priorities are set per place, also from the building sheet in City. The row layout below still applies.
- Grouped under small uppercase headings by `category` (Essential needs, Work duties, Education, …).
- Each row: activity icon, name, second line "<location> · here / N min away" (or why unavailable), and on the right a **segmented control `1 2 3 4 –`**, each segment ≥44px tall, selected segment filled with its priority colour. Tapping sets it directly.
- The "Approach" variant picker moves into a tap on the row (bottom sheet listing variants with minutes, cost, effects) instead of an inline `<select>`.
- One-line explainer above the list (see screenshot).

## Feedback
- Toast (bottom, above the tab bar) for short confirmations ("Bought a lamp").
- Auto-pause with a dismissible note in the top bar for important events.
- Log keeps the last ~50 lines (currently 5) on the Life tab.
