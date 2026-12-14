// Home dashboard: modular tile grid (design/specs/dashboard.md, design/data/tiles.json).
// Kept separate from main.ts: main builds a DashData snapshot and passes navigation callbacks.
import tilesDb from "../../design/data/tiles.json";
import skillsDb from "../../design/data/skills.json";

export type TileSize = "s" | "m" | "w" | "l" | "xl";
export type TileInstance = { uid: string; type: string; size: TileSize; config: Record<string, string | string[]> };
export type DashboardState = { tiles: TileInstance[] };
export type HistoryPoint = { day: number; cash: number; bank: number; mood: number; fulfilment: number; needs: Record<string, number> };

export type DashData = {
  day: number; clock: string;
  now: { title: string; detail: string; progress: number; next: string[] };
  needs: { id: string; label: string; value: number }[];
  mood: number; fulfilment: number; fulfilmentTier: string;
  skills: { id: string; label: string; level: number }[];
  log: string[];
  jobs: { id: string; title: string; employer: string; level: string; hours: number; quota: number }[];
  study: { id: string; title: string; hours: number; quota: number; progress: number }[];
  cash: number; bank: number;
  properties: { id: string; name: string; used: number; total: number; owned: boolean }[];
  pantry: number;
  places: { id: string; name: string; minutes: number; here: boolean }[];
  history: HistoryPoint[];
};
export type DashHost = {
  data: () => DashData;
  state: () => DashboardState;
  save: () => void;
  rerender: () => void;
  go: (link: string, tileType: string) => void;
  sheetChange: (open: boolean) => void;
};

type TileDef = { id: string; label: string; category: string; sizes: TileSize[]; defaultSize: TileSize; status: string; source: string; link: string; requires?: string; config?: Record<string, unknown>; shows?: Record<string, string> };
const catalog = tilesDb.items as TileDef[];
const byId = new Map(catalog.map(t => [t.id, t]));
const requiresText = tilesDb.requires as Record<string, string>;
const categories = [...new Set(catalog.map(t => t.category))];
const negativeSkills = new Set(skillsDb.items.filter(s => (s as { polarity?: string }).polarity === "negative").map(s => s.id));
const habitSkills = new Set(skillsDb.items.filter(s => s.category === "Habits").map(s => s.id));
const MAX_TILES = 24;

let editing = false;
let sheet: null | { kind: "add"; category: string; upcoming: boolean } | { kind: "config"; uid: string } = null;
let undo: { tile: TileInstance; index: number; timer: number } | null = null;
let host: DashHost | null = null;

const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const tone = (v: number) => v < 25 ? "low" : v < 50 ? "mid" : "good";
const eur = (v: number) => `€${Math.round(v).toLocaleString("en-GB")}`;
const bar = (pct: number, cls = tone(pct)) => `<div class="dt-bar"><i class="${cls}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
const moodLabel = (v: number) => v < 25 ? "Miserable" : v < 45 ? "Low" : v < 65 ? "Okay" : v < 82 ? "Content" : "Thriving";

function spark(values: number[], w = 120, h = 18) {
  if (values.length < 2) return "";
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1) * w).toFixed(1)},${(h - 2 - (v - min) / span * (h - 4)).toFixed(1)}`).join(" ");
  const up = values[values.length - 1] >= values[0];
  return `<svg class="dt-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" class="${up ? "up" : "down"}"/></svg>`;
}

/** Saved state: fill default layout for new/old saves, drop unknown tiles, fix sizes. */
export function normaliseDashboard(state: DashboardState | undefined): DashboardState {
  const tiles = (state?.tiles ?? (tilesDb.defaultLayout as [string, TileSize][]).map(([type, size]) => ({ uid: uid(), type, size, config: {} })))
    .filter(t => byId.get(t.type)?.status === "live")
    .map(t => ({ ...t, size: byId.get(t.type)!.sizes.includes(t.size) ? t.size : byId.get(t.type)!.defaultSize, config: t.config ?? {} }));
  return { tiles: tiles.slice(0, MAX_TILES) };
}

