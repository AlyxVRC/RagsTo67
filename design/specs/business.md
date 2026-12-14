# Business: ownership and operations (README Phase 3)

Data: `businesses.json`, `premises.json`, `business_events.json`, business equipment in `furniture.json` (rooms `shopfloor`, `backroom`, `workspace`), business tasks in `activities.json` (category `Business`), wholesalers, commercial agent and rivals in `locations.json`.

Design goal: running a business is **one more thing competing for the character's time** in the same priority list, not a separate game mode. The character can keep a job while running a shop, and the tension between them is the point.

## 1. Starting a business

Steps, each a normal errand or activity (the character travels). Every step is a routine row with a priority from the moment the plan is made, and locked steps can be pre-set: see `errands.md`.

1. **Choose a type** from `businesses.json`. Show the startup estimate: deposit + first month rent + required equipment + licence course + €500 opening stock.
2. **Lease premises** at `commercial_agent`. The premises `kind` must be in the type's `premisesKinds`. Pay `depositMonths × rent` + first month. Requirement: cash + bank ≥ 3 × rent, or a startup loan once banks exist.
3. **Register** at `civic` (`services.registerBusiness`: €150, 60 min). Needs the `licence` qualification held by the owner, or by a hired staff member who is employed at the time.
4. **Fit out**: buy every `requiredEquipment` item for the premises (floor space rules as for homes: it fits against the premises' total floor area — no Build mode).
5. **Open**. The business goes live when steps 2–4 are done. It opens during its opening hours (default `defaultHours`, editable in the Biz tab with open and close steppers).

Store the business as `game.business: Business | null`. Keep one business for now, but put state in an object so a list is easy later.

```ts
type Business = {
  typeId: string; name: string; premisesId: string; registered: boolean;
  hours: [number, number]; prices: Record<productId, number>;
  stock: Record<productId, number>;   // sellable units
  supplies: number;                     // raw supply units (shared pool)
  backlog: number;                      // made-to-order jobs waiting (print/repair)
  reputation: number;                   // 0–100, start 40
  awareness: number;                    // 0–100, start 15
  cleanliness: number;                  // 0–100, start 80
  quality: number;                      // 0–100, from producer skill
  adminBacklogHours: number;
  staff: Staff[]; ledger: DayLedger[];  // last 60 days
  modifiers: { id: string; until: number; demandMult?: number; supplyCostMult?: number; prepSpeedMult?: number }[];
};
```

## 2. Hourly simulation (while open)

For each in-game hour the business is open:

```
weight      = demandCurve[hour] × (weekend ? weekendMult : 1)
traffic     = premises.footTraffic
awareF      = 0.3 + 0.7 × awareness/100
repF        = 0.6 + 0.8 × reputation/100            // 0.6 … 1.4
priceF      = clamp( (fairPrice / price) ^ 1.5, 0.2, 1.6 )   // per product, weighted by product mix
rivalShare  = 1 / (1 + Σ rivals in same niche: rival.reputation/100 × (myPrice/rivalPrice)^1.2 × proximity)
               proximity = 1 if rival is in the same neighbourhood, else 0.4
mods        = Π active modifiers.demandMult × Π equipment demandMult
arrivals    = baseCustomersPerHour × weight × traffic × awareF × repF × priceF × rivalShare × mods
```

Use the expected value. Add ±15% noise only if it's cheap.

**Serving capacity.**
- People serving this hour: the owner, if the current task is `biz_serve` at the premises, plus staff on shift whose chosen task is serve.
- Capacity = min(people serving, Σ `servePoints`) × 12 customers/hour × (1 + serve skill/200) × till `serveSpeed`.
- Served = min(arrivals, capacity, stock available).
- Lost = arrivals − served. Record why: `no_staff`, `capacity` or `out_of_stock`.

**Made-to-order types** (print, repair: `shelfLifeDays: null`).
- Customers add to `backlog` instead of consuming stock.
- `biz_produce` completes backlog jobs at `60/prepMinutes` per hour × skill factor.
- Revenue is booked when a job is completed.
- If backlog > 3 days of capacity, new arrivals are lost (`capacity`).

**Producing stock** (`biz_produce` by owner or staff).
- Units per hour = 60 / prepMinutes × (0.6 + producer skill/125) × prepSpeed modifiers.
- Each unit consumes 1 supply. With no supplies, nothing is produced.
- Stock is capped by Σ `stockCapacity` (base 40 + shelves).

**Spoilage.**
- At closing time, units with `shelfLifeDays: 1` are discarded.
- Units with a longer shelf life lose `1/shelfLifeDays` of stock per day.
- `fridge_display` halves spoilage.

**Quality** = 30 + 0.7 × average producer skill (the type's `skills.produce`), ± equipment. It updates as production happens.

## 3. Supplies

- Restock options:
  - **Errand** (`biz_restock`): travel to a wholesaler and buy with immediate pickup. Max 40 units per trip unless the player owns a vehicle (later).
  - **Order** from the Biz tab: `minOrder`, `deliveryDays`, `priceMult`.
- Unit price = product `unitCost` × wholesaler `priceMult` × supplier modifiers.
- Deliveries need free stock capacity on arrival. Anything over capacity is returned (refunded minus 10%).

## 4. Daily close (at closing time)

- **Revenue** = Σ served × price. **Costs** = supplies used, wages, rent/30, utilities (8% rent)/30, marketing spend.
- Append a `DayLedger` row: `{day, revenue, costs: {supplies, wages, rent, utilities, other}, served, lost: {no_staff, capacity, out_of_stock}, satisfaction}`.

**Satisfaction** (0–100), computed from today's factors and shown as text bars in the Biz tab:

| factor | weight | value |
| --- | --- | --- |
| Price fairness | 25% | 100 × clamp(fairPrice/price, 0, 1.3)/1.3 |
| Service | 25% | 100 × served/(served + lost.no_staff + lost.capacity) |
| Availability | 20% | 100 × served/(served + lost.out_of_stock) |
| Quality | 20% | quality |
| Premises | 10% | (cleanliness + min(100, decor×10))/2 + seating bonus |

- Reputation moves 10% of the way toward satisfaction each day.
- Awareness decays 1.5 per day and rises with marketing (+4 per hour, × (1 + sales skill/100)).
- Cleanliness drops 6 per open day and is restored by `biz_clean` (+25 per 30 min).
- **Admin backlog** grows 0.5 h per open day + 0.1 h per staff member. `biz_books` clears 1 h/h × (1 + accounting/100). If the backlog is over 10 h on the 1st of the month: a €200 fine and a log entry.

## 5. Staff

- **Candidates:** 3 at a time, refreshed weekly, shown in the Biz tab "Hire" list. Each has name, 1–2 traits from `traits.json`, skills (rolled 0–40 in the type's serve/produce skills, plus communication), asking wage = €11 + 0.12 × best relevant skill per hour, and a weekly hours contract.
- **Staff cap** = Σ `office_desk` items for admin staff, and shopfloor floor space / 6 m² for floor staff. Keep this simple: cap = 1 + floor(shopfloor m² / 10).
- **Shifts:** staff work during opening hours up to their weekly hours. No travel modelling for staff.
- **Priorities:** each staff member gets their own row of business-task priorities (`biz_serve`, `biz_produce`, `biz_clean`). This uses the same 1–4/– control as the character, selected with person chips at the top of the Do tab.
- **Morale** (0–100): −1/day if wage < fair wage, +manage task effects, +coffee machine, −when overworked. Below 25: 10%/week chance to quit.
- **Skills:** staff skills grow by use with the same rules as the character's.
- **Wages:** paid daily for hours worked.

## 6. Owner effects and stress

- Business tasks feed the owner's skills via `businesses.skills` and generic `business`/`management` XP.
- If the stress/burnout system exists, business hours count as work hours. The weekly-commitment stress check counts the premises' opening hours that only the owner can cover (open hours − staff hours) as committed time.

## 7. Closing, bankruptcy

- **Sell up:** sell equipment at 50%, refund deposit, end the lease. The business ends and life continues.
- **Bankruptcy:** cash + bank < −€2,000 for 14 days, or a business loan default once banks exist. The business closes, the remaining debt becomes personal debt, and the character carries on.

## 8. Rivals (Phase 4 stub)

Locations with `companyType: "rival:<businessType>"` are AI competitors.
- For now they are static numbers (`price`, `quality`, `reputation`) used in `rivalShare`. With T-010 (`specs/economy.md`) rivals become live firms and `rivalShare` is replaced by the shared `attract` market-share formula; supply prices come from input markets. Show them in the City list and in the Biz tab as "Competitors near you".
- Phase 4 will run them through this same simulation (`AI-operated competing businesses using the same market rules`). That's why the hourly model above must not depend on the player being the owner: write it as `simulateBusinessHour(biz, ctx)`.

## 9. UI (Biz tab, see `specs/ui.md`)

- **No business:** a "Start a business" card listing types with startup estimates and the checklist from §1 (premises ✓, registered ✓, equipment ✓).
- **Business running:**
  - **Header:** name, OPEN/CLOSED, today's served/lost/revenue.
  - **Sections:** Prices (± steppers per product), Stock & supplies (with order buttons per wholesaler), Hours (open/close steppers), Satisfaction breakdown (text bars), Staff (cards + hire list), Competitors.
  - The premises sheet in the City shows its equipment and free floor (same furnishing model as a home: buy equipment, it fits by total floor area — no Build mode).
  - The Money tab shows the business P&L (today plus last 14 days as stacked rows, no wide tables).

## 10. Balance targets (check with a headless 60-day run)

- Coffee kiosk at `kiosk_park`, owner alone, default prices: profit €20–60/day. Survives 60 days without debt.
- Street food at `shop_corner` with one hire: €40–120/day.
- High street rent without enough serving capacity should lose money. That is intended pressure.
