import "./style.css";

type Priority = 1 | 2 | 3 | 4 | null;
type NeedKey = "hunger" | "energy" | "hygiene" | "mood";
type Variant = { id: string; label: string; minutes: number; cost: number; effects: Partial<Record<NeedKey, number>>; skill?: number; };
type Action = { id: string; name: string; category: string; priority: Priority; variants: Variant[]; selectedVariant: string; cooldown?: number; };
type Game = { day: number; minute: number; cash: number; bank: number; needs: Record<NeedKey, number>; skills: number; running: boolean; current: string; log: string[]; actions: Action[] };

const variant = (id: string, label: string, minutes: number, cost: number, effects: Partial<Record<NeedKey, number>>, skill = 0): Variant => ({ id, label, minutes, cost, effects, skill });
const initial: Game = {
  day: 1, minute: 8 * 60, cash: 180, bank: 820, needs: { hunger: 72, energy: 82, hygiene: 88, mood: 70 },
  skills: 0, running: false, current: "Free time", log: ["You moved into a small apartment. A new day begins."],
  actions: [
    { id: "eat", name: "Eat", category: "Essential needs", priority: 1, selectedVariant: "cheap", variants: [variant("fancy", "Fancy meal", 45, 24, { hunger: 34, mood: 8 }), variant("cheap", "Cheap meal", 30, 8, { hunger: 25 }), variant("takeaway", "Takeaway", 20, 16, { hunger: 20, mood: 3 }), variant("cook", "Cook at home", 55, 5, { hunger: 32, energy: -4 })] },
    { id: "sleep", name: "Sleep", category: "Essential needs", priority: 1, selectedVariant: "full", variants: [variant("full", "Full sleep", 240, 0, { energy: 65, mood: 8 }), variant("nap", "Short nap", 60, 0, { energy: 22 }), variant("rest", "Rest", 30, 0, { energy: 8 })] },
    { id: "shower", name: "Shower", category: "Essential needs", priority: 2, selectedVariant: "normal", variants: [variant("normal", "Full shower", 20, 2, { hygiene: 38, mood: 2 }), variant("quick", "Quick wash", 8, 0, { hygiene: 14 })] },
    { id: "work", name: "Work shift", category: "Work duties", priority: 1, selectedVariant: "normal", variants: [variant("hard", "Maximum effort", 120, 0, { energy: -24, hunger: -14, mood: -5 }, 4), variant("normal", "Normal effort", 120, 0, { energy: -15, hunger: -10 }, 2), variant("easy", "Minimum effort", 120, 0, { energy: -8, hunger: -7 }, 1)] },
    { id: "study", name: "Study", category: "Personal development", priority: 3, selectedVariant: "normal", variants: [variant("hard", "Study hard", 90, 0, { energy: -22, hunger: -12, mood: -4 }, 8), variant("normal", "Normal study", 60, 0, { energy: -12, hunger: -7 }, 5), variant("light", "Light revision", 35, 0, { energy: -5, hunger: -3 }, 2), variant("minimal", "Minimal effort", 15, 0, { energy: -2, hunger: -1 }, 1)] },
    { id: "workout", name: "Workout", category: "Personal development", priority: 3, selectedVariant: "normal", variants: [variant("hard", "Intense", 60, 5, { energy: -26, hunger: -15, mood: 8 }, 5), variant("normal", "Normal", 40, 3, { energy: -15, hunger: -9, mood: 5 }, 3), variant("light", "Light", 20, 0, { energy: -6, hunger: -4, mood: 2 }, 1)] },
    { id: "movie", name: "Watch a movie", category: "Entertainment", priority: 4, selectedVariant: "cinema", variants: [variant("cinema", "Cinema", 120, 18, { mood: 25, energy: -5 }), variant("home", "Watch at home", 100, 0, { mood: 12, energy: -3 })] }
  ]
};

