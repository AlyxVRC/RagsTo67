# Routine: priorities live on places

There's no central per-action priority list. The player sets priorities **on the place**:
- "Work here: 1" at Corner Market.
- "Eat here: 3" at Daily Deli.
- "Sleep here: 1" at home.

The character then runs the routine on its own, travelling between places. This works for every activity that happens somewhere, which is all of them.

Data: `activities.json → at` (and `variants[].at`) says where each activity can be done. Code: `src/systems/routine.ts` (pure logic, no DOM).

## Place selectors (`at`)
| Selector | Means | Entries |
| --- | --- | --- |
| `home` | the player's current home | one per activity |
| `employer` | each building that employs the player | **one per job** (ref = jobId) |
| `enrolled` | the provider of each enrolled course | one per course (ref = courseId) |
| `service:<id>` | any building whose type's `services` includes `<id>`. Landmarks use `locations.buildingType` | one per building |
| `premises` | the player's business premises (T-006) | one per business |

`variants[].at` narrows a variant to some of the activity's places. For example, eat `cook` is home only, and `fancy` is only at `service:eat_out`. A place shows only the variants allowed there.

## Saved state
```
RoutineEntry = { id, activityId, placeId, ref?: string, priority: 1|2|3|4, variantId }
game.routine: RoutineEntry[]          // replaces game.actions[].priority / selectedVariant
```
- `id` = `${activityId}@${placeId}` plus `#${ref}` when a ref exists, so it's unique and stable.
- Setting "–" on a place removes the entry. There's no priority 0 in the list.
- Automatic entries:
  - Getting hired adds `work@<employer>#<jobId>` at priority **2**. Quitting or being fired removes it.
  - Enrolling adds `study@<provider>#<courseId>` at priority **3**. Finishing or dropping the course removes it.
  - Moving home moves all `@home` entries to the new home id (they keep their priorities).
  - A building closing (T-010) removes its entries and logs "Daily Deli closed: removed from your routine".
- **New save:** home entries from each live activity's default `priority` whose `at` includes `home` (eat→cook, sleep, shower, study, workout, movie→home).
- **Migration of old saves:** for each old action with priority > 0:
  - `work`: one entry per employment at its employer.
  - `study`: one entry per enrolment at home. The player can add the college.
  - `movie` with the `cinema` variant: an entry at the nearest `service:movie`.
  - Everything else: an entry at home if `at` allows it, otherwise at the nearest place that offers it.
  - Keep the old priority and variant if the variant is allowed there.


> One-off and repeating errands are routine entries with an `errand` block: see `errands.md` (T-014).

## Choosing what to do next
Candidates are entries whose place exists and is visible, and where `canDoAt(entry)` holds:
- The place is open on arrival: `open` hours, with now + travel minutes.
- The activity's own rules still apply: work quotas, weekends and hours; study monthly quota; groceries needed to cook; cash ≥ variant cost; needs not already full.

Score (extends the current `dailyScheduleScore`):
```
score = (5 − priority) × 42          // priority still dominates
      + urgency + routine + interest + fatigue + weekend   // unchanged
      − travelMinutes × 0.6          // nearer place wins at equal priority
      − (entry.placeId === lastFailedPlace ? 30 : 0)       // don't bounce on a place that just refused
```
Pick the highest score. If the place isn't the current location, travel first (current trip logic), then start. A tie between two places with the same activity and priority goes to the nearer one. This replaces `selectedJobId` and `selectedCourseId` for automation: every job and course is its own entry.

## UI
- **Building sheet** (City) gets a section **"Your routine here"** at the top, under the travel row. It has one row per activity this place offers:
  - Name; a variant select if there are more than one here; the priority control `– 1 2 3 4` (same component as now).
  - Workplace rows read "Work shift · Shop Assistant · 12/20 h this week".
  - Course rows read "Study · Accounting · 6/15 h this month".
  - Rows that don't apply yet are hidden. Work appears after hiring; the "Jobs here" section has Apply.
  - When you're here and it's allowed, a **Do now** button sits next to the control. It replaces the current one-off service button for the same activity.
- **Do tab (was Priorities):** "Your routine", grouped by place.
  - Home first, then places sorted by best priority.
  - Each group header shows the place name and travel time. Tapping the header opens that place on the map.
  - The same controls are there, so you can still manage everything from one list.
  - Empty state: "Set priorities on places in the City."
  - At the bottom, a **Suggestions** list shows up to 5 nearby places offering activities you don't have yet, with "+ Add (priority 3)".
- **Map:** places with routine entries get a small priority badge on their dot (the best priority there). Their label stays hidden unless selected (T-000 rule).
- **Dashboard** `next_up` tile shows "Eat · Daily Deli (6 min)".

## Edge cases
- If two jobs overlap in hours, the scorer handles it: the higher-priority job wins and the other's quota may fail. That's intended pressure, shown in the Work tab.
- If no place for an entry exists any more (closed building), drop the entry with a log line.
- If an entry's place is closed now but opens later today, skip it silently.
- Free will (later): reads the same entries. "Wants to stay home" temporarily scores `@home` entries +40.
- Forcing (Push): the "Do now" button on a place works even if the priority is "–".
