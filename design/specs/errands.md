# Errands: one-off and repeating jobs in the routine

Status: **spec**. Ticket T-014. Extends `routine.md`. Data: `data/errands.json`.

Owner decisions (2026-12-14, via the UI concept drafts):

> Sheet actions and setup steps get the `1 2 3 4 –` priority control, not a forced "do now". Errands are **once** or **repeats** (with a trigger). Locked steps can be pre-set.

## 1. The rule

**Anything you can trigger from a sheet becomes a routine row with a priority.** Leasing premises, registering a business, buying groceries, viewing a home, signing on: none of them drop everything and send the character across the city. They join the routine at a priority you choose, and the normal chooser picks when they happen (`routine.md` §"Choosing what to do next").

"Do now" stays, as it is today: a button next to the control, shown only when you are standing in the right place and it can run. It is a shortcut, never the only way.

## 2. Saved state

An errand is a `RoutineEntry` with an `errand` block:

```ts
RoutineEntry = {
  id, activityId, placeId, ref?, priority: 1|2|3|4, variantId,
  errand?: {
    templateId,                       // errands.json id, or a runtime source
    mode: "once" | "repeat",
    state: "ready" | "locked" | "waiting" | "done",
    trigger?: Trigger,                // repeat only
    chain?: string, step?: number, after?: string[],
    appearedDay?: number, deadlineDay?: number,
    payload?: Record<string, unknown> // e.g. { listingId, premisesId, productId }
  }
}
```

`game.routine` holds them all, so errands save, migrate and render through the code that already exists. `game.errandsDone: string[]` keeps finished one-offs so they don't come back.

**States:**

| State | Meaning | In the chooser | In the list |
|---|---|---|---|
| `ready` | can be chosen now | yes | normal |
| `locked` | an earlier step isn't done (`after`) | no | dimmed, with "Locked until premises leased" |
| `waiting` | a repeat whose trigger hasn't fired | no | dimmed, with its trigger text |
| `done` | a one-off that has run | removed next tick | — |

A locked or waiting row **keeps its priority control**. That is the pre-set the owner asked for: set "Register business" to 1 while it is still locked, and the moment the premises are leased it is the next thing the character does.

## 3. Once

- Created by a flow: a business plan creates its setup chain, a listing creates "View a home", a bank product creates "Open an account".
- Created at the template's `defaultPriority`, and the player can change it straight away in the sheet that created it. The sheet shows the control instead of a "Do it" button, so creating it and prioritising it is one action.
- Runs once, then `errandsDone` gets its id and the row disappears with a log line ("Registered the business.").
- **Expiry — decision:** a one-off errand **waits forever** unless its template sets `deadlineDays`. Things with a real-world clock have one: a lease offer (7 days), a viewing (14), medicine (7), business tax (3). Everything else waits, because the game must never quietly delete something the player asked for.
  - A row with a deadline shows a countdown chip: "4 days left", amber at 2 days, red on the last.
  - On expiry: remove it and log "The lease offer on 14 Mill Row expired." The flow that created it can be started again from the same sheet.

## 4. Repeats

- Live in `errands.json` with a `trigger`. They are added to the routine the first time they become relevant (`activeWhile`: the business exists, the player is unemployed, …), not at the start of the game.
- A repeat is `waiting` until its trigger fires, then `ready`. When it is done it goes back to `waiting`.
- Triggers are checked at the day rollover and whenever the value they watch changes (buying groceries, closing the business day). Never per tick.

| Trigger | Fires when | Shown as |
|---|---|---|
| `resource_below` | pantry / stock / days of cover below a value | "When pantry < 3" |
| `need_below` | a need drops under a value | "When health < 35" |
| `cash_below` | wallet (+ bank) under a value | "When under €50" |
| `every_days` | N days since it last ran | "Every 14 days" |
| `weekday` | those weekdays | "Mondays" |
| `day_of_month` | that day | "28th of the month" |
| `stat_below` | a business stat under a value | "When quality < 40" |

- The player can **edit the number** in the trigger from the row ("When pantry < 3" opens a small stepper). The trigger type itself is fixed by the template.
- Setting a repeat to **–** removes it from the routine. It comes back only if the player adds it again from the place (it appears in Suggestions).

## 5. Chains (setup steps)

`chain` + `step` + `after` describe a sequence, e.g. `business_setup`: lease → (register, licence course) → fit out → open.

- Every step exists in the routine from the moment the chain is created, so the whole plan is visible and can be pre-set.
- A step is `locked` until all its `after` steps are `done`.
- Steps in the same `step` number can run in any order.
- The chain's progress shows as a header row in the Do list: "Coffee kiosk · 2 of 5 done".
- Cancelling the plan removes every step of the chain, with one confirm.

## 6. Choosing: scoring

Errands use the same score as the rest of the routine (`routine.md`), with two additions:

```
+ deadlinePressure   // 0, then +15 at 3 days left, +40 at 1 day
+ chainBoost         // +8 when the errand unblocks a locked step
```

They are deliberately small. Priority still dominates, so a player who sets an errand to 4 keeps it at the bottom even on its last day. The only thing a deadline does is beat other errands at the same priority.

An errand never pre-empts a running activity: it is picked at the next decision, like everything else.

## 7. UI

**Do tab** (grouped by place, as now) gains an **Errands** group above the place groups, because errands are the things with an end:

- One row each: title · mode tag (`once` / `repeats`) · place and travel time · the `– 1 2 3 4` control.
- The second line is the status: the trigger ("When pantry < 3"), the lock ("Locked until premises leased"), the deadline ("4 days left") or the place ("Commercial agent · 11 min").
- Remote errands (a phone order) show "remote" instead of a travel time and need no travel.
- Chain steps are indented under their chain header.
- Done one-offs fade out for one tick, so finishing something is visible.

**Building sheets:** every action the sheet offers (lease, register, buy groceries, order stock) is a row with the same control. Tapping a priority creates the errand there and then. "Do now" sits next to it when you are there and it can run.

**Dashboard:** the `errands` tile (already planned in `tiles.json`) lists the next 3 ready errands with their countdowns.

## 8. QA

- A pre-set locked step starts the moment it unlocks, without another tap.
- A repeat fires, is done, and goes back to waiting; it does not fire twice in a day.
- A deadline errand expires and logs; one without a deadline survives 30 simulated days.
- Setting every errand to 4 keeps needs-driven activities ahead of them.
- Cancelling a business plan removes all its steps.
- Old saves without `errand` blocks load unchanged.

## 9. Out of scope
- Errands for NPCs.
- Player-written custom errands.
- Delegating an errand to staff (T-007 may add it for restocking).