let game: Game = load();
let timer: number | undefined;
const app = document.querySelector<HTMLDivElement>("#app")!;
function load(): Game { try { const saved = localStorage.getItem("openlate-save"); if (saved) return JSON.parse(saved) as Game; } catch {} return structuredClone(initial); }
function save() { localStorage.setItem("openlate-save", JSON.stringify(game)); }
function clock(minute: number) { return `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`; }
function clamp(n: number) { return Math.max(0, Math.min(100, n)); }
function selected(a: Action) { return a.variants.find(v => v.id === a.selectedVariant) ?? a.variants[0]; }
function priorityLabel(p: Priority) { return p === null ? "None" : String(p); }
function addLog(message: string) { game.log.unshift(message); game.log = game.log.slice(0, 5); }
function tickNeeds(minutes: number) {
  game.needs.hunger = clamp(game.needs.hunger - minutes * .035);
  game.needs.energy = clamp(game.needs.energy - minutes * .018);
  game.needs.hygiene = clamp(game.needs.hygiene - minutes * .009);
  game.needs.mood = clamp(game.needs.mood - minutes * .006);
}
function advance(minutes: number) {
  tickNeeds(minutes); game.minute += minutes;
  while (game.minute >= 1440) { game.minute -= 1440; game.day++; addLog("A new day begins."); }
}
function canDo(a: Action) {
  const v = selected(a);
  if (game.cash < v.cost) return false;
  if (a.id === "sleep" && game.needs.energy > 96) return false;
  if (a.id === "eat" && game.needs.hunger > 94) return false;
  if (a.id === "shower" && game.needs.hygiene > 96) return false;
  if (a.id === "work" && (game.minute < 8 * 60 || game.minute >= 18 * 60)) return false;
  if (a.id === "work" && game.needs.energy < 12) return false;
  return true;
}
function chooseAction() {
  const eligible = game.actions.filter(a => a.priority !== null && canDo(a)).sort((a,b) => (a.priority! - b.priority!) || a.name.localeCompare(b.name));
  return eligible[0];
}
function perform(a: Action, automatic = false) {
  if (!canDo(a)) { addLog(`${a.name} is unavailable right now.`); render(); return; }
  const v = selected(a); game.cash -= v.cost; advance(v.minutes);
  for (const [key, amount] of Object.entries(v.effects)) game.needs[key as NeedKey] = clamp(game.needs[key as NeedKey] + amount!);
  game.skills += v.skill ?? 0;
  if (a.id === "work") game.cash += v.skill ? 24 + v.skill * 2 : 24;
  game.current = `${a.name} · ${v.label}`;
  addLog(`${automatic ? "Auto: " : ""}${a.name} — ${v.label} (${v.minutes} min).`);
  save(); render();
}
function runStep() {
  const next = chooseAction();
  if (!next) { advance(10); game.current = "Free time"; addLog("No prioritized activity is currently available."); }
  else perform(next, true);
  save(); render();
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
  return `<article class="action-card">
    <div class="action-top"><div class="action-name"><strong>${a.name}</strong><small>${a.category} · ${v.minutes} min · ${v.cost ? "€" + v.cost : "Free"}</small></div>${priorityControl(a)}</div>
    ${a.variants.length > 1 ? `<label class="variant-label">Approach<select data-variant="${a.id}">${a.variants.map(x => `<option value="${x.id}" ${x.id === a.selectedVariant ? "selected" : ""}>${x.label} · ${x.minutes} min${x.cost ? " · €" + x.cost : ""}</option>`).join("")}</select></label>` : ""}
    <div class="action-bottom"><span class="effect">${Object.entries(v.effects).map(([k,n]) => `${k} ${n! > 0 ? "+" : ""}${n}`).join(" · ") || "No direct effects"}</span><button class="do-button" data-do="${a.id}" ${canDo(a) ? "" : "disabled"}>Do now</button></div>
  </article>`;
}
function render() {
  const groups = [...new Set(game.actions.map(a => a.category))];
  app.innerHTML = `<main class="shell">
    <header class="top"><div><div class="brand">OPEN<span>LATE</span></div><div class="sub">DAY ${game.day} · ${clock(game.minute)}</div></div><div class="money"><small>WALLET</small><strong>€${game.cash.toFixed(0)}</strong><small>BANK €${game.bank.toFixed(0)}</small></div></header>
    <section class="needs">${needBar("energy","Energy")}${needBar("hunger","Hunger")}${needBar("hygiene","Hygiene")}${needBar("mood","Mood")}</section>
    <section class="hero"><div><small>CURRENT ACTIVITY</small><strong>${game.current}</strong><span>Skills gained: ${game.skills}</span></div><button id="step" class="primary">${game.running ? "Pause" : "Run next"} <span>▶</span></button></section>
    <section class="section-head"><div><h1>Activity priorities</h1><p>Choose what matters. The simulation handles the day.</p></div></section>
    ${groups.map(group => `<section class="group"><h2>${group}</h2>${game.actions.filter(a => a.category === group).map(actionCard).join("")}</section>`).join("")}
    <section class="log"><h2>Recent activity</h2>${game.log.map(line => `<p>${line}</p>`).join("")}</section>
    <footer><button id="reset" class="text-button">Reset save</button><span>OpenLate · Web prototype</span></footer>
  </main>`;
  app.querySelectorAll<HTMLButtonElement>("[data-priority]").forEach(b => b.addEventListener("click", () => { const a = game.actions.find(x => x.id === b.dataset.action)!; a.priority = b.dataset.priority === "none" ? null : Number(b.dataset.priority) as Priority; save(); render(); }));
  app.querySelectorAll<HTMLSelectElement>("[data-variant]").forEach(s => s.addEventListener("change", () => { const a = game.actions.find(x => x.id === s.dataset.variant)!; a.selectedVariant = s.value; save(); render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-do]").forEach(b => b.addEventListener("click", () => perform(game.actions.find(x => x.id === b.dataset.do)!)));
  app.querySelector<HTMLButtonElement>("#step")!.addEventListener("click", toggleRun);
  app.querySelector<HTMLButtonElement>("#reset")!.addEventListener("click", () => { if (confirm("Reset your OpenLate save?")) { game = structuredClone(initial); stopRun(); save(); render(); } });
}
function toggleRun() {
  if (game.running) { stopRun(); render(); return; }
  game.running = true; render();
  timer = window.setInterval(() => { if (!game.running) return; runStep(); }, 900);
}
function stopRun() { game.running = false; if (timer) window.clearInterval(timer); timer = undefined; }
render();