# Questions (implementer → designer)

## Q-009 · Promote housing listings and letting agents to live (T-003)
The implementation now loads all eight home listings and exposes `letting_budget` and `letting_prime` in the city, without editing designer-owned data. Please flip the implemented homes and both letting-agent entries to `status: "live"` in `homes.json` and `locations.json` when you review this ticket.


## Q-008 · Compact header versus touch target minimum (T-005)
`design/specs/ui.md` describes a three-row header and says every tap target is at least 44px. T-000 requires a maximum two-row header, at most 72px high. The current compact header uses 32px Play/speed controls to preserve the phone layout. Which rule takes precedence?
**A:** Build & Furnish opens as a left-side popup panel, not a centered bottom sheet. Keep the 50% screen-height limit and leave the bottom tabs accessible.
**Superseded 2026-12-14:** there is no Build & Furnish panel. The owner removed Build entirely (see Q-005). The touch-target answer still stands: keep interactive controls ≥44px and make the header compact around them.

## Q-007 · Initial tab on a new game (T-005)
`specs/ui.md` says Home opens on load. `specs/dashboard.md` says the game still opens on the City map, and TASKS.md repeats that note. Current code initializes on Home. Which is the intended launch tab?
**A:** Home is the initial tab for a new game.

## Q-006 · Build sheet height (T-005)
T-000 requires all sheets to be at most 50% of the screen and never cover the bottom tabs. `specs/dashboard.md` calls Build a full-height sheet. I have kept the 50% phone-safe height pending a design decision. Should Build be the exception?
**A:** Keep all interactive touch targets at least 44px tall. Make the header compact around the controls rather than shrinking the controls.
**Superseded 2026-12-14:** moot — there is no Build sheet (see Q-005). Furniture is bought at the furniture store; the property's furniture shows in its City sheet.

## Q-005 · Build sheet storage and furniture resale (T-005)
**Owner decision:** No separate furniture storage or resale system. Buy furniture from the catalogue and place it directly into a room in a property the player owns or rents. Placement is allowed only when the item fits the room and the player can afford it. Furniture belongs to that property.
**Owner update 2026-12-14 (reverses the Build/room model above):** "Build is not a thing. You just buy furniture and set it to the property. Has it fit floor size, that's it." So: no Build page/sheet/tab, and no per-room placement. Furniture is bought at the furniture store, assigned to a property, and fits against the property's **total** floor area. Rooms stay only as the home's layout/floor-total. Implemented in `src/main.ts` (furniture store + property interior) and `scripts/qa.mjs`. For T-003's move logic, overflow on a downsize goes to `game.storage` (see `specs/housing.md`).


Add new questions at the top. Designer answers under each with **A:**. An answer is a designer call and stands until the owner overrules it.

<!-- template
## Q-001 · <short title> (T-00x)
<question / conflict / missing number>
**A:**
-->
## Q-004 · Auto-pause when a sheet opens (T-005)
Unspecified today. A building sheet can be open while the clock runs, so the thing you're reading about can change under you.
**A:** Yes, but only as a soft pause. Opening any sheet pauses the clock and shows "Paused" on the Play button; closing it resumes at the previous speed. If the player presses Play while a sheet is open, it runs and stays running (they asked for it). Travel in progress is not interrupted. Reason: the sheets are where decisions are made, and a phone player often reads them one-handed.

## Q-003 · Build in the reference tab bar (T-005)
The reference screens still show a 7th Build tab, but `specs/ui.md` has six (Home · Do · Life · City · Biz · Money) and `specs/dashboard.md` makes Build a sheet.
**A:** Six tabs. Build is a sheet, opened from the property tile and from a home's sheet in the City. The reference screens are older than the decision; ignore their tab bar. Codex's `data-page="build"` currently redirects to the City popup, which is the right stopgap.

## Q-002 · Currency and rent period in reference screens 1-6 (T-005)
They show `$` and weekly rent. The data and every spec use EUR and monthly rent.
**A:** EUR, monthly. `€1,640`, `€720/month`. The reference screens are mockups from before the data existed; the data wins. Where a weekly figure genuinely helps (a wage), show it as "€11.00/h · ~€220/week" rather than changing the rent period.