/** Daily snapshot for sparklines (keeps 90 days). */
export function pushHistory(history: HistoryPoint[], point: HistoryPoint) {
  if (history.length && history[history.length - 1].day === point.day) history[history.length - 1] = point; else history.push(point);
  while (history.length > 90) history.shift();
}

function configName(t: TileInstance, d: DashData) {
  if (t.type === "need") return d.needs.find(n => n.id === t.config.need)?.label;
  if (t.type === "skill") return d.skills.find(s => s.id === t.config.skill)?.label;
  if (t.type === "job") return d.jobs.find(j => j.id === t.config.job)?.title;
  if (t.type === "floor") return d.properties.find(p => p.id === t.config.property)?.name;
  return undefined;
}

function body(t: TileInstance, d: DashData): string {
  const s = t.size;
  switch (t.type) {
    case "now":
      return `<div class="dt-row"><b class="dt-ellip">${esc(d.now.title)}</b><span>${esc(d.now.detail)}</span></div>${bar(d.now.progress, "good")}${s === "w" ? `<div class="dt-sub dt-ellip">${d.now.next.length ? "Next: " + esc(d.now.next.join(" · ")) : "Nothing queued"}</div>` : ""}`;
    case "needs":
      return `<div class="dt-needs">${d.needs.map(n => `<div><div class="dt-row"><span>${esc(n.label)}</span><b>${Math.round(n.value)}</b></div>${bar(n.value)}${s === "xl" ? spark(d.history.map(h => h.needs[n.id] ?? n.value), 80, 12) : ""}</div>`).join("")}</div>`;
    case "need": {
      const n = d.needs.find(x => x.id === t.config.need) ?? d.needs[0];
      if (!n) return `<div class="dt-sub">No needs</div>`;
      return `<div class="dt-value ${tone(n.value)}">${Math.round(n.value)}</div>${s === "m" ? spark(d.history.map(h => h.needs[n.id] ?? n.value)) : bar(n.value)}`;
    }
    case "mood":
      return `<div class="dt-value dt-word">${moodLabel(d.mood)}</div><div class="dt-sub">${Math.round(d.mood)}</div>${s === "m" ? spark(d.history.map(h => h.mood)) : ""}`;
    case "fulfilment":
      return `<div class="dt-row"><b class="dt-value">${Math.round(d.fulfilment)}%</b><span>${esc(d.fulfilmentTier)}</span></div>${bar(d.fulfilment, "good")}`;
    case "next_up": {
      const list = d.now.next.slice(0, s === "l" ? 5 : 2);
      return list.length ? list.map((x, i) => `<div class="dt-row"><span class="dt-ellip">${i + 1}. ${esc(x)}</span></div>`).join("") : `<div class="dt-sub">Nothing needs doing</div>`;
    }
    case "skills_top": {
      const top = [...d.skills].filter(x => !negativeSkills.has(x.id)).sort((a, b) => b.level - a.level).slice(0, s === "l" ? 5 : 3);
      return top.map(x => `<div class="dt-row"><span class="dt-ellip">${esc(x.label)}</span><b>${Math.round(x.level)}</b></div>${s === "l" ? bar(x.level, "good") : ""}`).join("");
    }
    case "skill": {
      const k = d.skills.find(x => x.id === t.config.skill) ?? d.skills[0];
      if (!k) return "";
      return `<div class="dt-value ${negativeSkills.has(k.id) ? "neg" : ""}">${Math.round(k.level)}</div>${bar(k.level, negativeSkills.has(k.id) ? "low" : "good")}`;
    }
    case "habits": {
      const list = d.skills.filter(x => habitSkills.has(x.id));
      return list.length ? list.map(x => `<div class="dt-row ${negativeSkills.has(x.id) ? "neg" : ""}"><span class="dt-ellip">${esc(x.label)}</span><b>${Math.round(x.level)}</b></div>`).join("") : `<div class="dt-sub">No habits tracked yet</div>`;
    }
    case "log":
      return d.log.slice(0, s === "xl" ? 10 : 4).map(l => `<div class="dt-log dt-ellip">${esc(l)}</div>`).join("") || `<div class="dt-sub">Nothing yet</div>`;
    case "commitments": {
      // Work and study are the same kind of thing: a place you owe hours to.
      const rows = [...d.jobs.map(j => ({ title: j.title, hours: j.hours, quota: j.quota, per: "week", extra: j.level })),
                    ...d.study.map(c => ({ title: c.title, hours: c.hours, quota: c.quota, per: "month", extra: `${Math.round(c.progress)}% of course` }))];
      if (!rows.length) return `<div class="dt-sub">No job or course yet. Tap to find one.</div>`;
      if (s === "m") { const h = rows.reduce((a, r) => a + r.hours, 0), q = rows.reduce((a, r) => a + r.quota, 0); return `<div class="dt-value">${h.toFixed(0)}<small> / ${q} h</small></div>${bar(q ? h / q * 100 : 0)}`; }
      const cap = s === "w" ? 2 : 4, shown = rows.slice(0, cap), hidden = rows.length - shown.length;
      return shown.map(r => `<div class="dt-row"><span class="dt-ellip">${esc(r.title)}${s === "l" && r.extra ? ` · ${esc(r.extra)}` : ""}</span><span>${r.hours.toFixed(0)} / ${r.quota} h<small> /${r.per === "week" ? "wk" : "mo"}</small></span></div>${bar(r.quota ? r.hours / r.quota * 100 : 0)}`).join("") + (hidden > 0 ? `<div class="dt-sub">+${hidden} more</div>` : "");
    }
    case "work_week": {
      if (!d.jobs.length) return `<div class="dt-sub">No job yet. Tap to find one.</div>`;
      const tot = d.jobs.reduce((a, j) => a + j.hours, 0), quota = d.jobs.reduce((a, j) => a + j.quota, 0);
      if (s === "m") return `<div class="dt-value">${tot.toFixed(0)}<small> / ${quota} h</small></div>${bar(quota ? tot / quota * 100 : 0)}`;
      return d.jobs.map(j => `<div class="dt-row"><span class="dt-ellip">${esc(j.title)}${s === "l" ? ` · ${esc(j.level)}` : ""}</span><span>${j.hours.toFixed(0)} / ${j.quota} h</span></div>${bar(j.quota ? j.hours / j.quota * 100 : 0)}`).join("");
    }
    case "job": {
      const j = d.jobs.find(x => x.id === t.config.job) ?? d.jobs[0];
      if (!j) return `<div class="dt-sub">No job</div>`;
      return `<div class="dt-row"><span class="dt-ellip">${esc(j.employer)}</span><b>${j.hours.toFixed(0)} / ${j.quota} h</b></div>${bar(j.quota ? j.hours / j.quota * 100 : 0)}`;
    }
    case "study_month": {
      if (!d.study.length) return `<div class="dt-sub">Not enrolled. Tap to pick a course.</div>`;
      if (s === "m") { const h = d.study.reduce((a, c) => a + c.hours, 0), q = d.study.reduce((a, c) => a + c.quota, 0); return `<div class="dt-value">${h.toFixed(0)}<small> / ${q} h</small></div>${bar(q ? h / q * 100 : 0)}`; }
      return d.study.map(c => `<div class="dt-row"><span class="dt-ellip">${esc(c.title)}</span><span>${c.hours.toFixed(0)} / ${c.quota} h</span></div>${bar(c.quota ? c.hours / c.quota * 100 : 0)}${s === "l" ? `<div class="dt-sub">${Math.round(c.progress)}% of course</div>` : ""}`).join("");
    }
    case "wallet":
      return `<div class="dt-value dt-money">${eur(d.cash)}</div>${s === "m" ? spark(d.history.map(h => h.cash)) : ""}`;
    case "bank":
      return `<div class="dt-value">${eur(d.bank)}</div>${s === "m" ? spark(d.history.map(h => h.bank)) : ""}`;
    case "properties":
      if (s === "m") { const p = d.properties[0]; return p ? `<div class="dt-value dt-word dt-ellip">${esc(p.name)}</div><div class="dt-sub">${d.properties.length > 1 ? `+${d.properties.length - 1} more · ` : ""}${p.used.toFixed(0)} / ${p.total} m² used</div>` : `<div class="dt-sub">No property</div>`; }
      return d.properties.map(p => `<div class="dt-row"><span class="dt-ellip">${esc(p.name)}</span><span>${p.owned ? "Owned" : "Rented"}</span></div>${bar(p.used / p.total * 100, "good")}`).join("");
    case "floor": {
      const p = d.properties.find(x => x.id === t.config.property) ?? d.properties[0];
      if (!p) return "";
      return `<div class="dt-value">${p.used.toFixed(0)}<small> / ${p.total} m²</small></div>${bar(p.used / p.total * 100, "good")}`;
    }
    case "pantry":
      return `<div class="dt-value ${d.pantry < 3 ? "low" : ""}">${d.pantry}</div><div class="dt-sub">portions</div>`;
    case "quick_travel": {
      const ids = (t.config.places as string[] | undefined)?.length ? t.config.places as string[] : ["home", "market", "college", "cafe"];
      const places = ids.map(id => d.places.find(p => p.id === id)).filter(Boolean).slice(0, s === "l" ? 6 : 4) as DashData["places"];
      return `<div class="dt-places">${places.map(p => `<button data-dash-go="city:${p.id}"><span class="dt-ellip">${esc(p.name)}</span><small>${p.here ? "Here" : `${p.minutes} min`}</small></button>`).join("")}</div>`;
    }
  }
  return `<div class="dt-sub">Coming soon</div>`;
}

