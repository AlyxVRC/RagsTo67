import "./style.css";

type Priority = 1 | 2 | 3 | 4 | null;
type NeedKey = "hunger" | "energy" | "hygiene" | "mood";
type SkillKey = "discipline" | "accounting" | "cooking" | "fitness" | "business" | "communication";
const skillNames: Record<SkillKey, string> = { discipline: "Discipline", accounting: "Accounting", cooking: "Cooking", fitness: "Fitness", business: "Business", communication: "Communication" };
type Variant = { id: string; label: string; minutes: number; cost: number; effects: Partial<Record<NeedKey, number>>; skill?: number };
type Action = { id: string; name: string; category: string; priority: Priority; variants: Variant[]; selectedVariant: string };
type ActiveActivity = { actionId: string; variantId: string; remaining: number; total: number };
type Game = { day: number; minute: number; cash: number; bank: number; needs: Record<NeedKey, number>; skills: number; skillLevels: Record<SkillKey, number>; running: boolean; speed: number; current: string; active: ActiveActivity | null; courseMinutes: number; diplomaEarned: boolean; log: string[]; actions: Action[] };

const variant = (id: string, label: string, minutes: number, cost: number, effects: Partial<Record<NeedKey, number>>, skill = 0): Variant => ({ id, label, minutes, cost, effects, skill });
const makeActions = (): Action[] => [
  { id: "eat", name: "Eat", category: "Essential needs", priority: 1, selectedVariant: "cheap", variants: [variant("fancy", "Fancy meal", 45, 24, { hunger: 34, mood: 8 }), variant("cheap", "Cheap meal", 30, 8, { hunger: 25 }), variant("takeaway", "Takeaway", 20, 16, { hunger: 20, mood: 3 }), variant("cook", "Cook at home", 55, 5, { hunger: 32, energy: -4 })] },
  { id: "sleep", name: "Sleep", category: "Essential needs", priority: 1, selectedVariant: "full", variants: [variant("full", "Full sleep", 240, 0, { energy: 65, mood: 8 }), variant("nap", "Short nap", 60, 0, { energy: 22 }), variant("rest", "Rest", 30, 0, { energy: 8 })] },
  { id: "shower", name: "Shower", category: "Essential needs", priority: 2, selectedVariant: "normal", variants: [variant("normal", "Full shower", 20, 2, { hygiene: 38, mood: 2 }), variant("quick", "Quick wash", 8, 0, { hygiene: 14 })] },
  { id: "work", name: "Work shift", category: "Work duties", priority: 1, selectedVariant: "normal", variants: [variant("hard", "Maximum effort", 120, 0, { energy: -24, hunger: -14, mood: -5 }, 4), variant("normal", "Normal effort", 120, 0, { energy: -15, hunger: -10 }, 2), variant("easy", "Minimum effort", 120, 0, { energy: -8, hunger: -7 }, 1)] },
  { id: "study", name: "Study diploma", category: "Education", priority: 3, selectedVariant: "normal", variants: [variant("hard", "Study hard", 90, 0, { energy: -22, hunger: -12, mood: -4 }, 8), variant("normal", "Normal study", 60, 0, { energy: -12, hunger: -7 }, 5), variant("light", "Light revision", 35, 0, { energy: -5, hunger: -3 }, 2), variant("minimal", "Minimal effort", 15, 0, { energy: -2, hunger: -1 }, 1)] },
  { id: "workout", name: "Workout", category: "Personal development", priority: 3, selectedVariant: "normal", variants: [variant("hard", "Intense", 60, 5, { energy: -26, hunger: -15, mood: 8 }, 5), variant("normal", "Normal", 40, 3, { energy: -15, hunger: -9, mood: 5 }, 3), variant("light", "Light", 20, 0, { energy: -6, hunger: -4, mood: 2 }, 1)] },
  { id: "movie", name: "Watch a movie", category: "Entertainment", priority: 4, selectedVariant: "cinema", variants: [variant("cinema", "Cinema", 120, 18, { mood: 25, energy: -5 }), variant("home", "Watch at home", 100, 0, { mood: 12, energy: -3 })] }
];
const initial: Game = { day: 1, minute: 8 * 60, cash: 180, bank: 820, needs: { hunger: 72, energy: 82, hygiene: 88, mood: 70 }, skills: 0, skillLevels: { discipline: 8, accounting: 0, cooking: 5, fitness: 10, business: 0, communication: 5 }, running: false, speed: 1, current: "Free time", active: null, courseMinutes: 0, diplomaEarned: false, log: ["You moved into a small apartment. A new day begins."], actions: makeActions() };

