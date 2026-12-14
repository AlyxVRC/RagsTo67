# Dashboard: a grid of modular tiles

The **Home** tab is a dashboard the player builds. It's a grid of tiles in a few sizes, each showing one thing: assets, money, life, work, market or business. The player adds, removes, resizes and reorders tiles. The catalog is in `data/tiles.json`. A mock is in `ui/screens/7-dashboard.png`.

## Grid
- Column count:
  - 4 columns on phones (< 620 px).
  - 6 columns from 620 px.
  - 8 columns from 1000 px.
- The gap is 8 px. The row height equals the column width on phones (square cells, about 79 px at 360 px wide), with a 72–96 px clamp.
- Sizes, in cells (`tiles.json → sizes`):
  - `s` 1×1
  - `m` 2×1
  - `w` 4×1 (full phone width)
  - `l` 2×2
  - `xl` 4×2
- Layout is **order + size only**, with no x/y. Use CSS grid with `grid-auto-flow: row dense`, so small tiles fill holes and the same layout works on every width. On 6/8 columns, `w` and `xl` stay 4 wide.
- No horizontal scrolling. The dashboard scrolls vertically like any page.
- Max 24 tiles.

## Saved state
```
game.dashboard = { tiles: [{ uid, type, size, config }] }   // order = array order
```
- A new save, or an old save without `dashboard`, gets `tiles.json → defaultLayout`.
- Unknown tile types (removed later) are dropped on load.
- A size no longer allowed falls back to `defaultSize`.

## Tile anatomy
- Every tile has a small uppercase label at the top left (the tile `label`, or the config's name, e.g. "HUNGER"). The main value sits underneath. `l`/`xl` add a list or chart.
- What each size shows is in `shows`. Smaller sizes drop detail; they don't shrink text below 11 px.
- Colours: values use the needs colours (green ≥50, amber 25–49, red <25). Money deltas are green/red, and negative habits are red.
- Charts are tiny inline SVG (sparkline, bars). Don't use a chart library. Data comes from `game.history`, below.
- Tapping a tile follows its `link`:
  - `tab:x` opens that tab.
  - `sheet:job_centre` opens that sheet.
  - `city:<id>` opens the City tab with that building's sheet open.
- Live values update in `renderLive()` (every tick) without re-rendering the grid.

## Edit mode
- The dashboard header has an **Edit** button. In edit mode, tiles get a dashed outline and links are disabled. Each tile shows three 44 px controls:
  - **⤡ Size** cycles through the tile's allowed `sizes`.
  - **⚙** opens the config sheet. Only shown if the tile has `config`, e.g. which need, skill, job, market, district or places.
  - **✕** removes the tile, with an undo toast for 5 s.
  - The controls sit in a strip at the top right. The tile label truncates under them, and the value stays visible.
- **Reorder:**
  - Long-press (300 ms) and drag a tile.
  - As a fallback, the config sheet has **Move up / Move down** buttons.
  - Dragging must not fight vertical scrolling: only start dragging after the long-press.
- **+ Add tile** sits at the end of the grid in edit mode and opens a bottom sheet (T-000 sheet rules):
  - Tiles are grouped by `category` (Life, Work, Money, Assets, Market, City, Business).
  - Each shows its label, allowed sizes and a one-line `source`.
  - Planned tiles are shown greyed with "Unlocks with: <requires text>" so the player sees what's coming. Hide this behind a "Show upcoming" toggle that is on by default.
  - Picking a tile adds it at `defaultSize` and asks for config right away if it has any.
- **Done** leaves edit mode. **Reset layout** (in the header ⋯ menu) restores `defaultLayout` after a confirmation.

## History snapshots (needed by sparkline tiles)
At 00:00 each day, push:
```
{ day, cash, bank, netWorth, income, spending, needs: {..}, mood, fulfilment, skillsTotal, workHours, studyHours }
```
to `game.history`, keeping 90 days.
- `income` and `spending` are summed from money changes during the day. Tag every money change with a reason (`wage`, `rent`, `groceries`, `furniture`, `bus`, `course`, `business`, ...). The cash-flow tile and the Money tab use these tags.
- Tiles with fewer than 2 points show the plain value without a chart.
- Once the economy lands (T-010), market tiles read firm and market history from `specs/economy.md` §1.

## Tab placement (updates `specs/ui.md`)
The tab bar becomes **Home · Do · Life · City · Biz · Money**.
- Home (the dashboard) is the first tab and the launch screen (QA asserts it).
- **There is no Build (owner decision 2026-12-14).** No build mode, sheet, page or tab. Furnishing is just shopping: buy furniture at the furniture store, choose which property it goes to, and it lands there if it fits the property's total floor area. A property's furniture and free floor show in its City sheet. The Properties tile opens the home in the City (`city:home`); Money → Properties has a "View" that does the same.

## Out of scope now
- Several dashboards or pages of tiles (maybe later: swipe between "Life" and "Business" boards).
- Tile alerts and notifications (later: a tile can pulse when its value goes red).
