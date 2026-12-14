// Routine: priorities live on places (design/specs/routine.md).
// Pure logic: no DOM, no game globals. main.ts supplies a RoutineContext snapshot.
import activitiesDb from "../../design/data/activities.json";
import buildingTypesDb from "../../design/data/building_types.json";
import locationsDb from "../../design/data/locations.json";

export type RoutinePriority = 1 | 2 | 3 | 4;
export type RoutineEntry = { id: string; activityId: string; placeId: string; ref?: string; priority: RoutinePriority; variantId: string };
export type RoutineActivity = { id: string; name: string; priority: number; selectedVariant: string; at: string[]; variants: { id: string; at?: string[] }[] };
export type RoutineContext = {
  homeId: string;
  employments: { jobId: string; employerId: string }[];
  enrolments: { courseId: string; providerId: string }[];
  premises: string[];
  /** Places that exist and are visible to the player. */
  placeIds: string[];
  homeMoveAvailable?: boolean;
};
export type PlaceSlot = { placeId: string; ref?: string; selector: string };

const activities = [...(activitiesDb.items as unknown as (RoutineActivity & { status: string })[]), { id:"move_house", name:"Move house", category:"Housing", priority:1, selectedVariant:"movers", status:"live", at:["home"], variants:[{id:"movers",label:"Hire movers",minutes:120,cost:180,effects:{}},{id:"diy",label:"DIY",minutes:360,cost:0,effects:{energy:-30,mood:-8}}] }] as (RoutineActivity & { status:string })[];
export const routineActivities = (includePlanned = false): RoutineActivity[] => activities.filter(a => includePlanned || a.status === "live");
const activityById = new Map(activities.map(a => [a.id, a]));

const servicesByType = new Map((buildingTypesDb.items as { id: string; services?: string[] }[]).map(b => [b.id, b.services ?? []]));
const locationInfo = new Map((locationsDb.items as { id: string; buildingType?: string; open?: [number, number] }[]).map(l => [l.id, l]));
/** Services a place offers, via its building type (landmarks: locations.buildingType). */
export function placeServices(placeId: string): string[] {
  const type = locationInfo.get(placeId)?.buildingType;
  return type ? servicesByType.get(type) ?? [] : [];
}
/** Open on the given minute of day? Places without hours are always open. close may be 24 (midnight). */
export function isOpenAt(placeId: string, minuteOfDay: number): boolean {
  const open = locationInfo.get(placeId)?.open;
  if (!open) return true;
  const h = ((minuteOfDay % 1440) + 1440) % 1440 / 60;
  return open[0] <= open[1] ? h >= open[0] && h < open[1] : h >= open[0] || h < open[1];
}

export const entryId = (activityId: string, placeId: string, ref?: string) => `${activityId}@${placeId}${ref ? `#${ref}` : ""}`;

/** Every place (and ref) where an activity can happen for this player right now. */
export function activitySlots(activity: RoutineActivity, ctx: RoutineContext): PlaceSlot[] {
  const visible = new Set(ctx.placeIds);
  const slots: PlaceSlot[] = [];
  if(activity.id==="move_house"&&!ctx.homeMoveAvailable)return [];
  for (const sel of activity.at ?? []) {
    if (sel === "home") slots.push({ placeId: ctx.homeId, selector: sel });
    else if (sel === "employer") for (const e of ctx.employments) slots.push({ placeId: e.employerId, ref: e.jobId, selector: sel });
    else if (sel === "enrolled") for (const e of ctx.enrolments) slots.push({ placeId: e.providerId, ref: e.courseId, selector: sel });
    else if (sel === "premises") for (const p of ctx.premises) slots.push({ placeId: p, selector: sel });
    else if (sel.startsWith("service:")) { const s = sel.slice(8); for (const id of ctx.placeIds) if (placeServices(id).includes(s)) slots.push({ placeId: id, selector: sel }); }
  }
  const seen = new Set<string>();
  return slots.filter(s => (s.placeId === ctx.homeId || visible.has(s.placeId)) && !seen.has(entryId(activity.id, s.placeId, s.ref)) && !!seen.add(entryId(activity.id, s.placeId, s.ref)));
}

/** Rows for a place's "Your routine here" section. */
export function slotsAtPlace(placeId: string, ctx: RoutineContext, includePlanned = false): (PlaceSlot & { activity: RoutineActivity })[] {
  return routineActivities(includePlanned).flatMap(a => activitySlots(a, ctx).filter(s => s.placeId === placeId).map(s => ({ ...s, activity: a })));
}

/** Variants allowed at a slot (variant.at narrows; omitted = anywhere the activity is). */
export function variantsAt(activity: RoutineActivity, slot: PlaceSlot) {
  return activity.variants.filter(v => !v.at || v.at.includes(slot.selector));
}
function pickVariant(activity: RoutineActivity, slot: PlaceSlot, wanted?: string) {
  const allowed = variantsAt(activity, slot);
  return (allowed.find(v => v.id === wanted) ?? allowed.find(v => v.id === activity.selectedVariant) ?? allowed[0])?.id ?? activity.selectedVariant;
}

