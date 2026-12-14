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
  for (const a of r.anyOf ?? []) req(a, where, owner);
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
  ref(locs, j.employer, `jobs.${j.id}.employer`, j); req(j.requires, `jobs.${j.id}.requires`, j);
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
for (const w of warnings) console.warn("warn:", w);
for (const e of errors) console.error("ERROR:", e);
console.log(`design data: ${files.length} files, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