let game: Game = load();
let timer: number | undefined;
let lastFrame = 0;
const app = document.querySelector<HTMLDivElement>("#app")!;

function load(): Game {
  try {
    const saved = localStorage.getItem("openlate-save");
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<Game>;
      return { ...structuredClone(initial), ...parsed, actions: parsed.actions?.length ? parsed.actions : makeActions(), speed: parsed.speed ?? 1, active: parsed.active ?? null, courseMinutes: parsed.courseMinutes ?? 0, diplomaEarned: parsed.diplomaEarned ?? false, skillLevels: parsed.skillLevels ?? structuredClone(initial.skillLevels) };
    }
  } catch {}
  return structuredClone(initial);
}
function save() { localStorage.setItem("openlate-save", JSON.stringify(game)); }
function clock(minute: number) { return `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`; }
function clamp(n: number) { return Math.max(0, Math.min(100, n)); }
function selected(a: Action) { return a.variants.find(v => v.id === a.selectedVariant) ?? a.variants[0]; }
function addLog(message: string) { game.log.unshift(message); game.log = game.log.slice(0, 5); }
function tickNeeds(minutes: number) {
  game.needs.hunger = clamp(game.needs.hunger - minutes * .035);
  game.needs.energy = clamp(game.needs.energy - minutes * .018);
  game.needs.hygiene = clamp(game.needs.hygiene - minutes * .009);
  game.needs.mood = clamp(game.needs.mood - minutes * .006);
  for (const key of Object.keys(game.skillLevels) as SkillKey[]) game.skillLevels[key] = Math.max(0, game.skillLevels[key] - minutes / 60 * .015);
}
function gainSkill(key: SkillKey, amount: number) {
  game.skillLevels[key] = Math.min(100, (game.skillLevels[key] ?? 0) + amount);
  game.skills += amount;
}
function advanceClock(minutes: number) {
  game.minute += minutes;
  while (game.minute >= 1440) { game.minute -= 1440; game.day++; addLog("A new day begins."); }
}
function canStart(a: Action) {
  const v = selected(a);
  if (game.cash < v.cost) return false;
  if (a.id === "sleep" && game.needs.energy > 96) return false;
  if (a.id === "eat" && game.needs.hunger > 94) return false;
  if (a.id === "shower" && game.needs.hygiene > 96) return false;
  if (a.id === "work" && (game.minute < 8 * 60 || game.minute >= 18 * 60 || game.needs.energy < 12)) return false;
  if (a.id === "study" && game.diplomaEarned) return false;
  return true;
}
function chooseAction() {
  return game.actions.filter(a => a.priority !== null && canStart(a)).sort((a, b) => (a.priority! - b.priority!) || a.name.localeCompare(b.name))[0];
}
function startActivity(a: Action, automatic = false) {
  if (game.active || !canStart(a)) return;
  const v = selected(a);
  game.cash -= v.cost;
  game.active = { actionId: a.id, variantId: v.id, remaining: v.minutes, total: v.minutes };
  game.current = `${a.name} · ${v.label}`;
  addLog(`${automatic ? "Auto-started" : "Started"} ${a.name.toLowerCase()} — ${v.label}.`);
  save();
}
function finishActivity() {
  if (!game.active) return;
  const a = game.actions.find(x => x.id === game.active!.actionId);
  const v = a?.variants.find(x => x.id === game.active!.variantId);
  if (!a || !v) { game.active = null; return; }
  for (const [key, amount] of Object.entries(v.effects)) game.needs[key as NeedKey] = clamp(game.needs[key as NeedKey] + amount!);
  const gain = v.skill ?? 0;
  if (a.id === "work") { gainSkill("discipline", gain * .35); gainSkill("accounting", gain * .25); gainSkill("business", gain * .4); game.cash += 24 + gain * 2; }
  if (a.id === "study") { gainSkill("discipline", gain * .25); gainSkill("accounting", gain * .45); gainSkill("business", gain * .3); }
  if (a.id === "workout") gainSkill("fitness", gain);
  if (a.id === "eat" && v.id === "cook") gainSkill("cooking", 1.5);
  if (a.id === "study") {
    game.courseMinutes += v.minutes;
    if (game.courseMinutes >= 120 * 60 && !game.diplomaEarned) {
      game.diplomaEarned = true;
      addLog("Qualification earned: Business Management Diploma!");
    }
  }
  addLog(`Completed ${a.name.toLowerCase()} — ${v.label} (${v.minutes} min).`);
  game.active = null;
  game.current = "Free time";
}
function simulate(minutes: number) {
  let remaining = minutes;
  let guard = 0;
  while (remaining > 0.0001 && guard++ < 100) {
    if (!game.active) {
      const next = chooseAction();
      if (next) startActivity(next, true);
      else {
        tickNeeds(remaining); advanceClock(remaining); remaining = 0;
        continue;
      }
    }
    if (!game.active) break;
    const slice = Math.min(remaining, game.active.remaining);
    tickNeeds(slice); advanceClock(slice);
    game.active.remaining -= slice;
    remaining -= slice;
    if (game.active.remaining <= 0.0001) finishActivity();
  }
}
function needBar(key: NeedKey, label: string) {
  const value = Math.round(game.needs[key]); const tone = value < 25 ? "low" : value < 50 ? "mid" : "good";
  return `<div class="need"><div><span>${label}</span><b>${value}%</b></div><div class="bar"><i class="${tone}" style="width:${value}%"></i></div></div>`;
}
function priorityControl(a: Action) {
  return `<div class="priorities" role="group" aria-label="Priority for ${a.name}">${[null,1,2,3,4].map(p => `<button class="priority ${a.priority === p ? "chosen" : ""}" data-priority="${p ?? "none"}" data-action="${a.id}" aria-pressed="${a.priority === p}">${p ?? "—"}</button>`).join("")}</div>`;
}
function actionCard(a: Action) {
  const v = selected(a);
  const disabled = !canStart(a) || !!game.active || (a.id === "study" && game.diplomaEarned);
  return `<article class="action-card">
    <div class="action-top"><div class="action-name"><strong>${a.name}</strong><small>${a.category} · ${v.minutes} min/session · ${v.cost ? "€" + v.cost : "Free"}</small></div>${priorityControl(a)}</div>
    ${a.variants.length > 1 ? `<label class="variant-label">Approach<select data-variant="${a.id}">${a.variants.map(x => `<option value="${x.id}" ${x.id === a.selectedVariant ? "selected" : ""}>${x.label} · ${x.minutes} min${x.cost ? " · €" + x.cost : ""}</option>`).join("")}</select></label>` : ""}
    <div class="action-bottom"><span class="effect">${Object.entries(v.effects).map(([k,n]) => `${k} ${n! > 0 ? "+" : ""}${n}`).join(" · ") || "No direct effects"}</span><button class="do-button" data-do="${a.id}" ${disabled ? "disabled" : ""}>Start</button></div>
  </article>`;
}
function render() {
  const groups = [...new Set(game.actions.map(a => a.category))];
  const progress = game.active ? Math.round((1 - game.active.remaining / game.active.total) * 100) : 0;
  const coursePercent = Math.min(100, game.courseMinutes / (120 * 60) * 100);
  app.innerHTML = `<main class="shell">
    <header class="top"><div><div class="brand">OPEN<span>LATE</span></div><div class="sub">DAY ${game.day} · <span id="clock">${clock(game.minute)}</span></div></div><div class="money"><small>WALLET</small><strong>€${game.cash.toFixed(0)}</strong><small>BANK €${game.bank.toFixed(0)}</small></div></header>
    <section class="needs">${needBar("energy","Energy")}${needBar("hunger","Hunger")}${needBar("hygiene","Hygiene")}${needBar("mood","Mood")}</section>
    <section class="hero"><div class="activity-info"><small>CURRENT ACTIVITY</small><strong>${game.current}</strong><span>${game.active ? `${Math.ceil(game.active.remaining)} min remaining` : "Ready for the next activity"}</span>${game.active ? `<div class="activity-progress"><i style="width:${progress}%"></i></div>` : ""}<span>Skills gained: ${game.skills}</span></div><div class="time-controls"><button id="run" class="primary">${game.running ? "Pause" : "Play"}</button><label>Speed<select id="speed">${[1,2,5,10,30,60].map(s => `<option value="${s}" ${game.speed === s ? "selected" : ""}>${s}×</option>`).join("")}</select></label></div></section>
    <section class="skills-card"><div class="skills-title"><strong>Character skills</strong><small>Practice improves skills; inactivity slowly erodes them.</small></div><div class="skills-grid">${(Object.keys(skillNames) as SkillKey[]).map(key => `<div class="skill"><div><span>${skillNames[key]}</span><b>${Math.round(game.skillLevels[key])}</b></div><div class="skill-track"><i style="width:${game.skillLevels[key]}%"></i></div></div>`).join("")}</div></section>\n    <section class="course-card"><div class="course-heading"><div><small>ACTIVE EDUCATION</small><strong>Business Management Diploma</strong></div><b>${Math.floor(game.courseMinutes / 60)} / 120 h</b></div><div class="course-progress"><i style="width:${coursePercent}%"></i></div><p>${game.diplomaEarned ? "Qualification earned — new career options unlocked." : `${Math.round(coursePercent)}% complete · Progress is saved between study sessions.`}</p></section>
    <section class="section-head"><div><h1>Activity priorities</h1><p>Choose what matters. The simulation handles the day.</p></div></section>
    ${groups.map(group => `<section class="group"><h2>${group}</h2>${game.actions.filter(a => a.category === group).map(actionCard).join("")}</section>`).join("")}
    <section class="log"><h2>Recent activity</h2>${game.log.map(line => `<p>${line}</p>`).join("")}</section>
    <footer><button id="reset" class="text-button">Reset save</button><span>OpenLate · Web prototype</span></footer>
  </main>`;
  app.querySelectorAll<HTMLButtonElement>("[data-priority]").forEach(b => b.addEventListener("click", () => { const a = game.actions.find(x => x.id === b.dataset.action)!; a.priority = b.dataset.priority === "none" ? null : Number(b.dataset.priority) as Priority; save(); render(); }));
  app.querySelectorAll<HTMLSelectElement>("[data-variant]").forEach(s => s.addEventListener("change", () => { const a = game.actions.find(x => x.id === s.dataset.variant)!; a.selectedVariant = s.value; save(); render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-do]").forEach(b => b.addEventListener("click", () => { if (!game.active) { startActivity(game.actions.find(x => x.id === b.dataset.do)!); render(); } }));
  app.querySelector<HTMLButtonElement>("#run")!.addEventListener("click", toggleRun);
  app.querySelector<HTMLSelectElement>("#speed")!.addEventListener("change", e => { game.speed = Number((e.target as HTMLSelectElement).value); save(); });
  app.querySelector<HTMLButtonElement>("#reset")!.addEventListener("click", () => { if (confirm("Reset your OpenLate save?")) { stopRun(); game = structuredClone(initial); save(); render(); } });
}
function toggleRun() {
  if (game.running) { stopRun(); render(); return; }
  game.running = true; lastFrame = performance.now(); render();
  timer = window.setInterval(() => {
    const now = performance.now();
    const elapsedSeconds = Math.min((now - lastFrame) / 1000, 1);
    lastFrame = now;
    simulate(elapsedSeconds * game.speed);
    save();
    render();
  }, 250);
}
function stopRun() { game.running = false; if (timer !== undefined) window.clearInterval(timer); timer = undefined; }
render();