/** Set (1-4) or clear (0) the priority of an activity at a place. Returns the new list. */
export function setPriority(routine: RoutineEntry[], activityId: string, slot: PlaceSlot, priority: 0 | RoutinePriority, variantId?: string): RoutineEntry[] {
  const id = entryId(activityId, slot.placeId, slot.ref);
  const rest = routine.filter(e => e.id !== id);
  if (!priority) return rest;
  const activity = activityById.get(activityId); if (!activity) return rest;
  const old = routine.find(e => e.id === id);
  return [...rest, { id, activityId, placeId: slot.placeId, ref: slot.ref, priority, variantId: pickVariant(activity, slot, variantId ?? old?.variantId) }];
}

/** New save: home entries from each live activity's default priority. */
export function defaultRoutine(ctx: RoutineContext): RoutineEntry[] {
  let r: RoutineEntry[] = [];
  for (const a of routineActivities()) {
    if (a.priority < 1 || !a.at.includes("home") || (a.id==="move_house"&&!ctx.homeMoveAvailable)) continue;
    r = setPriority(r, a.id, { placeId: ctx.homeId, selector: "home" }, a.priority as RoutinePriority);
  }
  return r;
}

/**
 * Keep automatic entries in line with the player's situation:
 * add work per job (priority 2) and study per course (priority 3), drop entries for
 * jobs/courses/places that no longer exist, and move @home entries after moving house.
 * `previousHomeId`: pass the old home id when the player has just moved.
 */
export function syncRoutine(routine: RoutineEntry[], ctx: RoutineContext, previousHomeId?: string): { routine: RoutineEntry[]; removed: RoutineEntry[] } {
  let r = routine.map(e => previousHomeId && e.placeId === previousHomeId ? { ...e, placeId: ctx.homeId, id: entryId(e.activityId, ctx.homeId, e.ref) } : e);
  const removed: RoutineEntry[] = [];
  r = r.filter(e => {
    const a = activityById.get(e.activityId);
    const ok = !!a && activitySlots(a, ctx).some(s => s.placeId === e.placeId && s.ref === e.ref);
    if (!ok) removed.push(e);
    return ok;
  });
  const work = activityById.get("work"), study = activityById.get("study");
  for (const e of ctx.employments) if (work && !r.some(x => x.activityId === "work" && x.ref === e.jobId)) r = setPriority(r, "work", { placeId: e.employerId, ref: e.jobId, selector: "employer" }, 2);
  for (const e of ctx.enrolments) if (study && !r.some(x => x.activityId === "study" && x.ref === e.courseId)) r = setPriority(r, "study", { placeId: e.providerId, ref: e.courseId, selector: "enrolled" }, 3);
  return { routine: r, removed };
}

/** Old saves: convert per-action priorities (game.actions) into place entries. */
export function migrateRoutine(oldActions: { id: string; priority: number; selectedVariant: string }[], ctx: RoutineContext, travelMinutes: (placeId: string) => number): RoutineEntry[] {
  let r: RoutineEntry[] = [];
  for (const old of oldActions) {
    const a = activityById.get(old.id); if (!a || old.priority < 1) continue;
    const p = Math.min(4, old.priority) as RoutinePriority;
    if (a.id === "work") { for (const e of ctx.employments) r = setPriority(r, "work", { placeId: e.employerId, ref: e.jobId, selector: "employer" }, p, old.selectedVariant); continue; }
    const slots = activitySlots(a, ctx);
    const variantSel = a.variants.find(v => v.id === old.selectedVariant)?.at;
    const fits = slots.filter(s => !variantSel || variantSel.includes(s.selector));
    const home = fits.find(s => s.selector === "home");
    const target = home ?? [...fits].sort((x, y) => travelMinutes(x.placeId) - travelMinutes(y.placeId))[0];
    if (target) r = setPriority(r, a.id, target, p, old.selectedVariant);
  }
  return syncRoutine(r, ctx).routine;
}

/** Pick the best entry: score from main (priority/urgency/routine) minus travel; skips closed places. */
export function chooseEntry(routine: RoutineEntry[], opts: {
  minuteOfDay: number;
  travelMinutes: (placeId: string) => number;
  canDo: (entry: RoutineEntry) => boolean;
  score: (entry: RoutineEntry) => number;
  lastFailedPlace?: string;
}): RoutineEntry | undefined {
  return routine
    .map(e => ({ e, travel: opts.travelMinutes(e.placeId) }))
    .filter(({ e, travel }) => isOpenAt(e.placeId, opts.minuteOfDay + travel) && opts.canDo(e))
    .map(({ e, travel }) => ({ e, s: opts.score(e) - travel * 0.6 - (e.placeId === opts.lastFailedPlace ? 30 : 0), travel }))
    .sort((a, b) => b.s - a.s || a.travel - b.travel || a.e.id.localeCompare(b.e.id))[0]?.e;
}

/** Entries grouped by place for the Do tab: home first, then by best priority. */
export function groupByPlace(routine: RoutineEntry[], homeId: string) {
  const groups = new Map<string, RoutineEntry[]>();
  for (const e of routine) groups.set(e.placeId, [...(groups.get(e.placeId) ?? []), e]);
  return [...groups.entries()]
    .map(([placeId, entries]) => ({ placeId, entries: entries.sort((a, b) => a.priority - b.priority), best: Math.min(...entries.map(e => e.priority)) }))
    .sort((a, b) => (a.placeId === homeId ? -1 : b.placeId === homeId ? 1 : a.best - b.best || a.placeId.localeCompare(b.placeId)));
}
