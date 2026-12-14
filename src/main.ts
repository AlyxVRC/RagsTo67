import "./style.css";
import { addSkill, decaySkills, skillNames, type SkillKey } from "./systems/skills";
import { bindDashboard, dashboardPage, leaveDashboard, normaliseDashboard, pushHistory, updateDashboardLive, type DashboardState, type DashData, type HistoryPoint } from "./ui/dashboard";
import { activityInterest, activeNeedKeys, learningMultiplier, needDefinitions, skillLearningMultiplier, startingNeeds, startingSkillLevels, traitInfo, type NeedKey, type TraitId, type QualificationId } from "./systems/character";

type Priority = 0 | 1 | 2 | 3 | 4;

type Variant = { id: string; label: string; minutes: number; cost: number; effects: Partial<Record<NeedKey, number>>; skill?: number };
type Action = { id: string; name: string; category: string; priority: Priority; variants: Variant[]; selectedVariant: string };
type ActiveActivity = { actionId: string; variantId: string; remaining: number; total: number };
type Job = { id: string; title: string; employer: string; wage: number; requirement: SkillKey; minimum: number; weeklyHours: number; description: string };
type Employment = { jobId: string; hours: number; period: number; totalHours: number; level: number };
type Course = { id: string; title: string; totalHours: number; monthlyHours: number; skill: SkillKey };
type Enrolment = { courseId: string; progressMinutes: number; monthHours: number; period: number };
type ActivityStats = Record<string, { totalMinutes: number; sessions: number }>;
type CityMapData = { seed: number; positions: Record<string,{x:number;y:number}>; roads: [string,string][]; bends: Record<string,number> };
type CityState = { homeNeighbourhood: string; locationId: string; selectedLocationId?: string; map: CityMapData; travel?: { target: string; remaining: number; total: number } };
type CityLocation = { id: string; name: string; neighbourhood: string; kind: string; description: string; x: number; y: number };
type PropertyRoom = { id: string; name: string; floorSize: number; furniture: string[] };
type Property = { id: string; name: string; kind: "home" | "office"; floorSize: number; owned: boolean; furniture: string[]; rooms: PropertyRoom[] };
type FurnitureItem = { id: string; name: string; area: number; price: number; description: string; buff: string };
type Game = { dashboard?: DashboardState; history?: HistoryPoint[]; properties: Property[]; groceries: number; city: CityState; activityStats: ActivityStats; jobId: string | null; jobExperience: number; employments: Employment[]; selectedJobId: string | null; enrolments: Enrolment[]; selectedCourseId: string | null; workPerformance: number; fulfilment: number; aspirationProgress: number; aspirationRewardClaimed: boolean; traits: TraitId[]; qualifications: QualificationId[]; day: number; minute: number; cash: number; bank: number; needs: Record<string, number>; skills: number; skillLevels: Record<SkillKey, number>; running: boolean; speed: number; current: string; active: ActiveActivity | null; courseMinutes: number; diplomaEarned: boolean; log: string[]; actions: Action[] };

function buildCityRoadNetwork(positions:Record<string,{x:number;y:number}>,seed:number):{roads:[string,string][];bends:Record<string,number>} {
 const xs=[10,26,42,58,74,90],ys=[10,26,42,58,74,90];
 const roads:[string,string][]=[];
 const add=(a:string,b:string)=>{if(!roads.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a)))roads.push([a,b]);};
 for(let yi=0;yi<ys.length;yi++)for(let xi=0;xi<xs.length;xi++){
  const id=`street-${xi}-${yi}`;positions[id]={x:xs[xi],y:ys[yi]};
  if(xi>0)add(id,`street-${xi-1}-${yi}`);
  if(yi>0)add(id,`street-${xi}-${yi-1}`);
 }
 // Two street connections per destination create loops and alternative routes.
 for(const placeId of Object.keys(positions).filter(id=>!id.startsWith("street-"))){
  const placePosition=positions[placeId];
  const nearest=Object.entries(positions).filter(([id])=>id.startsWith("street-")).map(([id,p])=>({id,d:Math.hypot(p.x-placePosition.x,p.y-placePosition.y)})).sort((a,b)=>a.d-b.d).slice(0,2);
  for(const street of nearest)add(placeId,street.id);
 }
 // Add a few cross-street links to make the arterial network less grid-like.
 [["street-0-1","street-1-2"],["street-2-0","street-3-1"],["street-4-2","street-5-3"],["street-0-4","street-1-5"],["street-3-4","street-4-5"]].forEach(([a,b])=>add(a,b));
 const bends:Record<string,number>={};roads.forEach(([a,b],i)=>{bends[a+":"+b]=((seed+i*17)%2);});
 return {roads,bends};
}
function generateCityMap(seed=Math.floor(Math.random()*2147483646)+1):CityMapData {
 let state=seed>>>0; const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
 const districts:Record<string,{x:number;y:number}>={centre:{x:52,y:43},residential:{x:31,y:61},suburbs:{x:22,y:22},industrial:{x:79,y:73}};
 const groups:Record<string,string[]>={centre:["market","civic","cinema","furniture","cafe","restaurant"],residential:["home","deli"],suburbs:["park","college","gym"],industrial:["logistics","office","nightlife","arcade"]};
 const positions:Record<string,{x:number;y:number}>={};
 for(const [district,ids] of Object.entries(groups)){const hub=districts[district];ids.forEach((id,index)=>{const angle=(index/ids.length)*Math.PI*2+rand()*.45;const radius=4+rand()*9;positions[id]={x:Math.max(7,Math.min(93,hub.x+Math.cos(angle)*radius)),y:Math.max(7,Math.min(93,hub.y+Math.sin(angle)*radius))};});}
 const network=buildCityRoadNetwork(positions,seed);
 return {seed,positions,roads:network.roads,bends:network.bends};
}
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
const initial: Game = { properties: [{ id: "apartment", name: "Starter apartment", kind: "home", floorSize: 36, owned: false, furniture: [], rooms: [{id:"living",name:"Living area",floorSize:16,furniture:[]},{id:"bedroom",name:"Bedroom",floorSize:12,furniture:[]},{id:"kitchen",name:"Kitchen",floorSize:8,furniture:[]}] }], groceries: 0, city: { homeNeighbourhood: "residential", locationId: "home", map: generateCityMap() }, activityStats: {}, jobId: null, jobExperience: 0, employments: [], selectedJobId: null, enrolments: [{ courseId: "business-management", progressMinutes: 0, monthHours: 0, period: 0 }], selectedCourseId: "business-management", workPerformance: 100, fulfilment: 55, aspirationProgress: 0, aspirationRewardClaimed: false, traits: ["bookworm", "disciplined"], qualifications: ["computer-science"], day: 1, minute: 8 * 60, cash: 180, bank: 820, needs: startingNeeds(["bookworm", "disciplined"]), skills: 0, skillLevels: startingSkillLevels(["bookworm", "disciplined"]), running: false, speed: 1, current: "Free time", active: null, courseMinutes: 0, diplomaEarned: false, log: ["You moved into a small apartment. A new day begins."], actions: makeActions() };

let game: Game = load();
game.dashboard = normaliseDashboard(game.dashboard); game.history ??= [];
let timer: number | undefined;
let lastFrame = 0;
const app = document.querySelector<HTMLDivElement>("#app")!;