function tileHtml(t: TileInstance, d: DashData, i: number, n: number) {
  const def = byId.get(t.type)!;
  const label = configName(t, d) ?? def.label;
  const ctl = editing ? `<div class="dt-ctl">${def.sizes.length > 1 ? `<button data-dash-size="${t.uid}" aria-label="Change size">⤡</button>` : ""}<button data-dash-config="${t.uid}" aria-label="Options">⚙</button><button data-dash-remove="${t.uid}" aria-label="Remove">✕</button></div>` : "";
  return `<article class="dash-tile dt-${t.size}" data-uid="${t.uid}" data-type="${t.type}" ${editing ? `data-index="${i}" aria-posinset="${i + 1}" aria-setsize="${n}"` : `role="button" tabindex="0"`}><small class="dt-label">${esc(label)}</small><div class="dt-body">${body(t, d)}</div>${ctl}</article>`;
}

function sheetHtml(d: DashData): string {
  if (!sheet) return "";
  const head = (title: string) => `<div class="sheet-handle" aria-hidden="true"></div><div class="dash-sheet-head"><h2>${title}</h2><button class="sheet-close" data-dash-close aria-label="Close">✕</button></div>`;
  if (sheet.kind === "add") {
    const st = host!.state(); const full = st.tiles.length >= MAX_TILES;
    const list = catalog.filter(t => t.category === (sheet as { category: string }).category && (t.status === "live" || (sheet as { upcoming: boolean }).upcoming));
    return `<div class="dash-backdrop" data-dash-close></div><section class="dash-sheet" role="dialog" aria-label="Add tile">${head("Add tile")}
      <div class="dash-chips">${categories.map(c => `<button data-dash-cat="${c}" class="${(sheet as { category: string }).category === c ? "on" : ""}">${c}</button>`).join("")}</div>
      <label class="dash-toggle"><input type="checkbox" data-dash-upcoming ${sheet.upcoming ? "checked" : ""}> Show upcoming tiles</label>
      ${full ? `<p class="dt-sub">Dashboard is full (${MAX_TILES} tiles). Remove one first.</p>` : ""}
      <div class="dash-catalog">${list.map(t => t.status === "live"
        ? `<button class="dash-item" data-dash-add="${t.id}" ${full ? "disabled" : ""}><span><b>${esc(t.label)}</b><small>${esc(t.source)}</small></span><em>${t.sizes.map(z => z.toUpperCase()).join(" · ")}</em></button>`
        : `<div class="dash-item dim"><span><b>${esc(t.label)}</b><small>Unlocks with: ${esc(requiresText[t.requires ?? ""] ?? "a later update")}</small></span><em>${t.sizes.map(z => z.toUpperCase()).join(" · ")}</em></div>`).join("") || `<p class="dt-sub">No tiles here yet.</p>`}</div></section>`;
  }
  const st = host!.state(); const i = st.tiles.findIndex(x => x.uid === (sheet as { uid: string }).uid); const t = st.tiles[i];
  if (!t) return "";
  const def = byId.get(t.type)!;
  let opts = "";
  const choice = (key: string, items: { id: string; label: string }[]) => `<div class="dash-opts">${items.map(o => `<button data-dash-set="${key}" data-value="${o.id}" class="${t.config[key] === o.id ? "on" : ""}">${esc(o.label)}</button>`).join("")}</div>`;
  if (t.type === "need") opts = choice("need", d.needs);
  if (t.type === "skill") opts = choice("skill", d.skills.map(s => ({ id: s.id, label: s.label })));
  if (t.type === "job") opts = d.jobs.length ? choice("job", d.jobs.map(j => ({ id: j.id, label: j.title }))) : `<p class="dt-sub">Get a job first.</p>`;
  if (t.type === "floor") opts = choice("property", d.properties.map(p => ({ id: p.id, label: p.name })));
  if (t.type === "quick_travel") {
    const sel = (t.config.places as string[] | undefined) ?? ["home", "market", "college", "cafe"];
    opts = `<p class="dt-sub">Pick up to 4 places (${sel.length}/4)</p><div class="dash-opts">${d.places.map(p => `<button data-dash-place="${p.id}" class="${sel.includes(p.id) ? "on" : ""}">${esc(p.name)}</button>`).join("")}</div>`;
  }
  return `<div class="dash-backdrop" data-dash-close></div><section class="dash-sheet" role="dialog" aria-label="${esc(def.label)} options">${head(esc(def.label))}
    ${opts}
    <div class="dash-sheet-row"><span>Size</span><div class="dash-opts">${def.sizes.map(z => `<button data-dash-setsize="${z}" class="${t.size === z ? "on" : ""}">${z.toUpperCase()}</button>`).join("")}</div></div>
    <div class="dash-sheet-row"><span>Position ${i + 1} of ${st.tiles.length}</span><div class="dash-opts"><button data-dash-move="-1" ${i === 0 ? "disabled" : ""}>Move up</button><button data-dash-move="1" ${i === st.tiles.length - 1 ? "disabled" : ""}>Move down</button></div></div></section>`;
}

