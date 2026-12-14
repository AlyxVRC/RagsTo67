# Economy: buildings hire and drive markets

Every relevant building runs a **firm**. The firm employs people, sells to residents and other firms, buys inputs, pays rent, and grows or shrinks. Jobs, prices, vacancies and competitors all come from these firms. Nothing is a static list.

Data:
- `building_types.json` → `firm`: who works there, what it sells or produces, and how much.
- `markets.json`: goods and services, their demand, and their inputs.
- `economy.json`: tuning numbers and balance targets.
- `jobs.json`: job **templates**. Wage, hours, requirements, ladder and labour `family`.
- `locations.json` → `buildingType`: which firm a landmark runs.
- `businesses.json` → `products[].market`: the player's shop competes in the same markets.

Depends on T-001 (data loading) and T-009 (generated city). Until T-009 lands, apply it to landmarks only.

## 1. Firm state (saved per building)

> Company size, management posts and per-place positions: see `positions.md` (T-013). `staff` ranges below are scaled by size.

```
Firm {
  buildingId, typeId, kind: seller|reseller|producer|institution
  cash, quality 0-100, reputation 0-100
  prices: {marketId: EUR}            // sellers/resellers/producers
  staff: [{ jobId, who: "npc"|"player", wage, hiredDay }]
  vacancies: [{ jobId, wage, openedDay }]
  produces?: marketId                // resolved from producesOneOf at generation
  history: last 14 days of { demand, served, revenue, costs, utilisation }
  status: open | closing(day) | closed
}
```

### Generation (seeded, with the city)
- Headcount: for each job in `firm.staff`, roll in `[min,max]`. Fill every slot with an NPC except 0–1 left open as a vacancy.
- Wage: `job.wage × economy.labour.districtWageMult[district] × (0.95–1.05 seeded)`.
- Quality comes from the firm's range. Reputation starts at 50.
- Prices: `market.basePrice × (priceMult ?? 1) × (0.92–1.08)`.
- Cash: `startingCashDays × daily costs`.
- Landmarks use their `buildingType`. Hand-made numbers win where they exist, e.g. `discount_grocer` has lower prices and lower quality.

## 2. Capacity

```
staffHours(day)  = Σ npc staff: job.weeklyHours / 7
                 + player hours actually worked there today
capacity[market] = staffHours × perStaffHour           // per day
```

The player is real staff. Skipping shifts lowers the firm's capacity, sales and utilisation, which can lead to layoffs. Show it as "Short-staffed today" on the building.

## 3. Demand and market share (residents → sellers)

Once per day per consumer market:

```
dailyDemand[market][district] = population[district] × demandPerResidentPerDay × cycle
```

Split that demand across every open firm (and player business) selling the market:

```
attract(f, district) = (quality/50)^qualityExponent
                     × (reputation/50)^reputationExponent
                     × (refPrice / price)^(elasticity × 2)        // refPrice = basePrice
                     × (f.district == district ? sameDistrictWeight : otherDistrictWeight)
share(f) = attract(f) / Σ attract
demand(f) = Σ over districts dailyDemand × share(f, district)
served(f) = min(demand(f), capacity(f), inputsAvailable(f))
utilisation(f) = demand(f) / capacity(f)                        // >1 = turning customers away
```

Notes:
- `demandCurve` (in `markets.json`) is for the player's hourly business sim and for "busy now" labels. NPC firms only need daily totals.
- The player's hourly formula in `business.md` replaces its static `rivalShare` with this share. Use the same `attract` for the player business and convert to an hourly rate with the market's `demandCurve`.
- Player purchases (groceries, furniture, gym, cinema, etc.) are added to that firm's `served` and revenue. Prices shown to the player come from `firm.prices`.

## 4. Inputs and suppliers (firms → firms)

- A seller needs `market.inputs` per unit sold. It buys from the cheapest reachable seller of that input market: wholesalers, producers and hardware stores.
- If local supply is exhausted, it imports at `importPrice`, so chains never deadlock.
- Input price per day:

  ```
  price = basePrice × clamp(1 + tightnessStrength × (inputDemand − localSupply) / max(localSupply,1), priceBand)
  ```

- Every input unit traded creates `freightPerUnit` units of `freight` demand, served by warehouses and logistics.
- Producers (`factory`, `bakery_plant`, `print_works`, `recycling`) pay `inputsPerUnitEUR × basePrice` per unit as raw-material cost. Raw materials come from outside the city.
- The player's business buys supplies at current input-market prices from a wholesaler. This replaces the fixed `unitCost` in `business.md`; `unitCost` stays as the starting reference.

## 5. Money (daily tick at 00:00)

```
revenue = Σ served × price            // institutions: 0, funded below
costs   = Σ staff wage × hours + inputs bought + rentPerDay
cash   += revenue − costs
```

- **Institutions** (schools, clinic, hospital, city hall, bank, agents, library, museum, job centre) are funded. Cash is set to cover costs every day, so they never close.
- Institutions still hire and replace staff to stay within `[min,max]`. They hire towards max when utilisation is above 0.9 (clinic queues, full courses).

## 6. Hiring, wages and layoffs (labour market)