function load(): Game {
  try {
    const saved = localStorage.getItem("openlate-save");
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<Game>;
      return { ...structuredClone(initial), ...parsed, properties: (parsed.properties ?? structuredClone(initial.properties)).map((p:any)=>({...p,rooms:p.rooms?.length?p.rooms:(p.kind==="office"?[{id:"workspace",name:"Open workspace",floorSize:40,furniture:p.furniture?.filter((id:string)=>id==="desk"||id==="fitness")??[]},{id:"meeting",name:"Meeting room",floorSize:20,furniture:p.furniture?.filter((id:string)=>id==="sofa"||id==="bookcase")??[]}]:[{id:"living",name:"Living area",floorSize:16,furniture:p.furniture?.filter((id:string)=>id==="sofa"||id==="bookcase"||id==="fitness")??[]},{id:"bedroom",name:"Bedroom",floorSize:12,furniture:p.furniture?.filter((id:string)=>id==="bed"||id==="desk")??[]},{id:"kitchen",name:"Kitchen",floorSize:8,furniture:p.furniture?.filter((id:string)=>id==="kitchen")??[]}])})), groceries: Math.max(0, Math.floor(parsed.groceries ?? 0)), city: { ...structuredClone(initial.city), ...(parsed.city ?? {}), map: parsed.city?.map?.positions && Object.keys(parsed.city.map.positions).some(id=>id.startsWith("street-")) ? parsed.city.map : generateCityMap(parsed.city?.map?.seed), selectedLocationId: parsed.city?.selectedLocationId ?? parsed.city?.locationId ?? "home" }, activityStats: parsed.activityStats ?? {}, fulfilment: parsed.fulfilment ?? 55, aspirationProgress: parsed.aspirationProgress ?? 0, aspirationRewardClaimed: parsed.aspirationRewardClaimed ?? false, jobId: parsed.jobId ?? null, jobExperience: parsed.jobExperience ?? 0, employments: (parsed.employments ?? (parsed.jobId ? [{ jobId: parsed.jobId, hours: 0, period: Math.floor(((parsed.day ?? 1) - 1) / 7) }] : [])).map((e:any)=>({...e,totalHours:e.totalHours??e.hours??0,level:e.level??0})), selectedJobId: parsed.selectedJobId ?? parsed.jobId ?? null, enrolments: parsed.enrolments ?? [{ courseId: "business-management", progressMinutes: parsed.courseMinutes ?? 0, monthHours: 0, period: Math.floor(((parsed.day ?? 1) - 1) / 30) }], selectedCourseId: parsed.selectedCourseId ?? "business-management", workPerformance: parsed.workPerformance ?? 100, traits: parsed.traits ?? initial.traits, needs: { ...startingNeeds(parsed.traits ?? initial.traits), ...(parsed.needs ?? {}) }, qualifications: parsed.qualifications ?? initial.qualifications, actions: parsed.actions?.length ? parsed.actions.map(a => ({ ...a, priority: (a.priority ?? 0) as Priority })) : makeActions(), speed: parsed.speed ?? 1, active: parsed.active ?? null, courseMinutes: parsed.courseMinutes ?? 0, diplomaEarned: parsed.diplomaEarned ?? false, skillLevels: parsed.skillLevels ?? structuredClone(initial.skillLevels) };
    }
  } catch {}
  return structuredClone(initial);
}
function save() { localStorage.setItem("openlate-save", JSON.stringify(game)); }
function clock(minute: number) { const m=Math.floor(minute); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
// UI-only state (not saved): city sheet visibility and map camera, kept across re-renders.
let cityPopupOpen=false; const mapCamera={scale:1,tx:0,ty:0};
function openCityPopup(){ if(!cityPopupOpen){ cityPopupOpen=true; if(!history.state?.rtSheet) history.pushState({rtSheet:true},""); } }
function closeCityPopup(){ if(!cityPopupOpen) return; if(history.state?.rtSheet) history.back(); else { cityPopupOpen=false; render(); } }
window.addEventListener("popstate",()=>{ if(cityPopupOpen){ cityPopupOpen=false; render(); } });
window.addEventListener("keydown",e=>{ if(e.key==="Escape") closeCityPopup(); });
function clamp(n: number) { return Math.max(0, Math.min(100, n)); }
function selected(a: Action) { return a.variants.find(v => v.id === a.selectedVariant) ?? a.variants[0]; }
function addLog(message: string) { game.log.unshift(message); game.log = game.log.slice(0, 5); }
function tickNeeds(minutes: number) {
  for (const key of activeNeedKeys(game.traits)) game.needs[key] = clamp((game.needs[key] ?? 70) - minutes * needDefinitions[key].decay);
  const averageNeeds = activeNeedKeys(game.traits).reduce((sum, key) => sum + (game.needs[key] ?? 70), 0) / Math.max(1, activeNeedKeys(game.traits).length);
  game.fulfilment = clamp(game.fulfilment + (averageNeeds - game.fulfilment) * Math.min(1, minutes / 600));
  decaySkills(game.skillLevels, minutes);
}
function gainSkill(key: SkillKey, amount: number) {
  addSkill(game.skillLevels, key, amount * skillLearningMultiplier(key, game.traits));
  game.skills += amount;
}
function advanceClock(minutes: number) {
  game.minute += minutes;
  while (game.minute >= 1440) { game.minute -= 1440; game.day++; addLog("A new day begins."); snapshotDay(); }
}
function canStart(a: Action, allowTravel = false) {
  const v = selected(a);
  if (game.cash < v.cost) return false;
  if (a.id === "work") {
    const employerLocation: Record<string,string> = { "Corner Market":"market", "Daily Deli":"deli", "North Logistics":"logistics", "Civic Services":"civic" };
    const job = jobs.find(x => x.id === game.selectedJobId);
    if (!job || (!allowTravel && game.city.locationId !== employerLocation[job.employer])) return false;
  }
  if (a.id === "study" && !allowTravel && !["home","college"].includes(game.city.locationId)) return false;
  if (a.id === "eat" && v.id === "cook" && ((!allowTravel && game.city.locationId !== "home") || game.groceries < 1)) return false;
  if (a.id === "movie" && !allowTravel && ((v.id === "cinema" && game.city.locationId !== "cinema") || (v.id === "home" && game.city.locationId !== "home"))) return false;
  if (a.id === "sleep" && game.needs.energy > 96) return false;
  if (a.id === "eat" && game.needs.hunger > 94) return false;
  if (a.id === "shower" && game.needs.hygiene > 96) return false;
  if (a.id === "work") { const e = game.employments.find(x => x.jobId === game.selectedJobId); const j = jobs.find(x => x.id === game.selectedJobId); if (!e || !j || isWeekend() || (e.period === currentWeek() && e.hours >= j.weeklyHours) || game.minute < 8 * 60 || game.minute >= 18 * 60 || game.needs.energy < 12) return false; if (allowTravel && game.minute < 8 * 60 + 30) return false; }
  if (a.id === "study") { const e = game.enrolments.find(x => x.courseId === game.selectedCourseId); const c = courses.find(x => x.id === game.selectedCourseId); if (!e || !c || e.progressMinutes >= c.totalHours * 60 || (e.period === currentMonth() && e.monthHours >= c.monthlyHours)) return false; }
  return true;
}
function activityTargetLocation(a: Action): string | null {
 const v=selected(a);
 if(a.id==="work"){const job=jobs.find(x=>x.id===game.selectedJobId);const map:Record<string,string>={"Corner Market":"market","Daily Deli":"deli","North Logistics":"logistics","Civic Services":"civic"};return job?map[job.employer]??null:null;}
 if(a.id==="study") return game.city.locationId==="college"?"college":"home";
 if(a.id==="eat"&&v.id==="cook") return "home";
 if(a.id==="sleep"||a.id==="shower") return "home";
 if(a.id==="movie") return v.id==="cinema"?"cinema":"home";
 return null;
}
function autoTravelTo(target:string):number {
 if(target===game.city.locationId)return 0;
 const distance=cityRouteDistance(game.city.locationId,target,game.city.homeNeighbourhood,game.city.map);
 const minutes=Math.max(3,Math.round(4+distance*7));
 game.city.travel={target,remaining:minutes,total:minutes};
 addLog(`Started walking to ${cityLocations.find(x=>x.id===target)?.name??target} (${minutes} min).`);
 return minutes;
}
function dailyScheduleScore(a:Action):number {
 const v=selected(a), hour=game.minute/60;
 const priority=(5-a.priority)*42;
 const weekendRecovery=isWeekend()&&["sleep","movie","workout"].includes(a.id)?12:0;
 const interest=activityInterest(a.id,game.traits)*4;
 const urgency=Object.entries(v.effects).reduce((sum,[key,effect])=>{
  const value=game.needs[key]??70;
  if(effect!>0) return sum+Math.max(0,75-value)*Math.min(1,effect!/25)*1.25;
  if(effect!<0) return sum-Math.max(0,38-value)*Math.min(1,Math.abs(effect!)/20)*1.4;
  return sum;
 },0);
 let routine=0;
 if(a.id==="sleep") routine=hour>=20||hour<6?42:hour>=6&&hour<9?12:-28;
 if(a.id==="eat") routine=(hour>=7&&hour<10?10:0)+(hour>=12&&hour<15?16:0)+(hour>=18&&hour<21?14:0);
 if(a.id==="work") routine=isWeekend()?-100:hour>=8&&hour<12?42:hour>=12&&hour<16?30:hour>=16&&hour<18?10:-48;
 if(a.id==="study") routine=isWeekend()?(hour>=10&&hour<13?7:-8):hour>=9&&hour<17?22:hour>=17&&hour<20?5:-18;
 if(a.id==="workout") routine=isWeekend()?(hour>=9&&hour<12?20:hour>=15&&hour<19?18:-8):hour>=7&&hour<10?14:hour>=16&&hour<20?18:-12;
 if(a.id==="movie") routine=isWeekend()?(hour>=12&&hour<23?22:-8):hour>=18&&hour<23?18:-20;
 if(a.id==="sleep"&&isWeekend()&&hour>=7&&hour<10) routine-=8;
 const fatiguePenalty=(a.id==="work"||a.id==="study"||a.id==="workout")&&((game.needs.energy??70)<35)?-55:0;
 return priority+interest+urgency+routine+fatiguePenalty+weekendRecovery;
}
function chooseAction() {
 return game.actions.filter(a=>a.priority>0&&canStart(a,true))
  .sort((a,b)=>dailyScheduleScore(b)-dailyScheduleScore(a)||a.name.localeCompare(b.name))[0];
}
function startActivity(a: Action, automatic = false) {
  if (game.active || !canStart(a)) return;
  const v = selected(a);
  let duration = v.minutes;
  if (a.id === "work") {
    const contract = game.employments.find(x => x.jobId === game.selectedJobId);
    const job = jobs.find(x => x.id === game.selectedJobId);
    if (contract && job) {
      if (contract.period !== currentWeek()) { contract.period = currentWeek(); contract.hours = 0; }
      duration = Math.min(duration, Math.max(0, job.weeklyHours - contract.hours) * 60);
    }
  }
  if (a.id === "study") {
    const enrolment = game.enrolments.find(x => x.courseId === game.selectedCourseId);
    const course = courses.find(x => x.id === game.selectedCourseId);
    if (enrolment && course) {
      if (enrolment.period !== currentMonth()) { enrolment.period = currentMonth(); enrolment.monthHours = 0; }
      duration = Math.min(duration, Math.max(0, course.monthlyHours - enrolment.monthHours) * 60);
    }
  }
  if (duration <= 0) return;
  game.cash -= v.cost;
  if (a.id === "eat" && v.id === "cook") { game.groceries--; addLog("Used 1 grocery portion to cook at home."); }
  game.active = { actionId: a.id, variantId: v.id, remaining: duration, total: duration };
  game.current = `${a.name} · ${v.label}`;
  addLog(`${automatic ? "Auto-started" : "Started"} ${a.name.toLowerCase()} — ${v.label}.`);
  save();
}
function finishActivity() {
  if (!game.active) return;
  const completedMinutes = game.active.total;
  const a = game.actions.find(x => x.id === game.active!.actionId);
  const v = a?.variants.find(x => x.id === game.active!.variantId);
  if (!a || !v) { game.active = null; return; }
  const effectScale = Math.min(1, completedMinutes / v.minutes);
  for (const [key, amount] of Object.entries(v.effects)) if (key in game.needs) game.needs[key] = clamp(game.needs[key] + amount! * effectScale);
  if (a.id === "study" && "stimulation" in game.needs) game.needs.stimulation = clamp(game.needs.stimulation + 12);
  if (a.id === "work" && "purpose" in game.needs) game.needs.purpose = clamp(game.needs.purpose + 14);
  if (a.id === "sleep" && "comfort" in game.needs) game.needs.comfort = clamp(game.needs.comfort + 10);
  const homeFurniture=game.city.locationId==="home"?propertyForLocation("home"):undefined;
  if(a.id==="sleep" && hasFurniture(homeFurniture,"bed")) { if("energy" in game.needs) game.needs.energy=clamp(game.needs.energy+10); if("comfort" in game.needs) game.needs.comfort=clamp(game.needs.comfort+5); }
  if(a.id==="eat" && v.id==="cook" && hasFurniture(homeFurniture,"kitchen") && "hunger" in game.needs) game.needs.hunger=clamp(game.needs.hunger+10);
  if (a.id === "movie" && "comfort" in game.needs) game.needs.comfort = clamp(game.needs.comfort + 16);
  if (a.id === "study" && "routine" in game.needs) game.needs.routine = clamp(game.needs.routine + 4);
  if (a.id === "work" && "routine" in game.needs) game.needs.routine = clamp(game.needs.routine + 5);
  const gain = v.skill ?? 0;
  if (a.id === "work") { gainSkill("discipline", gain * .35); gainSkill("accounting", gain * .25); gainSkill("business", gain * .4); const job = jobs.find(x => x.id === game.selectedJobId); const contract = game.employments.find(x => x.jobId === game.selectedJobId); if (job && contract) { if (contract.period !== currentWeek()) { contract.period = currentWeek(); contract.hours = 0; } const needs = activeNeedKeys(game.traits).reduce((sum, key) => sum + (game.needs[key] ?? 70), 0) / Math.max(1, activeNeedKeys(game.traits).length); game.workPerformance = Math.round(Math.max(50, Math.min(115, 65 + needs * .35))); const hours = completedMinutes / 60; const paidHours = Math.min(hours, Math.max(0, job.weeklyHours - contract.hours)); const levelMultiplier=[1,1.12,1.25,1.4][Math.min(3,contract.level)]; const pay = job.wage * levelMultiplier * paidHours * (game.workPerformance / 100); game.cash += pay; contract.hours = Math.min(job.weeklyHours, contract.hours + hours); contract.totalHours += paidHours; game.jobExperience += paidHours; addLog(`${job.employer} paid €${pay.toFixed(2)} for your shift (${game.workPerformance}% performance, level ${contract.level+1}).`); const promotionHours=[40,100,200][contract.level]; if(promotionHours!==undefined && contract.totalHours>=promotionHours){contract.level++;addLog(`Promotion at ${job.employer}: ${["Senior","Supervisor","Manager"][contract.level-1]} level. Hourly pay increased.`);} if (contract.hours >= job.weeklyHours) addLog(`Weekly hours target met at ${job.employer}.`); } }
  if (a.id === "study") { const course = courses.find(x => x.id === game.selectedCourseId); if (course) gainSkill(course.skill, gain * (completedMinutes / v.minutes) * (game.city.locationId==="home" && hasFurniture(homeFurniture,"desk") ? 1.25 : 1));
    if(game.city.locationId==="home" && hasFurniture(homeFurniture,"bookcase") && "stimulation" in game.needs) game.needs.stimulation=clamp(game.needs.stimulation+8); gainSkill("discipline", gain * .15 * (completedMinutes / v.minutes)); }
  if (a.id === "workout") gainSkill("fitness", gain);
  if (a.id === "eat" && v.id === "cook") gainSkill("cooking", 1.5);
  if (a.id === "study") { const course = courses.find(x => x.id === game.selectedCourseId); const enrolment = game.enrolments.find(x => x.courseId === game.selectedCourseId); if (course && enrolment) { if (enrolment.period !== currentMonth()) { enrolment.period = currentMonth(); enrolment.monthHours = 0; } const minutes = completedMinutes * learningMultiplier(course.skill, game.traits, game.qualifications, game.skillLevels); enrolment.progressMinutes = Math.min(course.totalHours * 60, enrolment.progressMinutes + minutes); enrolment.monthHours += completedMinutes / 60; if (enrolment.progressMinutes >= course.totalHours * 60) addLog(`Qualification completed: ${course.title}.`); if (enrolment.monthHours >= course.monthlyHours) addLog(`Monthly study target met: ${course.title}.`); if (course.id === "business-management") { game.courseMinutes = enrolment.progressMinutes; game.aspirationProgress = Math.min(100, game.courseMinutes / (120 * 60) * 100); if (game.courseMinutes >= 120 * 60 && !game.aspirationRewardClaimed) { game.aspirationRewardClaimed = true; game.cash += 250; game.fulfilment = Math.min(100, game.fulfilment + 20); addLog("Aspiration achieved: qualified business graduate. Reward: €250 and fulfilment boost."); } game.diplomaEarned = game.courseMinutes >= 120 * 60; } } }
  const stats = game.activityStats[a.id] ?? { totalMinutes: 0, sessions: 0 }; stats.totalMinutes += completedMinutes; stats.sessions += 1; game.activityStats[a.id] = stats;
  addLog(`Completed ${a.name.toLowerCase()} — ${v.label} (${v.minutes} min).`);
  game.active = null;
  game.current = "Free time";
}
function simulate(minutes: number) {
  let remaining = minutes;
  let guard = 0;
  while (remaining > 0.0001 && guard++ < 100) {
    if (!game.active && game.city.travel) {
      const trip=game.city.travel;
      const slice=Math.min(remaining,trip.remaining);
      tickNeeds(slice); advanceClock(slice); trip.remaining-=slice; remaining-=slice;
      if(trip.remaining<=0.0001){game.city.locationId=trip.target;game.city.selectedLocationId=trip.target;game.city.travel=undefined;addLog(`Arrived at ${cityLocations.find(x=>x.id===trip.target)?.name??trip.target}.`);}
      if(remaining<=0.0001)break;
      continue;
    }
    if (!game.active) {
      const next = chooseAction();
      if (next) {
        const target=activityTargetLocation(next);
        if(target && target!==game.city.locationId) { autoTravelTo(target); continue; }
        startActivity(next, true);
      } else {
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
function fulfilmentTier(value: number) { return value < 35 ? "Red" : value < 85 ? "Green" : "Platinum"; }
function fulfilmentPanel() {
  const value = Math.round(game.fulfilment);
  const tier = fulfilmentTier(value);
  return `<section class="panel fulfilment-panel"><div class="panel-heading"><div><h2>Life fulfilment</h2><p>Overall satisfaction and aspiration momentum</p></div><strong>${tier}</strong></div><div class="fulfilment-track ${tier.toLowerCase()}"><i style="width:${value}%"></i></div><div class="fulfilment-meta"><span>${value} / 100</span><span>Red → Green → Platinum</span></div></section>`;
}
function needBar(key: NeedKey, label = needDefinitions[key].label) {
  const value = Math.round(game.needs[key] ?? 70); const tone = value < 25 ? "low" : value < 50 ? "mid" : "good";
  return `<div class="need" data-need="${key}"><div><span>${label}</span><b>${value}%</b></div><div class="bar"><i class="${tone}" style="width:${value}%"></i></div></div>`;
}
function priorityControl(a: Action) {
  return `<div class="priorities" role="group" aria-label="Priority for ${a.name}">${[0,1,2,3,4].map(p => `<button class="priority ${a.priority === p ? "chosen" : ""}" data-priority="${p}" data-action="${a.id}" aria-pressed="${a.priority === p}">${p === 0 ? "–" : p}</button>`).join("")}</div>`;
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
let activePage = "city";
const pageTitles: Record<string, string> = { home: "Overview", priorities: "Daily priorities", character: "Character", education: "Education", work: "Work", city: "City", finance: "Finance" };
function prioritySummary() {
  const counts = [1,2,3,4].map(p => game.actions.filter(a => a.priority === p).length);
  return `<div class="priority-summary">${counts.map((count,i) => `<div class="priority-stat"><b>${count}</b><span>Priority ${i+1}</span></div>`).join("")}<div class="priority-stat muted"><b>${game.actions.filter(a => a.priority === 0).length}</b><span>Disabled</span></div></div>`;
}
function feedItem(icon: string, title: string, detail: string, tag = "") {
  return `<article class="feed-item"><span class="feed-icon">${icon}</span><div class="feed-copy"><strong>${title}</strong><small>${detail}</small></div>${tag ? `<span class="feed-tag">${tag}</span>` : ""}</article>`;
}
function actionRelevant(a: Action) {
 const needs=game.needs;
 if(a.id==="eat") return (needs.hunger??100)<78;
 if(a.id==="sleep") return (needs.energy??100)<76;
 if(a.id==="shower") return (needs.hygiene??100)<72;
 if(a.id==="work") { const e=game.employments.find(x=>x.jobId===game.selectedJobId); const j=jobs.find(x=>x.id===game.selectedJobId); return !!e&&!!j&&(e.period!==currentWeek()||e.hours<j.weeklyHours); }
 if(a.id==="study") { const e=game.enrolments.find(x=>x.courseId===game.selectedCourseId); const c=courses.find(x=>x.id===game.selectedCourseId); return !!e&&!!c&&e.progressMinutes<c.totalHours*60&&(e.period!==currentMonth()||e.monthHours<c.monthlyHours); }
 if(a.id==="workout") return (needs.energy??0)>40 && game.skillLevels.fitness<75;
 if(a.id==="movie") return (needs.mood??100)<65 || (needs.comfort??100)<65;
 return false;
}
function activityAverageGraph() {
 const colors=["#9b8cff","#55c99a","#55a9e8","#e8ad55","#e879a8","#63c5c7","#b7cf65"];
 const rows=game.actions.map(a=>({a,avg:game.activityStats[a.id]?.sessions?game.activityStats[a.id].totalMinutes/game.activityStats[a.id].sessions:0})).filter(x=>x.avg>0);
 if(!rows.length) return `<section class="panel activity-average"><div class="section-title"><div><h2>Average activity time</h2><p>Average minutes per completed session</p></div></div><p class="page-note">Complete activities to build your history.</p></section>`;
 const max=Math.max(1,...rows.map(x=>x.avg));
 return `<section class="panel activity-average"><div class="section-title"><div><h2>Average activity time</h2><p>Average minutes per completed session</p></div><span>${rows.length} ACTIVITIES</span></div><div class="activity-bars">${rows.map((x,i)=>`<div class="activity-bar-row"><span class="activity-bar-label">${x.a.name}</span><div class="activity-bar-track"><i style="width:${Math.max(2,x.avg/max*100)}%;background:${colors[i%colors.length]}"></i></div><b>${Math.round(x.avg)} min</b></div>`).join("")}</div></section>`;
}
function prioritiesView() {
 const groups=[...new Set(game.actions.map(a=>a.category))];
 return `<section class="panel priority-guide"><div class="panel-heading"><div><h1>Daily priorities</h1><p>All activities stay available here. 1 is highest; – disables automatic selection.</p></div></div><p class="page-note">The character will travel to work, study, home and cinema when required. Actions that cannot currently be completed are skipped until eligible.</p></section>
 ${groups.map(group=>`<section class="priority-list-group"><h2>${group}</h2>${game.actions.filter(a=>a.category===group).map(a=>{const eligible=canStart(a,true);const target=activityTargetLocation(a);const locationNote=target&&target!==game.city.locationId?` · travels to ${cityLocations.find(x=>x.id===target)?.name??target}`:"";return `<div class="priority-row"><div class="priority-row-copy"><strong>${a.name}</strong><small>${eligible?`Ready${locationNote}`:"Currently unavailable"}</small></div>${priorityControl(a)}</div>`;}).join("")}</section>`).join("")}
 <p class="page-note">Priorities are saved and apply as soon as the activity becomes eligible.</p>`;
}
function characterView() {
  const traits = game.traits.map(id => `<article class="trait-card"><div class="trait-card-heading"><strong>${traitInfo[id].name}</strong><span>${traitInfo[id].description}</span></div><div class="drive-grid"><div><small>PERSONAL NEEDS</small><p>${traitInfo[id].needs}</p></div><div><small>WANTS</small><p>${traitInfo[id].wants}</p></div></div></article>`).join("");
  return `${fulfilmentPanel()}<section class="panel"><div class="panel-heading"><div><h2>Personality & personal drives</h2><p>Traits change the needs that drive your character.</p></div><small>TEST PROFILE</small></div><div class="trait-list">${traits}</div></section>
  <section class="panel skills-card"><div class="panel-heading"><div><h1>Character skills</h1><p>Skills grow through practice and slowly decay without it.</p></div></div><div class="skills-grid">${(Object.keys(skillNames) as SkillKey[]).map(key => `<div class="skill"><div><span>${skillNames[key]}</span><b>${Math.floor(game.skillLevels[key])}</b></div><div class="skill-track"><i style="width:${Math.min(100, game.skillLevels[key])}%"></i></div></div>`).join("")}</div></section>
  <section class="panel"><div class="panel-heading"><div><h2>Character needs</h2><p>Current condition</p></div></div><div class="needs character-needs">${activeNeedKeys(game.traits).map(key => needBar(key)).join("")}</div></section>`;
}
const neighbourhoods = [
 { id: "centre", name: "City Centre", character: "Busy streets, shops and services.", zone: 0, rent: 950 },
 { id: "residential", name: "Residential", character: "Everyday homes and local amenities.", zone: 1, rent: 650 },
 { id: "suburbs", name: "Outer Suburbs", character: "Quieter streets with more space.", zone: 2, rent: 480 },
 { id: "industrial", name: "Industrial Quarter", character: "Warehouses, workshops and logistics.", zone: 3, rent: 520 }
];
const cityLocations: CityLocation[] = [
 { id: "home", name: "Your apartment", neighbourhood: "residential", kind: "Home", description: "Your current place to rest and recharge.", x: 42, y: 54 },
 { id: "market", name: "Corner Market", neighbourhood: "centre", kind: "Shopping", description: "Buy everyday essentials and groceries.", x: 38, y: 35 },
 { id: "civic", name: "Civic Services", neighbourhood: "centre", kind: "Workplace", description: "Offices and public services.", x: 52, y: 28 },
 { id: "cinema", name: "Grand Cinema", neighbourhood: "centre", kind: "Entertainment", description: "Catch a film and unwind.", x: 70, y: 34 },
 { id: "deli", name: "Daily Deli", neighbourhood: "residential", kind: "Food", description: "A local kitchen and takeaway.", x: 24, y: 55 },
 { id: "park", name: "Riverside Park", neighbourhood: "suburbs", kind: "Leisure", description: "Open space for walks and fresh air.", x: 18, y: 19 },
 { id: "logistics", name: "North Logistics", neighbourhood: "industrial", kind: "Workplace", description: "Warehousing and distribution.", x: 82, y: 72 },
 { id: "college", name: "Community College", neighbourhood: "suburbs", kind: "Education", description: "Classes, courses and study spaces.", x: 69, y: 15 },
 { id: "furniture", name: "Home & Office Furnishings", neighbourhood: "centre", kind: "Furniture store", description: "Furniture for apartments, houses and offices.", x: 64, y: 47 },
 { id: "office", name: "Your Office", neighbourhood: "industrial", kind: "Property", description: "Your own business premises and workspace.", x: 89, y: 83 },
 { id: "cafe", name: "Corner Café", neighbourhood: "centre", kind: "Food & drink", description: "Coffee, snacks and a place to sit awhile.", x: 58, y: 36 },
 { id: "restaurant", name: "The Lantern Restaurant", neighbourhood: "centre", kind: "Dining", description: "Sit-down meals and an evening out.", x: 62, y: 50 },
 { id: "gym", name: "City Fitness Club", neighbourhood: "suburbs", kind: "Fitness", description: "Train, shower and build fitness.", x: 16, y: 29 },
 { id: "nightlife", name: "The Night Owl", neighbourhood: "industrial", kind: "Nightlife", description: "Meet people and enjoy a late night.", x: 86, y: 63 },
 { id: "arcade", name: "Pixel Arcade", neighbourhood: "industrial", kind: "Entertainment", description: "Games, friendly competition and fun.", x: 70, y: 83 }
];
function moveHomeToNeighbourhood(id:string) {
 const anchors:Record<string,{x:number;y:number}>={centre:{x:52,y:43},residential:{x:31,y:61},suburbs:{x:22,y:22},industrial:{x:79,y:73}};
 const anchor=anchors[id]; if(!anchor)return;
 game.city.homeNeighbourhood=id;
 game.city.map.positions.home={x:Math.max(7,Math.min(93,anchor.x-5)),y:Math.max(7,Math.min(93,anchor.y+5))};
 const network=buildCityRoadNetwork(game.city.map.positions,game.city.map.seed);
 game.city.map.roads=network.roads;game.city.map.bends=network.bends;
 if(game.city.locationId==="home") game.city.selectedLocationId="home";
 addLog(`Moved your home to ${neighbourhoods.find(n=>n.id===id)?.name??id}. The city routes have been updated.`);
}
function cityRouteDistance(fromId:string,toId:string,homeNeighbourhood:string,map=game.city.map):number {
 const point=(id:string)=>map.positions[id];
 const distances=new Map<string,number>([[fromId,0]]),pending=new Set(Object.keys(map.positions));
 while(pending.size){let current:string|undefined,best=Infinity;for(const id of pending){const d=distances.get(id)??Infinity;if(d<best){best=d;current=id;}}
 if(!current||!Number.isFinite(best))break;if(current===toId)return best/10;pending.delete(current);
 for(const [a,b] of map.roads){const next=a===current?b:b===current?a:null;if(!next||!pending.has(next))continue;const p=point(current),q=point(next);if(!p||!q)continue;const candidate=best+Math.hypot(p.x-q.x,p.y-q.y);if(candidate<(distances.get(next)??Infinity))distances.set(next,candidate);}
 }return 0;
}

const furnitureCatalog: FurnitureItem[] = [
 { id: "bed", name: "Bed", area: 5, price: 350, description: "A proper bed improves sleep and recovery.", buff: "Sleep restores extra energy and comfort." },
 { id: "desk", name: "Work desk", area: 2, price: 180, description: "A dedicated workspace for focused study and planning.", buff: "Study and planning build skills faster." },
 { id: "sofa", name: "Sofa", area: 4, price: 280, description: "A comfortable place to unwind.", buff: "Unlocks a relaxation activity." },
 { id: "bookcase", name: "Bookcase", area: 1.5, price: 120, description: "A shelf of reference books and learning material.", buff: "Study improves stimulation." },
 { id: "kitchen", name: "Kitchen counter", area: 3, price: 240, description: "A usable food preparation area.", buff: "Home cooking restores extra hunger." },
 { id: "fitness", name: "Exercise equipment", area: 5, price: 520, description: "A compact home training setup.", buff: "Unlocks home training." }
];
const propertyDefinitions = { office: { id: "office", name: "Small office suite", kind: "office" as const, floorSize: 60, price: 6500, rooms:[{id:"workspace",name:"Open workspace",floorSize:40,furniture:[]},{id:"meeting",name:"Meeting room",floorSize:20,furniture:[]}] } };

const jobs: Job[] = [
  { id: "retail", title: "Shop Assistant", employer: "Corner Market", wage: 11, requirement: "communication", minimum: 0, weeklyHours: 20, description: "Serve customers, restock shelves and keep the shop tidy." },
  { id: "kitchen", title: "Kitchen Assistant", employer: "Daily Deli", wage: 12, requirement: "cooking", minimum: 5, weeklyHours: 16, description: "Prepare ingredients, clean stations and support the kitchen." },
  { id: "warehouse", title: "Warehouse Picker", employer: "North Logistics", wage: 13, requirement: "fitness", minimum: 8, weeklyHours: 24, description: "Pick, pack and organise outgoing orders." },
  { id: "office", title: "Junior Office Clerk", employer: "Civic Services", wage: 15, requirement: "accounting", minimum: 12, weeklyHours: 20, description: "Handle records, basic accounts and office administration." }
];
const courses: Course[] = [
 { id: "business-management", title: "Business Management Diploma", totalHours: 120, monthlyHours: 20, skill: "business" },
 { id: "accounting", title: "Accounting Certificate", totalHours: 90, monthlyHours: 15, skill: "accounting" },
 { id: "digital-skills", title: "Digital Skills Certificate", totalHours: 60, monthlyHours: 12, skill: "communication" }
];
function currentWeek() { return Math.floor((game.day - 1) / 7); }
function dayOfWeek() { return (game.day - 1) % 7; }
function isWeekend() { return dayOfWeek() >= 5; }
function weekdayName() { return ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][dayOfWeek()]; }
function currentMonth() { return Math.floor((game.day - 1) / 30); }
function workView() {
 const active=game.employments.map(e=>{const j=jobs.find(x=>x.id===e.jobId)!;if(e.period!==currentWeek()){e.period=currentWeek();e.hours=0;}return {e,j};});
 const offers=jobs.map(x=>{const eligible=game.skillLevels[x.requirement]>=x.minimum;const hired=game.employments.some(e=>e.jobId===x.id);return `<article class="job-card"><div class="job-head"><div><strong>${x.title}</strong><small>${x.employer} · €${x.wage.toFixed(2)}/hour</small></div><span class="job-requirement">${x.weeklyHours} h/week</span></div><p>${x.description}</p><button class="primary" data-apply="${x.id}" ${!eligible||hired?"disabled":""}>${hired?"Already employed":eligible?"Apply for job":`Need ${x.minimum} ${x.requirement}`}</button></article>`;}).join("");
 return `<section class="panel job-status"><div class="panel-heading"><div><h1>Employment</h1><p>Hold multiple jobs with weekly contracted hours. Automatic shifts run Monday–Friday, 08:00–18:00; weekends are reserved for recovery and personal time.</p><p class="page-note">Today: ${weekdayName()} · ${isWeekend()?"Weekend / recovery day":"Workday"}</p></div><span class="job-status-tag">${active.length} JOBS</span></div>${active.length?active.map(({e,j})=>`<div class="job-current"><div class="job-head"><div><strong>${j.title}</strong><small>${j.employer} · €${j.wage.toFixed(2)}/hour</small></div><b>${e.hours.toFixed(1)} / ${j.weeklyHours} h this week</b></div><div class="course-progress"><i style="width:${Math.min(100,e.hours/j.weeklyHours*100)}%"></i></div><p>${Math.max(0,j.weeklyHours-e.hours).toFixed(1)} hours remaining in this week's target.</p><div class="job-stats"><div><small>PERFORMANCE</small><b>${game.workPerformance}%</b></div><div><small>WEEKLY TARGET</small><b>${j.weeklyHours} h</b></div></div><button class="primary" data-select-job="${j.id}">${game.selectedJobId===j.id?"Selected for shifts":"Select for shifts"}</button><button class="text-button" data-quit-job="${j.id}">Resign</button></div>`).join(""):`<p class="job-intro">Apply to vacancies to build income. You can hold more than one job.</p>`}<h2>Available jobs</h2><div class="job-list">${offers}</div></section>`;
}
function educationView() {
 const cards=courses.map(c=>{const e=game.enrolments.find(x=>x.courseId===c.id);if(e&&e.period!==currentMonth()){e.period=currentMonth();e.monthHours=0;}const hours=e?e.progressMinutes/60:0;return `<article class="job-card"><div class="job-head"><div><strong>${c.title}</strong><small>${c.totalHours} total study hours · ${c.skill}</small></div><b>${e?`${e.monthHours.toFixed(1)} / ${c.monthlyHours} h this month`:"Not enrolled"}</b></div>${e?`<div class="course-progress"><i style="width:${Math.min(100,hours/c.totalHours*100)}%"></i></div><p>${hours.toFixed(1)} / ${c.totalHours} total hours · ${Math.max(0,c.monthlyHours-e.monthHours).toFixed(1)} monthly hours remaining.</p><button class="primary" data-select-course="${c.id}">${game.selectedCourseId===c.id?"Selected for study":"Select course"}</button><button class="text-button" data-drop-course="${c.id}">Withdraw</button>`:`<p>Monthly study target: ${c.monthlyHours} hours. Study at your own pace.</p><button class="primary" data-enrol-course="${c.id}">Enrol</button>`}</article>`;}).join("");
 return `<section class="panel course-card"><div class="panel-heading"><div><h1>Education</h1><p>Enrol in multiple courses and meet each monthly study target. Study at home or at Community College.</p></div><span>${game.enrolments.length} ENROLLED</span></div><div class="job-list">${cards}</div></section>`;
}
function cityService(id: string) {
 const services: Record<string,{label:string;minutes:number;cost:number;description:string}> = {
  home:{label:"Sleep for the night",minutes:480,cost:0,description:"Rest at home and recover energy."},
  deli:{label:"Buy and eat a meal",minutes:30,cost:12,description:"A fresh meal from the deli."},
  cafe:{label:"Coffee and a snack",minutes:35,cost:8,description:"Take a break with coffee and something small."},
  restaurant:{label:"Eat out",minutes:75,cost:28,description:"A proper sit-down meal and evening out."},
  cinema:{label:"Watch a film",minutes:120,cost:18,description:"A cinema visit and a proper break."},
  park:{label:"Take a park walk",minutes:30,cost:0,description:"A little exercise and fresh air."},
  gym:{label:"Gym session",minutes:60,cost:10,description:"A full workout at the fitness club."},
  nightlife:{label:"Socialise for the evening",minutes:120,cost:22,description:"Meet people, socialise and enjoy the evening."},
  arcade:{label:"Play arcade games",minutes:60,cost:14,description:"A fun break with games and friendly competition."},
  college:{label:"Study in the library",minutes:60,cost:0,description:"A focused study session away from home."}
 };
 return services[id];
}

function propertyForLocation(locationId: string) {
 return game.properties.find(p => locationId==="home" ? p.kind==="home" : p.id===locationId);
}
function usedFloor(property: Property) {
 return property.furniture.reduce((sum,id)=>sum+(furnitureCatalog.find(x=>x.id===id)?.area??0),0);
}
function usedRoomFloor(room: PropertyRoom) {
 return room.furniture.reduce((sum,id)=>sum+(furnitureCatalog.find(x=>x.id===id)?.area??0),0);
}
function hasFurniture(property: Property | undefined, id: string) { return !!property?.furniture.includes(id); }
function propertyInteriorView(property: Property) {
 const used=usedFloor(property),available=Math.max(0,property.floorSize-used);
 const rooms=property.rooms.map(room=>{const roomUsed=usedRoomFloor(room);return `<article class="property-room"><div class="property-room-heading"><strong>${room.name}</strong><small>${roomUsed.toFixed(1)} / ${room.floorSize} m²</small></div><div class="property-floor"><i style="width:${Math.min(100,roomUsed/room.floorSize*100)}%"></i></div><div class="furniture-list">${room.furniture.length?room.furniture.map(id=>{const item=furnitureCatalog.find(x=>x.id===id)!;return `<div><strong>${item.name}</strong><small>${item.area} m² · ${item.buff}</small></div>`;}).join(""):'<p class="page-note">No furniture placed.</p>'}</div></article>`;}).join("");
 return `<section class="panel property-interior"><div class="panel-heading"><div><h2>${property.name}</h2><p>${property.kind==="home"?"Your living space":"Your business workspace"} · ${property.owned?"Owned":"Rented"}</p></div><strong>${used}/${property.floorSize} m²</strong></div><div class="property-floor"><i style="width:${Math.min(100,used/property.floorSize*100)}%"></i></div><p class="page-note">${available.toFixed(1)} m² total floor space available</p><div class="property-rooms">${rooms}</div>${property.kind==="home"&&hasFurniture(property,"sofa")?'<button data-property-action="relax">Relax on the sofa · 30 min</button>':""}${property.kind==="office"&&hasFurniture(property,"desk")?'<button data-property-action="planning">Business planning · 60 min</button>':""}${property.kind==="home"&&hasFurniture(property,"fitness")?'<button data-property-action="training">Home training · 30 min</button>':""}</section>`;
}

function cityView() {
 const current=cityLocations.find(x=>x.id===game.city.locationId) ?? cityLocations[0];
 const home=neighbourhoods.find(x=>x.id===game.city.homeNeighbourhood) ?? neighbourhoods[1];
 const officeOwned=game.properties.some(p=>p.id==="office");
 const visible=cityLocations.filter(x=>x.id!=="office"||officeOwned);
 const selected=visible.find(x=>x.id===game.city.selectedLocationId) ?? current;
 const pos=game.city.map.positions;
 const allPositions=Object.values(pos); const allX=allPositions.map(p=>p.x),allY=allPositions.map(p=>p.y);
 const minX=Math.min(...allX)-8,maxX=Math.max(...allX)+8,minY=Math.min(...allY)-8,maxY=Math.max(...allY)+8;
 const mapPoint=(id:string)=>({x:7+(pos[id].x-minX)/(maxX-minX)*86,y:7+(pos[id].y-minY)/(maxY-minY)*86});
 const mapDistance=(a:string,b:string)=>cityRouteDistance(a,b,game.city.homeNeighbourhood,game.city.map);

 const roads=game.city.map.roads.filter(([a,b])=>(a.startsWith("street-")||visible.some(p=>p.id===a))&&(b.startsWith("street-")||visible.some(p=>p.id===b))).map(([a,b])=>{const p=mapPoint(a),q=mapPoint(b);return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;}).join("");
 const nodes=visible.map(p=>`<button class="city-map-node ${p.id===game.city.locationId?"is-here":""} ${cityPopupOpen&&p.id===selected.id?"is-selected":""} ${p.id==="home"?"is-home":""}" aria-label="${p.name}" style="left:${mapPoint(p.id).x}%;top:${mapPoint(p.id).y}%" data-map-node="${p.id}"><i></i><span>${p.name}</span></button>`).join("");
 const distance=mapDistance(current.id,selected.id); const walk=Math.max(3,Math.round(4+distance*7)); const bus=Math.max(2,Math.round(2+distance*3)); const fare=Number((1.5+distance*.55).toFixed(2));
 const service=cityService(selected.id); const property=propertyForLocation(selected.id);
 const interior=property?propertyInteriorView(property):"";
 const market=selected.id==="market"?`<div class="city-popup-actions"><p>Pantry: <strong>${game.groceries} portions</strong></p><button data-buy-groceries="5" ${game.running||game.active||game.cash<20?"disabled":""}>Buy 5 · €20</button><button data-buy-groceries="12" ${game.running||game.active||game.cash<42?"disabled":""}>Buy 12 · €42</button></div>`:"";
 const furniture=selected.id==="furniture"?`<div class="furniture-shop-list">${furnitureCatalog.map(item=>`<article><div><strong>${item.name}</strong><small>${item.area} m² · €${item.price}</small><p>${item.description}</p></div><div class="furniture-buy-options">${game.properties.map(p=>p.rooms.map(room=>{const fits=usedRoomFloor(room)+item.area<=room.floorSize;return `<button data-buy-furniture="${item.id}" data-property="${p.id}" data-room="${room.id}" ${game.running||game.active||game.cash<item.price||!fits?"disabled":""}>${p.name} · ${room.name} · ${fits?"Place":"Full"}</button>`}).join("")).join("")}</div></article>`).join("")}</div>`:"";
 const office=selected.id==="civic"?`<div class="city-popup-actions"><strong>Small office suite · 60 m² · €6,500</strong><button data-buy-office ${officeOwned||game.cash+game.bank<6500||game.running||game.active?"disabled":""}>${officeOwned?"Already owned":"Purchase office"}</button></div>`:"";
 const areas=selected.id==="home"?`<div class="city-neighbourhoods">${neighbourhoods.map(n=>`<button class="city-neighbourhood ${n.id===home.id?"selected":""}" data-home-neighbourhood="${n.id}"><strong>${n.name}</strong><small>${n.character}</small><span>Rent €${n.rent}/month</span></button>`).join("")}</div>`:"";
 return `<section class="city-map-panel"><div class="city-map"><div class="city-map-world"><svg class="city-map-roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${roads}</svg>${nodes}</div><div class="city-map-hint">Drag to move · Pinch or scroll to zoom</div></div></section>${cityPopupOpen?`<section class="panel city-location-popup" role="dialog" aria-label="${selected.name}"><div class="sheet-handle" aria-hidden="true"></div><div class="city-popup-heading"><div><small>${selected.kind.toUpperCase()} ${selected.id===current.id?"· CURRENT LOCATION":""}</small><h2>${selected.name}</h2><p>${selected.description}</p></div><button class="sheet-close" data-close-sheet aria-label="Close">✕</button></div><div class="city-popup-travel"><span>${selected.id===current.id?"You are here":`${walk} min walk · ${bus} min bus`}</span>${selected.id===current.id?"":`<button data-travel="${selected.id}" data-mode="walk" ${game.running||game.active?"disabled":""}>Walk · Free</button><button data-travel="${selected.id}" data-mode="bus" ${game.running||game.active||game.cash<fare?"disabled":""}>Bus · €${fare.toFixed(2)}</button>`}</div>${service?`<div class="city-popup-actions"><p>${service.description}</p><button data-city-service="${selected.id}" ${game.running||game.active||game.cash<service.cost?"disabled":""}>${service.label}${service.cost?` · €${service.cost}`:" · Free"}</button></div>`:""}${market}${office}${interior}${furniture}${areas}</section>`:""}`;
}
function financeView() {
 const total=game.cash+game.bank;
 return `<section class="finance-summary">
  <article class="panel finance-total"><span>TOTAL MONEY</span><strong>€${total.toFixed(2)}</strong><small>Wallet + bank balance</small></article>
  <div class="finance-balances">
   <article class="panel finance-balance"><span>WALLET</span><strong>€${game.cash.toFixed(2)}</strong><small>Available for daily spending</small></article>
   <article class="panel finance-balance"><span>BANK</span><strong>€${game.bank.toFixed(2)}</strong><small>Stored savings</small></article>
  </div>
 </section>
 <section class="panel finance-transfer"><div class="panel-heading"><div><h2>Move money</h2><p>Transfer between your wallet and bank instantly.</p></div></div>
  <label class="finance-amount">Amount (€)<input id="transfer-amount" type="number" min="0.01" max="${Math.max(game.cash,game.bank).toFixed(2)}" step="0.01" value="50" inputmode="decimal"></label>
  <div class="finance-actions"><button class="finance-button" data-transfer="deposit">Wallet → Bank</button><button class="finance-button secondary" data-transfer="withdraw">Bank → Wallet</button></div>
 </section>
 <section class="panel finance-history"><div class="panel-heading"><div><h2>Recent money activity</h2><p>Latest income and transfers</p></div></div>
  <div class="feed-list">${game.log.filter(x=>/paid €|transfer|moved €|reward/i.test(x)).slice(0,5).map(x=>feedItem("€",x,"Money")).join("") || '<p class="page-note">Your income and transfers will appear here as you play.</p>'}</div>
 </section>`;
}
function placeholderView(page: string) {
 const descriptions: Record<string,string> = { city: "Explore neighbourhoods, destinations, shops and transport here." };
 return `<section class="panel placeholder-panel"><div class="placeholder-symbol">${page === "city" ? "⌖" : "▤"}</div><h1>${pageTitles[page]}</h1><p>${descriptions[page] ?? "This section is planned."}</p><span>Planned feature · Not implemented yet</span></section>`;
}
function selectMapNode(id?: string) {
 if(!id || !cityLocations.some(x=>x.id===id) || (id==="office" && !game.properties.some(p=>p.id==="office"))) return;
 game.city.selectedLocationId=id; openCityPopup(); save(); render();
}
function setupCityMapGestures() {
 const viewport=app.querySelector<HTMLElement>(".city-map");const world=app.querySelector<HTMLElement>(".city-map-world");
 if(!viewport||!world)return;
 const MIN=.65,MAX=4;
 let {scale,tx,ty}=mapCamera;const pointers=new Map<number,{x:number;y:number}>();
 // Gesture anchor: world point under the fingers' midpoint at gesture start, plus start spread.
 let anchor:{wx:number;wy:number;spread:number;scale:number}|null=null;let moved=false;let downAt={x:0,y:0};
 const clampPan=()=>{const w=viewport.clientWidth,h=viewport.clientHeight,m=60;tx=Math.min(w-m,Math.max(m-w*scale,tx));ty=Math.min(h-m,Math.max(m-h*scale,ty));};
 const apply=()=>{clampPan();mapCamera.scale=scale;mapCamera.tx=tx;mapCamera.ty=ty;world.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;};
 apply();
 const local=(x:number,y:number)=>{const r=viewport.getBoundingClientRect();return {x:x-r.left,y:y-r.top};};
 const centre=()=>{const p=[...pointers.values()];const c={x:p.reduce((a,q)=>a+q.x,0)/p.length,y:p.reduce((a,q)=>a+q.y,0)/p.length};return local(c.x,c.y);};
 const spread=()=>{const p=[...pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);};
 const reanchor=()=>{if(!pointers.size){anchor=null;return;}const c=centre();anchor={wx:(c.x-tx)/scale,wy:(c.y-ty)/scale,spread:spread(),scale};};
 viewport.addEventListener("pointerdown",e=>{
  // isPrimary = first finger of a new gesture: drop any finger whose lift we never heard about.
  if(e.isPrimary)pointers.clear();
  if(!pointers.size){moved=false;downAt={x:e.clientX,y:e.clientY};}
  // Don't capture when starting on a building, so its click still fires on a plain tap.
  if(!(e.target as HTMLElement).closest("button")) viewport.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>1)moved=true;reanchor();
 });
 viewport.addEventListener("pointermove",e=>{
  if(!pointers.has(e.pointerId)||!anchor)return;e.preventDefault();
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(Math.abs(e.clientX-downAt.x)+Math.abs(e.clientY-downAt.y)>8)moved=true;
  if(!moved)return;
  const c=centre();
  if(pointers.size>1&&anchor.spread>0)scale=Math.max(MIN,Math.min(MAX,anchor.scale*spread()/anchor.spread));
  tx=c.x-anchor.wx*scale;ty=c.y-anchor.wy*scale;apply();
 });
 const end=(e:PointerEvent)=>{
  if(!pointers.has(e.pointerId))return;
  const tap=e.type==="pointerup"&&pointers.size===1&&!moved;
  const node=(e.target as HTMLElement).closest<HTMLElement>("[data-map-node]");
  pointers.delete(e.pointerId);reanchor();
  // Select on pointerup rather than click: Chrome can swallow the click of a tap that follows a drag.
  if(tap)node?selectMapNode(node.dataset.mapNode):closeCityPopup();
 };
 viewport.addEventListener("pointerup",end);viewport.addEventListener("pointercancel",end);viewport.addEventListener("lostpointercapture",end);
 // Pointer clicks on buildings were already handled on pointerup; let only keyboard clicks (detail 0) through.
 viewport.addEventListener("click",e=>{if(e.detail!==0&&(e.target as HTMLElement).closest("[data-map-node]")){e.stopPropagation();e.preventDefault();}},true);
 viewport.addEventListener("wheel",e=>{e.preventDefault();const next=Math.max(MIN,Math.min(MAX,scale*(e.deltaY<0?1.12:.89)));const p=local(e.clientX,e.clientY),ratio=next/scale;tx=p.x-(p.x-tx)*ratio;ty=p.y-(p.y-ty)*ratio;scale=next;apply();},{passive:false});
}
// --- Home dashboard adapter (src/ui/dashboard.ts) ---
const jobLevelNames=["Junior","Senior","Supervisor","Manager"];
function moodValue(){ const v=Object.values(game.needs); return v.length?v.reduce((a,b)=>a+b,0)/v.length:50; }
function snapshotDay(){ pushHistory(game.history ??= [], { day: game.day, cash: game.cash, bank: game.bank, mood: moodValue(), fulfilment: game.fulfilment, needs: { ...game.needs } }); }
function dashData(): DashData {
 const current=cityLocations.find(x=>x.id===game.city.locationId) ?? cityLocations[0];
 const officeOwned=game.properties.some(p=>p.id==="office");
 const next=game.actions.filter(a=>a.priority>0&&actionRelevant(a)).sort((a,b)=>a.priority-b.priority).map(a=>a.name);
 const travel=game.city.travel;
 return {
  day: game.day, clock: clock(game.minute),
  now: { title: travel?`Travelling to ${cityLocations.find(x=>x.id===travel.target)?.name??"destination"}`:game.active?game.current:"Free time",
   detail: travel?`${Math.ceil(travel.remaining)} min`:game.active?`${Math.ceil(game.active.remaining)} min`:current.name,
   progress: travel?(1-travel.remaining/travel.total)*100:game.active?(1-game.active.remaining/game.active.total)*100:0, next },
  needs: activeNeedKeys(game.traits).map(k=>({ id:k, label:needDefinitions[k].label, value:game.needs[k]??0 })),
  mood: moodValue(), fulfilment: game.fulfilment, fulfilmentTier: fulfilmentTier(Math.round(game.fulfilment)),
  skills: Object.entries(game.skillLevels).filter(([k])=>skillNames[k]).map(([id,level])=>({ id, label:skillNames[id], level })),
  log: game.log,
  jobs: game.employments.map(e=>{ const j=jobs.find(x=>x.id===e.jobId); return { id:e.jobId, title:j?.title??e.jobId, employer:j?.employer??"", level:jobLevelNames[e.level]??"", hours:e.period===currentWeek()?e.hours:0, quota:j?.weeklyHours??0 }; }),
  study: game.enrolments.map(e=>{ const c=courses.find(x=>x.id===e.courseId); return { id:e.courseId, title:c?.title??e.courseId, hours:e.period===currentMonth()?e.monthHours:0, quota:c?.monthlyHours??0, progress:c?e.progressMinutes/(c.totalHours*60)*100:0 }; }),
  cash: game.cash, bank: game.bank,
  properties: game.properties.map(p=>({ id:p.id, name:p.name, used:usedFloor(p), total:p.floorSize, owned:p.owned })),
  pantry: game.groceries,
  places: cityLocations.filter(x=>x.id!=="office"||officeOwned).map(p=>({ id:p.id, name:p.name, here:p.id===current.id, minutes:Math.max(3,Math.round(4+cityRouteDistance(current.id,p.id,game.city.homeNeighbourhood,game.city.map)*7)) })),
  history: game.history ?? []
 };
}
const dashHost = {
 data: dashData,
 state: () => game.dashboard!,
 save,
 rerender: () => render(),
 go: (link: string, tileType: string) => {
  leaveDashboard();
  if (link.startsWith("city:")) { const id=link.slice(5); activePage="city"; if(cityLocations.some(x=>x.id===id)){ game.city.selectedLocationId=id; openCityPopup(); } save(); render(); return; }
  const tab=link.replace(/^(tab|sheet):/,"");
  const page=tileType==="work_week"||tileType==="job"?"work":tileType==="study_month"?"education":({ do:"priorities", life:"character", money:"finance", city:"city", biz:"home", job_centre:"work" } as Record<string,string>)[tab];
  if(tab==="build"){ activePage="city"; game.city.selectedLocationId="home"; openCityPopup(); render(); return; }
  activePage=page??"home"; render();
 }
};
function render() {
  const progress = game.active ? Math.round((1 - game.active.remaining / game.active.total) * 100) : 0;
  let pageContent = activePage === "home" ? dashboardPage(dashHost) : activePage === "priorities" ? prioritiesView() : activePage === "character" ? characterView() : activePage === "education" ? educationView() : activePage === "work" ? workView() : activePage === "finance" ? financeView() + activityAverageGraph() : activePage === "city" ? cityView() : placeholderView(activePage);
  app.innerHTML = `<main class="shell ${activePage==="city"?"city-mode":""}">
    <header class="top"><div class="header-current-task"><small>CURRENT TASK</small><strong id="current-activity">${game.city.travel?`Travelling to ${cityLocations.find(x=>x.id===game.city.travel!.target)?.name??"destination"}`:game.current}</strong><span id="activity-remaining">${game.city.travel?`${Math.ceil(game.city.travel.remaining)} min travel remaining`:game.active?`${Math.ceil(game.active.remaining)} min remaining`:"Ready for the next activity"}</span><div class="activity-progress" id="activity-progress" style="${game.active||game.city.travel?"":"display:none"}"><i style="width:${game.active?Math.round((1-game.active.remaining/game.active.total)*100):game.city.travel?Math.round((1-game.city.travel.remaining/game.city.travel.total)*100):0}%"></i></div></div><div class="header-brand"><div class="brand">OPEN<span>LATE</span></div><div class="sub">DAY <span id="day">${game.day}</span> · <span id="clock">${clock(game.minute)}</span></div></div><button class="header-menu" data-page="home">Menu</button><div class="money"><small>WALLET</small><strong id="wallet">€${game.cash.toFixed(0)}</strong><small>BANK <span id="bank">${game.bank.toFixed(0)}</span></small></div></header>
    <section class="status-strip"><div class="needs">${activeNeedKeys(game.traits).map(key=>needBar(key)).join("")}</div>
      <div class="hero"><div class="time-controls"><button id="run" class="primary">${game.running ? "Pause" : "Play"}</button><label>Speed<select id="speed">${[1,2,5,10,30,60].map(s => `<option value="${s}" ${game.speed === s ? "selected" : ""}>${s}×</option>`).join("")}</select></label></div></div>
    </section>
    <div class="workspace"><aside class="side-nav"><div class="nav-caption">GAME</div>${[["home","⌂","Overview"],["priorities","◎","Priorities"],["character","♙","Character"],["education","▤","Education"],["work","▣","Work"],["city","⌖","City"],["finance","€","Finance"]].map(([id,icon,label]) => `<button data-page="${id}" class="${activePage===id?"active":""}"><span>${icon}</span>${label}${id==="priorities"?`<em>${game.actions.filter(a=>a.priority>0).length}</em>`:""}</button>`).join("")}<div class="nav-foot"><button id="reset" class="text-button">Reset save</button></div></aside>
      <section class="page-area"><div class="mobile-page-title"><span>${pageTitles[activePage] ?? "Overview"}</span><button data-page="priorities">◎ Priorities</button></div>${pageContent}</section>
    </div>
    <nav class="bottom-nav">${[["home","⌂","Home"],["priorities","◎","Tasks"],["character","♙","Person"],["work","▣","Work"],["city","⌖","City"]].map(([id,icon,label]) => `<button data-page="${id}" class="${activePage===id?"active":""}"><span>${icon}</span><small>${label}</small></button>`).join("")}</nav>
    <footer><span>OpenLate · Web prototype</span><span>Autosaved</span></footer>
  </main>`;
  setupCityMapGestures();
  if (activePage === "home") bindDashboard(app);
  app.querySelectorAll<HTMLButtonElement>("[data-apply]").forEach(b => b.addEventListener("click", () => { const job = jobs.find(x => x.id === b.dataset.apply); if (!job || game.employments.some(e => e.jobId === job.id) || game.skillLevels[job.requirement] < job.minimum) return; game.employments.push({ jobId: job.id, hours: 0, period: currentWeek(), totalHours: 0, level: 0 }); game.jobId = game.jobId ?? job.id; game.selectedJobId = job.id; game.workPerformance = 100; addLog(`Hired as ${job.title} at ${job.employer} (${job.weeklyHours} h/week).`); save(); render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-quit-job]").forEach(b => b.addEventListener("click", () => { const id=b.dataset.quitJob; const job=jobs.find(x=>x.id===id); if(id&&confirm(`Resign from ${job?.employer ?? "this job"}?`)){game.employments=game.employments.filter(e=>e.jobId!==id);if(game.selectedJobId===id)game.selectedJobId=game.employments[0]?.jobId??null;game.jobId=game.employments[0]?.jobId??null;addLog(`You resigned from ${job?.employer??"your job"}.`);save();render();} }));
  app.querySelectorAll<HTMLButtonElement>("[data-select-job]").forEach(b=>b.addEventListener("click",()=>{game.selectedJobId=b.dataset.selectJob??null;save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-enrol-course]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.enrolCourse;if(id&&!game.enrolments.some(e=>e.courseId===id)){game.enrolments.push({courseId:id,progressMinutes:0,monthHours:0,period:currentMonth()});game.selectedCourseId=id;addLog(`Enrolled in ${courses.find(c=>c.id===id)?.title}.`);save();render();}}));
  app.querySelectorAll<HTMLButtonElement>("[data-select-course]").forEach(b=>b.addEventListener("click",()=>{game.selectedCourseId=b.dataset.selectCourse??null;save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-drop-course]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.dropCourse;if(id){game.enrolments=game.enrolments.filter(e=>e.courseId!==id);if(game.selectedCourseId===id)game.selectedCourseId=game.enrolments[0]?.courseId??null;addLog(`Withdrew from ${courses.find(c=>c.id===id)?.title??"course"}.`);save();render();}}));
  app.querySelectorAll<HTMLButtonElement>("[data-page]").forEach(b => b.addEventListener("click", () => { if(activePage==="home") leaveDashboard(); activePage = b.dataset.page ?? "home"; if(cityPopupOpen){ cityPopupOpen=false; if(history.state?.rtSheet) history.replaceState(null,""); } render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-priority]").forEach(b => b.addEventListener("click", () => { const a = game.actions.find(x => x.id === b.dataset.action)!; a.priority = Number(b.dataset.priority) as Priority; save(); render(); }));
  app.querySelectorAll<HTMLSelectElement>("[data-variant]").forEach(s => s.addEventListener("change", () => { const a = game.actions.find(x => x.id === s.dataset.variant)!; a.selectedVariant = s.value; save(); render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-do]").forEach(b => b.addEventListener("click", () => { if (!game.active) { startActivity(game.actions.find(x => x.id === b.dataset.do)!); render(); } }));
  app.querySelectorAll<HTMLButtonElement>("[data-home-neighbourhood]").forEach(b => b.addEventListener("click", () => {
    if(game.active || game.running) return;
    const id=b.dataset.homeNeighbourhood; if(!neighbourhoods.some(n=>n.id===id)) return;
    moveHomeToNeighbourhood(id!);
    save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-buy-office]").forEach(b => b.addEventListener("click", () => {
    if(game.running || game.active || game.city.locationId!=="civic" || game.properties.some(p=>p.id==="office")) return;
    const price=propertyDefinitions.office.price; if(game.cash+game.bank<price) return;
    const fromBank=Math.min(game.bank,price); game.bank-=fromBank; game.cash-=price-fromBank;
    game.properties.push({id:"office",name:propertyDefinitions.office.name,kind:"office",floorSize:propertyDefinitions.office.floorSize,owned:true,furniture:[],rooms:structuredClone(propertyDefinitions.office.rooms)});
    addLog(`Purchased a ${propertyDefinitions.office.floorSize} m² office for €${price.toLocaleString("en-IE")}.`); save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-buy-furniture]").forEach(b => b.addEventListener("click", () => {
    if(game.running || game.active || game.city.locationId!=="furniture") return;
    const item=furnitureCatalog.find(x=>x.id===b.dataset.buyFurniture); const property=game.properties.find(x=>x.id===b.dataset.property);
    const room=property?.rooms.find(x=>x.id===b.dataset.room);
    if(!item || !property || !room || game.cash<item.price || usedRoomFloor(room)+item.area>room.floorSize) return;
    game.cash-=item.price; property.furniture.push(item.id); room.furniture.push(item.id);
    addLog(`Bought ${item.name} for ${property.name} (€${item.price.toFixed(2)}; ${item.area} m²).`); save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-property-action]").forEach(b => b.addEventListener("click", () => {
    if(game.running || game.active) return;
    const property=propertyForLocation(game.city.locationId); const action=b.dataset.propertyAction;
    if(!property) return;
    if(action==="relax" && property.kind==="home" && hasFurniture(property,"sofa")) {
      tickNeeds(30); advanceClock(30);
      if("mood" in game.needs) game.needs.mood=clamp(game.needs.mood+14);
      if("comfort" in game.needs) game.needs.comfort=clamp(game.needs.comfort+22);
      addLog("Relaxed on the sofa for 30 minutes.");
    } else if(action==="planning" && property.kind==="office" && hasFurniture(property,"desk")) {
      tickNeeds(60); advanceClock(60); gainSkill("business",3); gainSkill("accounting",2);
      if("purpose" in game.needs) game.needs.purpose=clamp(game.needs.purpose+12);
      if("stimulation" in game.needs) game.needs.stimulation=clamp(game.needs.stimulation+10);
      addLog("Completed a 60-minute business planning session in your office.");
    } else if(action==="training" && property.kind==="home" && hasFurniture(property,"fitness")) {
      tickNeeds(30); advanceClock(30); gainSkill("fitness",3);
      if("mood" in game.needs) game.needs.mood=clamp(game.needs.mood+8);
      addLog("Completed a 30-minute home training session.");
    } else return;
    save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-buy-groceries]").forEach(b => b.addEventListener("click", () => {
    if(game.running || game.active || game.city.locationId!=="market") return;
    const quantity=Number(b.dataset.buyGroceries); const prices:Record<number,number>={5:20,12:42}; const cost=prices[quantity];
    if(!cost || game.cash<cost) return;
    game.cash-=cost; game.groceries+=quantity; addLog(`Bought ${quantity} grocery portions for €${cost.toFixed(2)}.`); save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-city-service]").forEach(b => b.addEventListener("click", () => {
    if(game.running || game.active || b.dataset.cityService!==game.city.locationId) return;
    const id=b.dataset.cityService!; const service=cityService(id); if(!service || game.cash<service.cost) return;
    game.cash-=service.cost; tickNeeds(service.minutes); advanceClock(service.minutes);
    if((id==="deli"||id==="restaurant") && "hunger" in game.needs) game.needs.hunger=clamp(game.needs.hunger+(id==="restaurant"?42:30));
    if(id==="cafe"){if("energy" in game.needs)game.needs.energy=clamp(game.needs.energy+8);if("mood" in game.needs)game.needs.mood=clamp(game.needs.mood+7);}
    if(id==="restaurant"){if("mood" in game.needs)game.needs.mood=clamp(game.needs.mood+14);if("comfort" in game.needs)game.needs.comfort=clamp(game.needs.comfort+16);}
    if(id==="gym"){gainSkill("fitness",3);if("mood" in game.needs)game.needs.mood=clamp(game.needs.mood+8);}
    if(id==="nightlife"||id==="arcade"){if("mood" in game.needs)game.needs.mood=clamp(game.needs.mood+20);if("comfort" in game.needs)game.needs.comfort=clamp(game.needs.comfort+12);if("stimulation" in game.needs)game.needs.stimulation=clamp(game.needs.stimulation+18);}

    if(id==="cinema"){ if("mood" in game.needs) game.needs.mood=clamp(game.needs.mood+25); if("comfort" in game.needs) game.needs.comfort=clamp(game.needs.comfort+16); }
    if(id==="park"){ if("mood" in game.needs) game.needs.mood=clamp(game.needs.mood+12); if("comfort" in game.needs) game.needs.comfort=clamp(game.needs.comfort+8); gainSkill("fitness",1); }
    if(id==="college"){ if("stimulation" in game.needs) game.needs.stimulation=clamp(game.needs.stimulation+15); if("routine" in game.needs) game.needs.routine=clamp(game.needs.routine+4); gainSkill("discipline",1); gainSkill("business",2); }
    addLog(`${service.label} at ${cityLocations.find(x=>x.id===id)?.name}. ${service.minutes} minutes${service.cost?`, €${service.cost.toFixed(2)}`:""}.`); save(); render();
  }));
  // Pointer taps are handled in setupCityMapGestures; this keeps keyboard (Enter/Space) working.
  app.querySelectorAll<HTMLButtonElement>("[data-map-node]").forEach(b => b.addEventListener("click", () => selectMapNode(b.dataset.mapNode)));
  app.querySelectorAll<HTMLButtonElement>("[data-close-sheet]").forEach(b=>b.addEventListener("click",closeCityPopup));
  app.querySelectorAll<HTMLButtonElement>("[data-travel]").forEach(b => b.addEventListener("click", () => {
    if(game.active || game.running) return;
    const destination=cityLocations.find(x=>x.id===b.dataset.travel); if(!destination || destination.id===game.city.locationId) return;
    const from=cityLocations.find(x=>x.id===game.city.locationId) ?? cityLocations[0];
    const distance=cityRouteDistance(from.id,destination.id,game.city.homeNeighbourhood,game.city.map);
    if(!Number.isFinite(distance) || (from.id!==destination.id && distance<=0)) { addLog(`No road route to ${destination.name}. Try another destination.`); save(); render(); return; }
    const mode=b.dataset.mode==="bus"?"bus":"walk";
    const minutes=mode==="bus"?Math.max(2,Math.round(2+distance*3)):Math.max(3,Math.round(4+distance*7)); const fare=mode==="bus"?Number((1.5+distance*.55).toFixed(2)):0;
    if(game.cash<fare) return;
    game.cash-=fare;
    game.city.travel={target:destination.id,remaining:minutes,total:minutes};
    addLog(`Started travelling to ${destination.name} by ${mode} (${minutes} min).`);
    save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-transfer]").forEach(b => b.addEventListener("click", () => {
    const input=app.querySelector<HTMLInputElement>("#transfer-amount");
    const amount=Number(input?.value);
    if (!Number.isFinite(amount) || amount<=0) return;
    if (b.dataset.transfer==="deposit" && amount<=game.cash) { game.cash-=amount; game.bank+=amount; addLog(`Transferred €${amount.toFixed(2)} from wallet to bank.`); }
    else if (b.dataset.transfer==="withdraw" && amount<=game.bank) { game.bank-=amount; game.cash+=amount; addLog(`Transferred €${amount.toFixed(2)} from bank to wallet.`); }
    else { if(input) input.setCustomValidity("Insufficient funds in that account."); input?.reportValidity(); return; }
    save(); render();
  }));
  app.querySelector<HTMLButtonElement>("#run")!.addEventListener("click", toggleRun);
  app.querySelector<HTMLButtonElement>("#home-run")?.addEventListener("click", toggleRun);
  app.querySelector<HTMLSelectElement>("#speed")!.addEventListener("change", e => { game.speed = Number((e.target as HTMLSelectElement).value); save(); });
  app.querySelector<HTMLButtonElement>("#reset")?.addEventListener("click", () => { if (confirm("Reset your OpenLate save?")) { stopRun(); game = structuredClone(initial); save(); render(); } });
}
function renderLive() {
  if (activePage === "home") updateDashboardLive(app);
  const setText = (selector: string, value: string) => {
    const element = app.querySelector<HTMLElement>(selector);
    if (element) element.textContent = value;
  };
  setText("#day", String(game.day));
  setText("#clock", clock(game.minute));
  setText("#wallet", `€${game.cash.toFixed(0)}`);
  setText("#bank", game.bank.toFixed(0));
  setText("#current-activity", game.city.travel ? `Travelling to ${cityLocations.find(x=>x.id===game.city.travel!.target)?.name??"destination"}` : game.current);
  setText("#activity-remaining", game.city.travel ? `${Math.ceil(game.city.travel.remaining)} min travel remaining` : game.active ? `${Math.ceil(game.active.remaining)} min remaining` : "Ready for the next activity");
  const progress = app.querySelector<HTMLElement>("#activity-progress");
  if (progress) {
    progress.style.display = game.active || game.city.travel ? "" : "none";
    const fill = progress.querySelector<HTMLElement>("i");
    if (fill) fill.style.width = `${game.active ? Math.round((1 - game.active.remaining / game.active.total) * 100) : game.city.travel ? Math.round((1-game.city.travel.remaining/game.city.travel.total)*100) : 0}%`;
  }
  const run = app.querySelector<HTMLButtonElement>("#run");
  if (run) run.textContent = game.running ? "Pause" : "Play";
  for (const key of activeNeedKeys(game.traits)) {
    app.querySelectorAll<HTMLElement>(`[data-need="${key}"]`).forEach(element => {
      const value = Math.round(game.needs[key] ?? 70);
      const label = element.querySelector("b");
      const fill = element.querySelector<HTMLElement>(".bar i");
      if (label) label.textContent = `${value}%`;
      if (fill) {
        fill.style.width = `${value}%`;
        fill.className = value < 25 ? "low" : value < 50 ? "mid" : "good";
      }
    });
  }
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
    renderLive();
  }, 250);
}
function stopRun() { game.running = false; if (timer !== undefined) window.clearInterval(timer); timer = undefined; }
render();
