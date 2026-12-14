// Checks design/data for broken ids and references. Run: node design/validate.mjs
// Exit code 1 on errors. Warnings (live item depending on planned data) don't fail.
import { readFile, readdir } from "node:fs/promises";
const dir = new URL("./data/", import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith(".json"));
const db = {};
for (const f of files) db[f.replace(".json", "")] = JSON.parse(await readFile(new URL(f, dir), "utf8"));
const errors = [], warnings = [];
const ids = name => new Map((db[name]?.items ?? []).map(x => [x.id, x]));
for (const [name, d] of Object.entries(db)) {
  const seen = new Set();
  for (const x of d.items ?? []) {
    if (!x.id) errors.push(`${name}: item without id`);
    if (seen.has(x.id)) errors.push(`${name}: duplicate id ${x.id}`);
    seen.add(x.id);
    if (x.status && !["live", "planned"].includes(x.status)) errors.push(`${name}.${x.id}: bad status ${x.status}`);
  }
}
const skills = ids("skills"), needs = ids("needs"), quals = ids("qualifications"), locs = ids("locations"),
  courses = ids("courses"), traits = ids("traits"), furniture = ids("furniture");
const hoods = new Set((db.locations.neighbourhoods ?? []).map(n => n.id));
const ref = (map, id, where, owner) => {
  const t = map.get(id);
  if (!t) return errors.push(`${where}: unknown id "${id}"`);
  if (owner?.status === "live" && t.status === "planned") warnings.push(`${where}: live item uses planned "${id}"`);
};
const req = (r, where, owner) => {
  if (!r) return;
  if (r.skill) ref(skills, r.skill, where, owner);
  if (r.qual) ref(quals, r.qual, where, owner);
  for (const a of [...(r.anyOf ?? []), ...(r.all ?? [])]) req(a, where, owner);
  if (r.tenure && (!(r.tenure.hours > 0) || (r.tenure.tier && !["supervisor", "manager", "director"].includes(r.tenure.tier)))) errors.push(`${where}: bad tenure ${JSON.stringify(r.tenure)}`);
};
for (const s of skills.values()) { if (s.parent) ref(skills, s.parent, `skills.${s.id}.parent`); for (const r of s.requires ?? []) ref(skills, r, `skills.${s.id}.requires`); }
for (const t of traits.values()) {
  for (const k of [...Object.keys(t.startingSkills ?? {}), ...Object.keys(t.skillLearning ?? {})]) ref(skills, k, `traits.${t.id}`, t);
  const nc = t.needChanges ?? {};
  for (const k of [...(nc.add ?? []), ...(nc.remove ?? []), ...Object.keys(nc.replace ?? {}), ...Object.values(nc.replace ?? {})]) ref(needs, k, `traits.${t.id}.needChanges`, t);
  for (const c of t.conflicts ?? []) ref(traits, c, `traits.${t.id}.conflicts`);
}
for (const q of quals.values()) for (const k of Object.keys(q.sets)) ref(skills, k, `qualifications.${q.id}.sets`, q);
for (const c of courses.values()) {
  ref(locs, c.provider, `courses.${c.id}.provider`, c); ref(quals, c.grants, `courses.${c.id}.grants`, c);
  for (const k of Object.keys(c.skillXp)) ref(skills, k, `courses.${c.id}.skillXp`, c);
  req(c.requires, `courses.${c.id}.requires`, c);
}
for (const j of ids("jobs").values()) {
  if (j.employer) ref(locs, j.employer, `jobs.${j.id}.employer`, j);
  if (!['unskilled', 'skilled', 'professional'].includes(j.family)) errors.push(`jobs.${j.id}: bad family ${j.family}`);
  req(j.requires, `jobs.${j.id}.requires`, j);
  for (const k of Object.keys(j.skillXp)) ref(skills, k, `jobs.${j.id}.skillXp`, j);
}
for (const l of locs.values()) if (!hoods.has(l.neighbourhood)) errors.push(`locations.${l.id}: unknown neighbourhood ${l.neighbourhood}`);
const roomIds = new Set(["studio", "workspace", "meeting", "bathroom", "shopfloor", "backroom"]);
for (const h of ids("homes").values()) {
  if (!hoods.has(h.neighbourhood)) errors.push(`homes.${h.id}: unknown neighbourhood`);
  ref(locs, h.agent, `homes.${h.id}.agent`, h);
  const sum = h.rooms.reduce((a, r) => a + r.floorSize, 0);
  if (Math.abs(sum - h.floorSize) > 0.01) errors.push(`homes.${h.id}: rooms sum ${sum} != floorSize ${h.floorSize}`);
  h.rooms.forEach(r => roomIds.add(r.id));
}
for (const f of furniture.values()) for (const r of f.rooms) if (!roomIds.has(r)) errors.push(`furniture.${f.id}: room "${r}" not used by any home`);
for (const a of ids("activities").values()) for (const v of a.variants) for (const k of Object.keys(v.effects)) ref(needs, k, `activities.${a.id}.${v.id}`, a);
for (const b of ids("banks").values()) { ref(locs, b.location, `banks.${b.id}.location`, b); for (const p of b.products) req(p.requires, `banks.${b.id}.${p.id}`, b); }
for (const b of ids("businesses").values()) {
  for (const e of b.requiredEquipment) ref(furniture, e, `businesses.${b.id}.requiredEquipment`, b);
  if (b.licence) ref(quals, b.licence, `businesses.${b.id}.licence`, b);
  for (const k of Object.values(b.skills)) ref(skills, k, `businesses.${b.id}.skills`, b);
  if (b.demandCurve.length !== 24) errors.push(`businesses.${b.id}: demandCurve must have 24 values`);
}
for (const p of ids("premises").values()) {
  if (!hoods.has(p.neighbourhood)) errors.push(`premises.${p.id}: unknown neighbourhood`);
  ref(locs, p.agent, `premises.${p.id}.agent`, p);
  const sum = p.rooms.reduce((a, r) => a + r.floorSize, 0);
  if (Math.abs(sum - p.floorSize) > 0.01) errors.push(`premises.${p.id}: rooms sum ${sum} != floorSize ${p.floorSize}`);
}
const kinds = new Set([...ids("premises").values()].map(p => p.kind));
for (const b of ids("businesses").values()) for (const k of b.premisesKinds) if (!kinds.has(k)) errors.push(`businesses.${b.id}: no premises of kind ${k}`);
// Economy (specs/economy.md)
const markets = ids("markets"), btypes = ids("building_types"), jobIds = ids("jobs");
// positions.json: size tiers + management posts per field (specs/positions.md)
const P = db.positions ?? {}, sizeIds = new Set((P.sizes ?? []).map(z => z.id));
const cats = new Set([...btypes.values()].filter(b => b.firm).map(b => b.category));
for (const [cat, zs] of Object.entries(P.defaultSizes ?? {})) { if (!cats.has(cat)) errors.push(`positions.defaultSizes: unknown category ${cat}`); for (const z of zs) if (!sizeIds.has(z)) errors.push(`positions.defaultSizes.${cat}: unknown size ${z}`); }
for (const cat of cats) if (!P.fields?.[cat]) errors.push(`positions.fields: missing category ${cat}`);
for (const [cat, f] of Object.entries(P.fields ?? {})) for (const tier of ["supervisor", "manager", "director"]) {
  const t = f[tier]; if (!t) { errors.push(`positions.fields.${cat}: missing ${tier}`); continue; }
  const j = jobIds.get(t.job); if (!j) errors.push(`positions.fields.${cat}.${tier}: unknown job ${t.job}`); else if (j.tier !== tier) errors.push(`positions.fields.${cat}.${tier}: job ${t.job} has tier ${j.tier}`);
  if (!t.title) errors.push(`positions.fields.${cat}.${tier}: no title`);
  req(t.requires, `positions.fields.${cat}.${tier}.requires`);
}
for (const l of locs.values()) if (l.firmSize && !sizeIds.has(l.firmSize)) errors.push(`locations.${l.id}.firmSize: unknown size ${l.firmSize}`);
for (const m of markets.values()) {
  if (!["consumer", "input", "export"].includes(m.kind)) errors.push(`markets.${m.id}: bad kind ${m.kind}`);
  for (const k of Object.keys(m.inputs ?? {})) { const t = markets.get(k); if (!t) errors.push(`markets.${m.id}.inputs: unknown market ${k}`); else if (t.kind !== "input") errors.push(`markets.${m.id}.inputs: ${k} is not an input market`); }
  if (m.demandCurve && !db.markets.demandCurves?.[m.demandCurve]) errors.push(`markets.${m.id}: unknown demandCurve ${m.demandCurve}`);
}
for (const [k, c] of Object.entries(db.markets?.demandCurves ?? {})) if (c.length !== 24) errors.push(`markets.demandCurves.${k}: needs 24 values`);
for (const b of btypes.values()) {
  const f = b.firm; if (!f) continue;
  if (!["seller", "reseller", "producer", "institution"].includes(f.kind)) errors.push(`building_types.${b.id}.firm: bad kind ${f.kind}`);
  if (f.sizes) for (const z of f.sizes) if (!sizeIds.has(z)) errors.push(`building_types.${b.id}.firm.sizes: unknown size ${z}`);
  if (!(f.sizes ?? db.positions?.defaultSizes?.[b.category])) errors.push(`building_types.${b.id}: no size tiers for category ${b.category}`);
  for (const [j, r] of Object.entries(f.staff)) { if (jobIds.get(j)?.tier) errors.push(`building_types.${b.id}.firm.staff: ${j} is a management post (comes from positions.json)`); if (!jobIds.has(j)) errors.push(`building_types.${b.id}.firm.staff: unknown job ${j}`); if (r.length !== 2 || r[0] > r[1]) errors.push(`building_types.${b.id}.firm.staff.${j}: bad range`); }
  for (const s of [...(f.sells ?? []), ...(f.produces ?? []), ...(f.producesOneOf ?? [])]) if (!markets.has(s.market)) errors.push(`building_types.${b.id}.firm: unknown market ${s.market}`);
  if (f.kind !== "institution" && !(f.sells?.length || f.produces?.length || f.producesOneOf?.length)) errors.push(`building_types.${b.id}.firm: ${f.kind} sells nothing`);
}
for (const l of locs.values()) if (l.buildingType && !btypes.has(l.buildingType)) errors.push(`locations.${l.id}: unknown buildingType ${l.buildingType}`);
for (const b of ids("businesses").values()) for (const p of b.products) if (!markets.has(p.market)) errors.push(`businesses.${b.id}.${p.id}: unknown market ${p.market}`);
const districtIds = new Set([...ids("districts").keys()]);
for (const e of ids("economy").values()) for (const k of Object.keys(e.population)) if (!districtIds.has(k)) errors.push(`economy.${e.id}.population: unknown district ${k}`);
// every consumer/input market needs at least one seller, or an import price
for (const m of markets.values()) {
  const sold = [...btypes.values()].some(b => [...(b.firm?.sells ?? []), ...(b.firm?.produces ?? []), ...(b.firm?.producesOneOf ?? [])].some(s => s.market === m.id)) || [...ids("businesses").values()].some(b => b.products.some(p => p.market === m.id));
  if (!sold && !m.importPrice) warnings.push(`markets.${m.id}: nobody sells it`);
}
// Dashboard tiles (specs/dashboard.md)
if (db.tiles) {
  const T = db.tiles, tiles = ids("tiles");
  for (const t of tiles.values()) {
    for (const z of t.sizes) if (!T.sizes[z]) errors.push(`tiles.${t.id}: unknown size ${z}`);
    if (!t.sizes.includes(t.defaultSize)) errors.push(`tiles.${t.id}: defaultSize not in sizes`);
    if (t.requires && !T.requires[t.requires]) errors.push(`tiles.${t.id}: unknown requires ${t.requires}`);
    if (t.status === "live" && t.requires) errors.push(`tiles.${t.id}: live tile cannot have requires`);
    for (const z of Object.keys(t.shows ?? {})) if (!t.sizes.includes(z)) errors.push(`tiles.${t.id}.shows: size ${z} not allowed`);
  }
  for (const [id, z] of T.defaultLayout) { const t = tiles.get(id); if (!t) errors.push(`tiles.defaultLayout: unknown tile ${id}`); else { if (!t.sizes.includes(z)) errors.push(`tiles.defaultLayout: ${id} can't be ${z}`); if (t.status !== "live") errors.push(`tiles.defaultLayout: ${id} is not live`); } }
}
// Routine: where activities happen (specs/routine.md)
const serviceIds = new Set([...ids("building_types").values()].flatMap(b => b.services ?? []));
const atOk = (x, where) => {
  if (["home", "employer", "enrolled", "premises"].includes(x)) return;
  if (x === "remote") return;
  if (x.startsWith("service:")) { if (!serviceIds.has(x.slice(8))) errors.push(`${where}: no building offers service ${x.slice(8)}`); return; }
  errors.push(`${where}: bad place selector ${x}`);
};
for (const a of ids("activities").values()) {
  if (!a.at?.length) errors.push(`activities.${a.id}: missing at`);
  for (const x of a.at ?? []) atOk(x, `activities.${a.id}.at`);
  for (const v of a.variants) for (const x of v.at ?? []) { atOk(x, `activities.${a.id}.${v.id}.at`); if (!a.at?.includes(x)) errors.push(`activities.${a.id}.${v.id}.at: ${x} not in activity at`); }
}
// Errands: one-off and repeating routine entries (specs/errands.md)
{
  const acts = ids("activities"), E = ids("errands"), chains = {};
  const triggerIds = new Set(Object.keys(db.errands?.triggers ?? {}));
  for (const e of E.values()) {
    if (!["once", "repeat"].includes(e.mode)) errors.push(`errands.${e.id}: bad mode ${e.mode}`);
    if (!e.at?.length) errors.push(`errands.${e.id}: missing at`);
    for (const x of e.at ?? []) atOk(x, `errands.${e.id}.at`);
    if (e.activityId) { ref(acts, e.activityId, `errands.${e.id}.activityId`, e); const a = acts.get(e.activityId); if (a) for (const x of e.at ?? []) if (x !== "remote" && !a.at.includes(x)) errors.push(`errands.${e.id}.at: ${x} not in activity ${a.id} at`); }
    else if (!(e.minutes > 0)) errors.push(`errands.${e.id}: needs activityId or minutes`);
    if (!(e.defaultPriority >= 1 && e.defaultPriority <= 4)) errors.push(`errands.${e.id}: defaultPriority must be 1-4`);
    if (e.deadlineDays !== undefined && !(e.deadlineDays > 0)) errors.push(`errands.${e.id}: bad deadlineDays`);
    if (e.mode === "repeat") {
      const keys = Object.keys(e.trigger ?? {});
      if (keys.length !== 1) errors.push(`errands.${e.id}: a repeat needs exactly one trigger`);
      for (const k of keys) if (!triggerIds.has(k)) errors.push(`errands.${e.id}.trigger: unknown trigger ${k}`);
      if (e.trigger?.need_below) ref(needs, e.trigger.need_below.need, `errands.${e.id}.trigger.need_below`, e);
    } else if (e.trigger) errors.push(`errands.${e.id}: a one-off cannot have a trigger`);
    for (const a of e.after ?? []) { if (!E.has(a)) errors.push(`errands.${e.id}.after: unknown errand ${a}`); else if (!e.chain || E.get(a).chain !== e.chain) errors.push(`errands.${e.id}.after: ${a} is in another chain`); }
    if (e.chain) { if (!(e.step > 0)) errors.push(`errands.${e.id}: chain step must be > 0`); (chains[e.chain] ??= []).push(e); }
  }
  for (const [c, steps] of Object.entries(chains)) {
    if (!steps.some(e => e.step === 1)) errors.push(`errands: chain ${c} has no step 1`);
    for (const e of steps) for (const a of e.after ?? []) if (!(E.get(a).step < e.step)) errors.push(`errands.${e.id}.after: ${a} is not an earlier step`);
  }
}
for (const w of warnings) console.warn("warn:", w);
for (const e of errors) console.error("ERROR:", e);
console.log(`design data: ${files.length} files, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
