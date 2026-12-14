# Positions: several jobs per place

Status: **spec**. Ticket T-013. It extends `economy.md` (§1 firm state, §6 hiring). Data lives in `data/positions.json`, `data/jobs.json` (`tier`, `tenure`) and `data/locations.json` (`firmSize`).

Owner ask: *"There can be several positions at one place, depending on company size and field. Or different positions."*

## 1. What a place offers

Every firm building has a list of **positions**. Each position is one job template with a number of slots, and each slot holds an NPC, the player, or nobody (a vacancy). Positions come from two sources:

| Source | What it gives | Example: medium supermarket |
|---|---|---|
| `building_types.firm.staff` | Frontline and specialist jobs of the **field**, with headcount ranges | Shop Assistant × 7–14 |
| `positions.json` | Management posts, added by **size** | Shift Supervisor × 2, Store Manager × 1 |

So the field decides *which* jobs exist, and the size decides *how many* and *how high the ladder goes*. A hospital has nurses, receptionists and clerks; a factory has workers, technicians and drivers. A corner shop is micro and has one or two assistants and no management, while a large office park has a director.

## 2. Company size

Every firm has `size` ∈ `micro | small | medium | large` (`positions.sizes`).

- **Generation:**
  - A landmark uses `locations.firmSize`.
  - A generated building rolls from `firm.sizes` if set, else `positions.defaultSizes[category]`.
  - The roll is weighted toward the middle of the list and seeded.
- **Headcount:** each `firm.staff` range is scaled by `staffMult`: round `[min×m, max×m]`, with at least 1 for min > 0. Then roll as in economy §1.
- **Wages:** the offered wage = economy wage × `size.wageMult`, so bigger firms pay a little more.
- **Management slots** (counted after headcount):
  - Supervisors = `floor(frontline / supervisorPer)`, capped by `maxSupervisors` (0 when `supervisorPer` is 0).
  - Managers = `managers`, plus `floor(supervisors / managersPerSupervisors)` for large firms.
  - Directors = `directors`.
  - "Frontline" means all non-management staff.
- **Growth:** every `growth.reviewEveryDays` days, a firm moves at most one tier:
  - **Up:** utilisation above `growIf.utilisationAbove` over the period, and cash ≥ `growIf.cashDays` of costs. New slots open as vacancies.
  - **Down:** utilisation below `shrinkIf.utilisationBelow`, or cash < 0. Extra slots close through economy §6 layoffs (newest NPC first; the player last, with notice).
  - A firm can never go outside its type's size list.
- Save: `Firm.size` and `Firm.sizeChangedDay`.

## 3. Management posts by field

`positions.fields[category]` names the job used for each tier and the **title shown** for it. There are three generic templates (`supervisor`, `manager`, `director` in jobs.json), and each field renames them:

| Field | Supervisor | Manager | Director |
|---|---|---|---|
| Retail | Shift Supervisor | Store Manager | Regional Director |
| Food & drink | Floor Supervisor* | Restaurant Manager | Operations Director |
| Health | Charge Nurse* | Practice Manager | Medical Director |
| Education | Head of Department* | Deputy Head | Principal |
| Manufacturing | Line Supervisor (own template) | Plant Manager | Operations Director |
| Finance | Team Leader | Branch Manager* | Regional Director |
| … | see `positions.json` | | |

\* A field-specific `requires` is **added** to the template's own requirement; both must be met. For example, a Charge Nurse needs a nursing diploma plus 40 h in Health.

**Shown title:**
- Rule: `fields[cat][tier].title` when set, else `job.title`.
- The level is a prefix only from level 1 up, e.g. "Experienced Store Manager".

## 4. Requirements: tenure

New requirement forms (validated):

- `{ tenure: { hours, field?: true, tier? } }`: hours worked in this building **category**, optionally only in that management tier. Hours from any firm of the same category count, so a cashier from the discount grocer can become a supervisor at the supermarket.
  - Save: `game.tenure[category] = { total, supervisor, manager, director }`, updated every work hour.
- `{ all: [...] }`: every part must be met.

| Post | Needs |
|---|---|
| Supervisor | 40 h in the field, **or** management ≥ 15 |
| Manager | 100 h as a supervisor in the field, **or** a business-management qualification **and** 200 h in the field |
| Director | 200 h as a manager in the field |

## 5. The player and positions

- **One position per firm.** The player can work at several firms (the existing job cap still applies) but holds only one slot at each.
- **Promotion inside a firm** is a move to another position there:
  - Hours, level progress and tenure are kept.
  - The old slot becomes a vacancy.
  - The routine entry is renamed, keeping its priority: `work@place#oldJob` → `work@place#newJob`.
- **Internal first:** a new management vacancy is shown only to that firm's staff for `internalFirstDays` days, as a "Promotion open" event for the player, before it goes to the job centre.
- **Levels vs posts:**
  - Job levels stay a pay grade inside one post. They are renamed so they don't clash with real posts: **Junior · Senior · Lead · Principal** (code: `jobLevelNames` in `main.ts`, plus the level titles in jobs.json).
  - Management templates have their own grades: New · Established · Experienced · Veteran.
- **Employment key** becomes `(placeId, jobId)`:
  - Save: `employments[i].placeId`.
  - Migration: an old save's `placeId` = `job.employer`.
  - The routine already uses `employerId` and needs no change.
  - The same job template can be held at two different firms.

## 6. What management does

These effects are small, so posts matter without micro-management (`positions.managementEffect`):

- **Supervisor on shift:** that day, the firm's frontline `perStaffHour` gets +`supervisorOnShiftBoost` × (supervisor hours / 8), capped at +10%.
- **Manager present (NPC or player with a shift that week):** quality drifts by +`managerQualityDriftPerDay`. A firm whose manager slot is unfilled drifts by `noManagerQualityDriftPerDay`.
- **Profit share:** a manager gets `weeklyProfitBonus.manager` of the firm's weekly profit, and a director gets the director share. It is paid on payday and never negative. This shows "Bonus €38 (2% of profit)" on the pay line.

## 7. UI (T-000 phone rules)

**Building sheet → "Jobs here":**
- One row per position: title · filled/total ("2 of 3") · wage/h · status.
- Status is one of:
  - **Apply**
  - **Requirements** (tap to see what's missing)
  - **Promotion: internal only, 2 days**
  - **Full**
  - **You work here**
- Management rows sit under a thin "Management" label.
- A size chip in the sheet header: "Medium firm · 14 staff".

**Job centre:**
- Vacancies are grouped by place, with a sort by wage or distance.
- Each row shows the title and place name, so two "Shift Supervisor" posts can be told apart.
- Filter chips: All · Can apply · Management.

**Life → Work:**
- Each employment card shows the place name under the title.
- A promotion offer appears as a card with Accept / Not now.

## 8. Out of scope now
- Player hiring and firing staff in **their own** business (T-007 covers it; it will reuse these positions).
- Part-time vs full-time contracts.
- NPC career moves between firms.
- Doctor, pharmacist and chef specialist templates. They are follow-up data and need new qualifications.
