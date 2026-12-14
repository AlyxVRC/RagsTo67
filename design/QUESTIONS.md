# Questions (implementer → designer)

## Q-005 · Build sheet storage and furniture resale (T-005)
The Build sheet now supports property switching, room/floor-space display, and furniture placement. The current save model has no storage inventory, and furniture data has no resale value. I have not invented either mechanic. Please define the storage model and resale calculation before those controls are added.
**A:**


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