export function dashboardPage(h: DashHost): string {
  host = h;
  const d = h.data(); const tiles = h.state().tiles;
  return `<section class="dash ${editing ? "is-editing" : ""}">
    <div class="dash-head"><h1>${editing ? "Editing home" : "Home"}</h1><div class="dash-head-actions">${editing ? `<button class="dash-btn" data-dash-reset>Reset</button><button class="dash-btn primary" data-dash-edit>Done</button>` : `<button class="dash-btn" data-dash-edit>Edit</button>`}</div></div>
    <div class="dash-grid">${tiles.map((t, i) => tileHtml(t, d, i, tiles.length)).join("")}${editing ? `<button class="dash-add dt-m" data-dash-open-add>+ Add tile</button>` : ""}</div>
    ${!tiles.length && !editing ? `<p class="dt-sub dash-empty">Your dashboard is empty. Tap Edit to add tiles.</p>` : ""}
    ${undo ? `<div class="dash-toast">Tile removed <button data-dash-undo>Undo</button></div>` : ""}
    ${sheetHtml(d)}
  </section>`;
}

/** Called every tick from renderLive: refresh tile bodies only (no re-layout). */
export function updateDashboardLive(root: HTMLElement) {
  if (!host || sheet || dragging) return;
  const d = host.data(); const tiles = host.state().tiles;
  root.querySelectorAll<HTMLElement>(".dash-tile[data-uid]").forEach(el => {
    const t = tiles.find(x => x.uid === el.dataset.uid); const b = el.querySelector(".dt-body");
    if (t && b) { const html = body(t, d); if (b.innerHTML !== html) b.innerHTML = html; }
  });
}