These rules make buildings the hirers. Management vacancies are internal-only for a few days first (`positions.md` §5).

- **Open a vacancy:** utilisation above `hireWhenUtilisationAbove` for `hireAfterDays`, staff below max for a job, and cash ≥ `hireNeedsCashDays` of costs. Open one vacancy for the job with the lowest capacity per staff, at the current wage.
- **Replace leavers:** each NPC has a 0.3%/day chance to quit. Their slot reopens as a vacancy.
- **NPC fills:** each day an open vacancy is filled with probability `fillChancePerDay[job.family]`.
- **Raise wages:** every `wageRiseEveryDaysUnfilled` days unfilled, the offered wage rises by `wageRiseStep`, up to `maxWageMult × base`. Hard-to-fill jobs (professional) pay more over time. The player can see this as "Offer raised to €14.20/h".
- **Player applies:** if they meet `requires`, they take the vacancy instantly at the offered wage. The ladder and quota rules stay as they are now (40/100/200 h).
- **Lay off:** utilisation below `layoffWhenUtilisationBelow` for `layoffAfterDays`, or cash < 0. Remove one staff member: newest NPC first. The player is only laid off when no NPC is left in that job.
  - The player gets `playerNoticeDays` of notice (an event and a log line) and `severanceWeeks` of pay.
  - An existing quota firing (missed quotas) still applies separately.
- **Raises for loyal staff:** on promotion, the wage = offered wage × `level.payMult`.

## 7. Prices (every 7 days)

- Utilisation above `raiseWhenUtilisationAbove`: price +`step`.
- Utilisation below `cutWhenUtilisationBelow`: price −`step`.
- Clamp to `priceBand × basePrice` and never below unit cost × (1 + `minMarginOverUnitCost`).
- A price change of ≥5% in a week posts market news: "Fresh Market cut prices 6%".

## 8. Firms close and open

- **Closing:** cash below `closeWhenCashBelowDays × daily costs`, or losses for `closeAfterLossDays` in a row.
  - Status becomes `closing` for 7 days. Staff are let go (player gets notice), then the firm is `closed`.
  - The building's unit becomes a vacant premises listing at the commercial agent, using the type's `rentPerDay × 30` as monthly rent.
- **Opening:** every `entryCheckEveryDays`, for each consumer market where average utilisation is above `entryWhenUtilisationAbove` and average margin is above `entryWhenMarginAbove`:
  - Open one new NPC firm of a building type that sells it, in a vacant commercial unit, preferring the district with the most unmet demand.
  - Max `maxNewFirmsPerWeek` new firms per week.
  - News: "A new café is opening on Mill Street".
  - If the player leases the last vacant unit, there's no room for entrants. This is a real strategy.
- AI-run businesses (`rival:<business>` landmarks) are firms too. They use the business's products and markets.

## 9. Rents (every 30 days)

- Per district, vacancy = vacant units / all units, for residential and commercial separately.
- If vacancy is above `targetVacancy`, rents −`stepPerMonth`. If below, rents +`stepPerMonth`. Clamp to `bandVsBase`.
- The player's lease rent changes only on renewal, for both home and shop. Show "Market rent now €X" on the property.

## 10. Economy cycle

`cycle` is a seeded random walk, changed weekly by ±`weeklyDrift` within `[min,max]`. It multiplies all consumer and export demand.

Show it in the Money tab as Booming (>1.08), Steady, or Slowing (<0.92). It is the main driver of waves of hiring and layoffs.

## 11. What the player sees (UI, keep within T-000 phone rules)

- **Building sheet:**
  - Section **Jobs here**: each vacancy with wage/h, weekly hours, requirement, "open 5 days", and an Apply button. Filled jobs show "No openings · 6 staff".
  - Status line: "Busy · hiring", "Steady", "Quiet", "Struggling · may cut staff", or "Closing in 4 days".
  - Prices: for shops, the price of what you'd buy, with a cheap/fair/pricey tag vs `basePrice`.
- **Job centre:** every open vacancy in the city, sorted by wage, with the commute from home. Filters: family, district, "I qualify".
- **Work tab:**
  - Your employer's status line.
  - A warning if it's struggling ("Layoffs possible").
  - The notice countdown if you've been given notice.
- **Biz tab, Market panel** for your product's market:
  - Citywide demand today.
  - Your share.
  - Competitors: name, price, quality, share.
  - Input prices with a 14-day sparkline.
- **News** (Life tab log, max 3 a day): openings, closings, big price moves, hiring waves ("Factories are hiring"), and cycle changes.

## 12. Performance and testing
- City size is about 90 firms × ~15 markets per daily tick, which is trivial. Run it once at 00:00, not per hour.
- QA (T-010):
  - A headless 90-day sim from a fixed seed with no player.
  - Assert the `economy.balanceTargets` bands: margins, citywide vacancies, closures per month.
  - Assert no NaN anywhere in firm state.
  - Assert every live job has at least one building that can employ it.

## Out of scope now
- Unions and strikes, minimum-wage law, taxes on firms (political spec later).
- Illegal markets (later; district `crime`).
- Player buying shares in or acquiring NPC firms (later; nice end-game).
- NPC people as individuals. NPC staff are anonymous counts with a wage.