function openSheet(next: typeof sheet) {
  if (!sheet) {
    if (!history.state?.dashSheet) history.pushState({ dashSheet: true }, "");
    host!.sheetChange(true);
  }
  sheet = next; host!.rerender();
}
function closeSheet() {
  if (!sheet) return;
  if (history.state?.dashSheet) history.back(); else { sheet = null; host!.sheetChange(false); host!.rerender(); }
}
window.addEventListener("popstate", () => { if (sheet) { sheet = null; host?.sheetChange(false); host?.rerender(); } });
window.addEventListener("keydown", e => { if (e.key === "Escape" && sheet) closeSheet(); });
/** Leaving the page: drop transient UI state. */
export function leaveDashboard() {
  if (sheet) { if (history.state?.dashSheet) history.replaceState(null, ""); host?.sheetChange(false); }
  sheet = null; editing = false;
}

let dragging: { uid: string; el: HTMLElement } | null = null;

export function bindDashboard(root: HTMLElement) {
  const h = host; if (!h) return;
  const st = h.state();
  const commit = () => { h.save(); h.rerender(); };
  const on = (sel: string, fn: (el: HTMLElement, e: Event) => void) => root.querySelectorAll<HTMLElement>(sel).forEach(el => el.addEventListener("click", e => { e.stopPropagation(); fn(el, e); }));
  on("[data-dash-edit]", () => { editing = !editing; h.rerender(); });
  on("[data-dash-reset]", () => { if (confirm("Reset the dashboard to the default tiles?")) { st.tiles = normaliseDashboard(undefined).tiles; commit(); } });
  on("[data-dash-open-add]", () => openSheet({ kind: "add", category: categories[0], upcoming: true }));
  on("[data-dash-close]", () => closeSheet());
  on("[data-dash-cat]", el => { if (sheet?.kind === "add") { sheet.category = el.dataset.dashCat!; h.rerender(); } });
  root.querySelector<HTMLInputElement>("[data-dash-upcoming]")?.addEventListener("change", e => { if (sheet?.kind === "add") { sheet.upcoming = (e.target as HTMLInputElement).checked; h.rerender(); } });
  on("[data-dash-add]", el => {
    const def = byId.get(el.dataset.dashAdd!); if (!def || st.tiles.length >= MAX_TILES) return;
    const t: TileInstance = { uid: uid(), type: def.id, size: def.defaultSize, config: {} };
    st.tiles.push(t); h.save();
    if (def.config) sheet = { kind: "config", uid: t.uid }; else closeSheet();
    h.rerender();
  });
  on("[data-dash-size]", el => { const t = st.tiles.find(x => x.uid === el.dataset.dashSize); if (!t) return; const sizes = byId.get(t.type)!.sizes; t.size = sizes[(sizes.indexOf(t.size) + 1) % sizes.length]; commit(); });
  on("[data-dash-config]", el => openSheet({ kind: "config", uid: el.dataset.dashConfig! }));
  on("[data-dash-remove]", el => {
    const i = st.tiles.findIndex(x => x.uid === el.dataset.dashRemove); if (i < 0) return;
    if (undo) clearTimeout(undo.timer);
    undo = { tile: st.tiles[i], index: i, timer: window.setTimeout(() => { undo = null; h.rerender(); }, 5000) };
    st.tiles.splice(i, 1); commit();
  });
  on("[data-dash-undo]", () => { if (!undo) return; clearTimeout(undo.timer); st.tiles.splice(Math.min(undo.index, st.tiles.length), 0, undo.tile); undo = null; commit(); });
  const cfgTile = () => sheet?.kind === "config" ? st.tiles.find(x => x.uid === (sheet as { uid: string }).uid) : undefined;
  on("[data-dash-set]", el => { const t = cfgTile(); if (t) { t.config[el.dataset.dashSet!] = el.dataset.value!; commit(); } });
  on("[data-dash-setsize]", el => { const t = cfgTile(); if (t) { t.size = el.dataset.dashSetsize as TileSize; commit(); } });
  on("[data-dash-place]", el => {
    const t = cfgTile(); if (!t) return;
    const cur = [...((t.config.places as string[] | undefined) ?? ["home", "market", "college", "cafe"])]; const id = el.dataset.dashPlace!;
    t.config.places = cur.includes(id) ? cur.filter(x => x !== id) : cur.length < 4 ? [...cur, id] : cur; commit();
  });
  on("[data-dash-move]", el => { const t = cfgTile(); if (!t) return; const i = st.tiles.indexOf(t), j = i + Number(el.dataset.dashMove); if (j < 0 || j >= st.tiles.length) return; st.tiles.splice(i, 1); st.tiles.splice(j, 0, t); commit(); });
  on("[data-dash-go]", el => h.go(el.dataset.dashGo!, "quick_travel"));

  root.querySelectorAll<HTMLElement>(".dash-tile").forEach(el => {
    const t = st.tiles.find(x => x.uid === el.dataset.uid); if (!t) return;
    if (!editing) {
      const open = () => h.go(byId.get(t.type)!.link, t.type);
      el.addEventListener("click", open);
      el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      return;
    }
    // Long-press (300 ms) then drag to reorder; a quick swipe keeps scrolling the page.
    let timer = 0, start = { x: 0, y: 0 };
    el.addEventListener("pointerdown", e => {
      if ((e.target as HTMLElement).closest("button")) return;
      start = { x: e.clientX, y: e.clientY };
      timer = window.setTimeout(() => { dragging = { uid: t.uid, el }; el.classList.add("is-dragging"); el.setPointerCapture(e.pointerId); navigator.vibrate?.(15); }, 300);
    });
    el.addEventListener("pointermove", e => {
      if (!dragging) { if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) clearTimeout(timer); return; }
      e.preventDefault();
      const over = document.elementsFromPoint(e.clientX, e.clientY).find(x => x !== el && (x as HTMLElement).dataset?.uid) as HTMLElement | undefined;
      if (!over) return;
      const from = st.tiles.findIndex(x => x.uid === dragging!.uid), to = st.tiles.findIndex(x => x.uid === over.dataset.uid);
      if (from < 0 || to < 0 || from === to) return;
      const [moved] = st.tiles.splice(from, 1); st.tiles.splice(to, 0, moved);
      // Move the DOM node directly so the pointer capture survives; persist on release.
      const grid = el.parentElement!; const ref = from < to ? over.nextSibling : over; grid.insertBefore(el, ref);
    });
    const end = () => { clearTimeout(timer); if (dragging) { el.classList.remove("is-dragging"); dragging = null; commit(); } };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("contextmenu", e => e.preventDefault());
    // Once a drag has started (finger held still 300 ms), stop the page from scrolling under it.
    el.addEventListener("touchmove", e => { if (dragging) e.preventDefault(); }, { passive: false });
  });
}
