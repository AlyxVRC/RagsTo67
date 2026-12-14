import "./style.css";
import "./reference-style.css";
import "./ui-refit.css";
import { Capacitor } from "@capacitor/core";
import { avatar, sprite } from "./reference-sprites";
import { addSkill, decaySkills, negativeSkillKeys, skillCategories, skillNames, trackedSkillKeys, type SkillKey } from "./systems/skills";
import { chooseEntry, groupByPlace, isOpenAt, migrateRoutine, setPriority, slotsAtPlace, syncRoutine, variantsAt, type PlaceSlot, type RoutineContext, type RoutineEntry, type RoutinePriority } from "./systems/routine";
import { bindDashboard, dashboardPage, leaveDashboard, normaliseDashboard, pushHistory, updateDashboardLive, type DashboardState, type DashData, type HistoryPoint } from "./ui/dashboard";
import { activityInterest, activeNeedKeys, learningMultiplier, needDefinitions, skillLearningMultiplier, startingNeeds, startingSkillLevels, traitInfo, type NeedKey, type TraitId, type QualificationId } from "./systems/character";
import { allHomes, allLocations, liveActivities, liveCourses, liveFurniture, liveJobs, liveLocations, liveHomes, liveQualifications } from "./data";
import { housingEligibility, monthlyIncome, payFromBankThenCash, placeFurnitureForMove } from "./systems/housing";

type Priority = 0 | 1 | 2 | 3 | 4;

type Variant = { id: string; label: string; minutes: number; cost: number; effects: Partial<Record<NeedKey, number>>; skill?: number };
type Action = { id: string; name: string; category: string; priority: Priority; variants: Variant[]; selectedVariant: string };
type ActiveActivity = { actionId: string; variantId: string; remaining: number; total: number };
type Requirement = { skill?: string; level?: number; qual?: string; anyOf?: Requirement[] };
type Job = { id: string; title: string; employer?: string; wage: number; requires?: Requirement | null; weeklyHours: number; description: string; skillXp: Record<string,number>; levels: {title:string;payMult:number;hoursToReach:number}[] };
type Employment = { jobId: string; hours: number; period: number; totalHours: number; level: number };
type Course = { id: string; title: string; totalHours: number; monthlyHours: number; provider: string; fee: number; grants?: string; skillXp: Record<string,number>; requires?: Requirement | null };
type Enrolment = { courseId: string; progressMinutes: number; monthHours: number; period: number };
type ActivityStats = Record<string, { totalMinutes: number; sessions: number }>;
type CityMapData = { seed: number; positions: Record<string,{x:number;y:number}>; roads: [string,string][]; bends: Record<string,number> };
type CityState = { homeNeighbourhood: string; locationId: string; selectedLocationId?: string; map: CityMapData; travel?: { target: string; remaining: number; total: number } };
type CityLocation = { id: string; name: string; neighbourhood: string; kind: string; companyType?: string; description: string; x: number; y: number };
type PropertyRoom = { id: string; name: string; floorSize: number; furniture: string[] };
type Property = { id: string; name: string; kind: "home" | "office"; floorSize: number; owned: boolean; furniture: string[]; rooms: PropertyRoom[] };
type HomeLease = { homeId:string; rentPerMonth:number; deposit:number; quality:number; prestige:number; fixtures:string[]; nextBillDay:number };
type PendingLease = Omit<HomeLease,"nextBillDay">;
type FurnitureItem = { id: string; name: string; area: number; price: number; description: string; buff: string; rooms?:string[] };
type Game = { routine?: RoutineEntry[]; queue?: RoutineEntry[]; dashboard?: DashboardState; history?: HistoryPoint[]; properties: Property[]; homeLease?:HomeLease|null; pendingLease?:PendingLease|null; storage?:string[]; rentArrears?:number; groceries: number; city: CityState; activityStats: ActivityStats; jobId: string | null; jobExperience: number; employments: Employment[]; selectedJobId: string | null; enrolments: Enrolment[]; selectedCourseId: string | null; workPerformance: number; fulfilment: number; aspirationProgress: number; aspirationRewardClaimed: boolean; traits: TraitId[]; qualifications: QualificationId[]; day: number; minute: number; cash: number; bank: number; needs: Record<string, number>; skills: number; skillLevels: Record<SkillKey, number>; running: boolean; speed: number; current: string; active: ActiveActivity | null; courseMinutes: number; diplomaEarned: boolean; log: string[]; actions: Action[] };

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
 const groups:Record<string,string[]>={centre:["market","civic","cinema","furniture","cafe","restaurant","letting_prime"],residential:["home","deli","letting_budget"],suburbs:["park","college","gym"],industrial:["logistics","office","nightlife","arcade"]};
 const positions:Record<string,{x:number;y:number}>={};
 for(const [district,ids] of Object.entries(groups)){const hub=districts[district];ids.forEach((id,index)=>{const angle=(index/ids.length)*Math.PI*2+rand()*.45;const radius=4+rand()*9;positions[id]={x:Math.max(7,Math.min(93,hub.x+Math.cos(angle)*radius)),y:Math.max(7,Math.min(93,hub.y+Math.sin(angle)*radius))};});}
 const network=buildCityRoadNetwork(positions,seed);
 return {seed,positions,roads:network.roads,bends:network.bends};
}
const variant = (id: string, label: string, minutes: number, cost: number, effects: Partial<Record<NeedKey, number>>, skill = 0): Variant => ({ id, label, minutes, cost, effects, skill });
const makeActions = (): Action[] => [...liveActivities.map((item:any) => ({
  id:item.id,name:item.name,category:item.category,priority:item.priority as Priority,
  selectedVariant:item.selectedVariant,
  variants:item.variants.map((v:any)=>({id:v.id,label:v.label,minutes:v.minutes,cost:v.cost,effects:v.effects??{},skill:v.skill??0}))
})),{id:"move_house",name:"Move house",category:"Housing",priority:1,selectedVariant:"movers",variants:[{id:"movers",label:"Hire movers",minutes:120,cost:180,effects:{}},{id:"diy",label:"DIY",minutes:360,cost:0,effects:{energy:-30,mood:-8}}]}];

const starterHome:any = liveHomes.find((home:any)=>home.id==="apartment");
const initial: Game = { queue: [], properties: [{ id: starterHome.id, name: starterHome.name, kind: "home", floorSize: starterHome.floorSize, owned: false, furniture: [], rooms: starterHome.rooms.map((room:any)=>({...room,furniture:[]})) }], homeLease:{homeId:"apartment",rentPerMonth:650,deposit:0,quality:1,prestige:2,fixtures:["bathroom"],nextBillDay:31}, groceries: 0, city: { homeNeighbourhood: "residential", locationId: "home", map: generateCityMap() }, activityStats: {}, jobId: null, jobExperience: 0, employments: [], selectedJobId: null, enrolments: [{ courseId: "business-management", progressMinutes: 0, monthHours: 0, period: 0 }], selectedCourseId: "business-management", workPerformance: 100, fulfilment: 55, aspirationProgress: 0, aspirationRewardClaimed: false, traits: ["bookworm", "disciplined"], qualifications: ["computer-science"], day: 1, minute: 8 * 60, cash: 180, bank: 820, needs: startingNeeds(["bookworm", "disciplined"]), skills: 0, skillLevels: startingSkillLevels(["bookworm", "disciplined"]), running: false, speed: 1, current: "Free time", active: null, courseMinutes: 0, diplomaEarned: false, log: ["You moved into a small apartment. A new day begins."], actions: makeActions() };

let game: Game = load();
if(!game.actions.some(a=>a.id==="move_house"))game.actions.push(makeActions().find(a=>a.id==="move_house")!);
game.dashboard = normaliseDashboard(game.dashboard); game.history ??= [];
let timer: number | undefined;
let lastFrame = 0;
const app = document.querySelector<HTMLDivElement>("#app")!;

function load(): Game {
  try {
    const saved = localStorage.getItem("openlate-save");
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<Game>;
      return { ...structuredClone(initial), ...parsed, properties: (parsed.properties ?? structuredClone(initial.properties)).map((p:any)=>({...p,rooms:p.rooms?.length?p.rooms:(p.kind==="office"?[{id:"workspace",name:"Open workspace",floorSize:40,furniture:p.furniture?.filter((id:string)=>id==="desk"||id==="fitness")??[]},{id:"meeting",name:"Meeting room",floorSize:20,furniture:p.furniture?.filter((id:string)=>id==="sofa"||id==="bookcase")??[]}]:[{id:"living",name:"Living area",floorSize:16,furniture:p.furniture?.filter((id:string)=>id==="sofa"||id==="bookcase"||id==="fitness")??[]},{id:"bedroom",name:"Bedroom",floorSize:12,furniture:p.furniture?.filter((id:string)=>id==="bed"||id==="desk")??[]},{id:"kitchen",name:"Kitchen",floorSize:8,furniture:p.furniture?.filter((id:string)=>id==="kitchen")??[]}])})), groceries: Math.max(0, Math.floor(parsed.groceries ?? 0)), city: { ...structuredClone(initial.city), ...(parsed.city ?? {}), map: parsed.city?.map?.positions && Object.keys(parsed.city.map.positions).some(id=>id.startsWith("street-")) ? parsed.city.map : generateCityMap(parsed.city?.map?.seed), selectedLocationId: parsed.city?.selectedLocationId ?? parsed.city?.locationId ?? "home" }, activityStats: parsed.activityStats ?? {}, fulfilment: parsed.fulfilment ?? 55, aspirationProgress: parsed.aspirationProgress ?? 0, aspirationRewardClaimed: parsed.aspirationRewardClaimed ?? false, jobId: parsed.jobId ?? null, jobExperience: parsed.jobExperience ?? 0, employments: (parsed.employments ?? (parsed.jobId ? [{ jobId: parsed.jobId, hours: 0, period: Math.floor(((parsed.day ?? 1) - 1) / 7) }] : [])).map((e:any)=>({...e,totalHours:e.totalHours??e.hours??0,level:e.level??0})), selectedJobId: parsed.selectedJobId ?? parsed.jobId ?? null, enrolments: parsed.enrolments ?? [{ courseId: "business-management", progressMinutes: parsed.courseMinutes ?? 0, monthHours: 0, period: Math.floor(((parsed.day ?? 1) - 1) / 30) }], selectedCourseId: parsed.selectedCourseId ?? "business-management", workPerformance: parsed.workPerformance ?? 100, traits: parsed.traits ?? initial.traits, needs: { ...startingNeeds(parsed.traits ?? initial.traits), ...(parsed.needs ?? {}) }, qualifications: parsed.qualifications ?? initial.qualifications, actions: parsed.actions?.length ? parsed.actions.map(a => ({ ...a, priority: (a.priority ?? 0) as Priority })) : makeActions(), speed: parsed.speed ?? 1, queue: Array.isArray(parsed.queue) ? parsed.queue : [], active: parsed.active ?? null, courseMinutes: parsed.courseMinutes ?? 0, diplomaEarned: parsed.diplomaEarned ?? false, skillLevels: Object.fromEntries(trackedSkillKeys.map(key => [key, Math.max(0, Math.min(100, Number(parsed.skillLevels?.[key] ?? initial.skillLevels[key] ?? 0)))])) };
    }
  } catch {}
  return structuredClone(initial);
}
function save() { localStorage.setItem("openlate-save", JSON.stringify(game)); }
function clock(minute: number) { const m=Math.floor(minute); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
// UI-only state (not saved): city sheet visibility and map camera, kept across re-renders.
let cityPopupOpen=false; let variantSheet:{activityId:string;placeId:string;ref?:string;selector:string}|null=null; let sheetAutoPaused=false; const mapCamera={scale:1,tx:0,ty:0};
function pauseForSheet(){if(game.running){sheetAutoPaused=true;stopRun();}}
function resumeAfterSheet(){if(!sheetAutoPaused)return;sheetAutoPaused=false;if(!game.running)toggleRun();}
function openCityPopup(){ if(!cityPopupOpen){ pauseForSheet();cityPopupOpen=true; if(!history.state?.rtSheet) history.pushState({rtSheet:true},""); } }
function closeCityPopup(){ if(!cityPopupOpen) return; if(history.state?.rtSheet) history.back(); else { cityPopupOpen=false; render(); resumeAfterSheet(); } }
function openVariantSheet(slot:{activityId:string;placeId:string;ref?:string;selector:string}){if(!cityPopupOpen)pauseForSheet();variantSheet=slot;if(!history.state?.rtVariant)history.pushState({rtVariant:true},"");render();}
function closeVariantSheet(){if(!variantSheet)return;if(history.state?.rtVariant)history.back();else{variantSheet=null;render();if(!cityPopupOpen)resumeAfterSheet();}}
window.addEventListener("popstate",()=>{if(variantSheet){variantSheet=null;render();if(!cityPopupOpen)resumeAfterSheet();return;}if(cityPopupOpen){cityPopupOpen=false;render();resumeAfterSheet();}});
// Android hardware back: close an open sheet first, otherwise leave the app. No-op on web.
if(Capacitor.isNativePlatform()){import("@capacitor/app").then(({App})=>{App.addListener("backButton",({canGoBack})=>{if(variantSheet||cityPopupOpen||canGoBack)history.back();else App.exitApp();});});}
window.addEventListener("keydown",e=>{if(e.key==="Escape"){if(variantSheet)closeVariantSheet();else closeCityPopup();}});
function clamp(n: number) { return Math.max(0, Math.min(100, n)); }
function selected(a: Action) { return a.variants.find(v => v.id === a.selectedVariant) ?? a.variants[0]; }
function addLog(message: string) { game.log.unshift(message); game.log = game.log.slice(0, 5); }
function tickNeeds(minutes: number) {
  for (const key of activeNeedKeys(game.traits)) { const atHome=game.city.locationId==="home"; const quality=game.homeLease?.quality??(allHomes.find((h:any)=>h.id==="apartment") as any)?.quality??0; const mult=atHome&&key==="comfort"?1-.08*quality:1; game.needs[key]=clamp((game.needs[key]??70)-minutes*needDefinitions[key].decay*mult); }
  const averageNeeds = activeNeedKeys(game.traits).reduce((sum, key) => sum + (game.needs[key] ?? 70), 0) / Math.max(1, activeNeedKeys(game.traits).length);
  game.fulfilment = clamp(game.fulfilment + (averageNeeds - game.fulfilment) * Math.min(1, minutes / 600));
  decaySkills(game.skillLevels, minutes);
}
function gainSkill(key: SkillKey, amount: number) {
  addSkill(game.skillLevels, key, amount * skillLearningMultiplier(key, game.traits));
  game.skills += amount;
}
function chargeHousingBills(){const lease=game.homeLease;if(!lease)return;const rent=lease.rentPerMonth,utilities=rent*.08,total=rent+utilities;const paid=payFromBankThenCash(game.bank,game.cash,total);game.bank=paid.bank;game.cash=paid.cash;game.rentArrears=(game.rentArrears??0)+paid.arrears;if(paid.arrears)addLog(`Housing bills short by €${paid.arrears.toFixed(2)}; recorded as arrears.`);else addLog(`Paid rent €${rent.toFixed(2)} and utilities €${utilities.toFixed(2)}.`);lease.nextBillDay+=30;}
function advanceClock(minutes: number) {
  game.minute += minutes;
  while (game.minute >= 1440) { game.minute -= 1440; game.day++; if(game.homeLease&&game.day>=game.homeLease.nextBillDay) chargeHousingBills(); if(game.homeLease?.prestige&&"mood" in game.needs)game.needs.mood=clamp(game.needs.mood+.3*game.homeLease.prestige); addLog("A new day begins."); snapshotDay(); }
}
function canStart(a: Action, allowTravel = false) {
  const v = selected(a);
  if (game.cash < v.cost) return false;
  if(a.id==="move_house"&&!game.pendingLease)return false;
  if (a.id === "work") {
    const job = jobs.find(x => x.id === game.selectedJobId);
    if (!job || (!activeEntry && !allowTravel && game.city.locationId !== job.employer)) return false;
  }
  if (activeEntry && !allowTravel && game.city.locationId !== activeEntry.placeId) return false;
  if (a.id === "study" && !activeEntry && !allowTravel && !["home","college"].includes(game.city.locationId)) return false;
  if (a.id === "eat" && v.id === "cook" && ((!allowTravel && game.city.locationId !== "home") || game.groceries < 1)) return false;
  if (a.id === "movie" && !activeEntry && !allowTravel && ((v.id === "cinema" && game.city.locationId !== "cinema") || (v.id === "home" && game.city.locationId !== "home"))) return false;
  if (a.id === "sleep" && game.needs.energy > 96) return false;
  if (a.id === "eat" && game.needs.hunger > 94) return false;
  if (a.id === "shower" && game.needs.hygiene > 96) return false;
  if (a.id === "work") { const e = game.employments.find(x => x.jobId === game.selectedJobId); const j = jobs.find(x => x.id === game.selectedJobId); if (!e || !j || isWeekend() || (e.period === currentWeek() && e.hours >= j.weeklyHours) || game.minute < 8 * 60 || game.minute >= 18 * 60 || game.needs.energy < 12) return false; if (allowTravel && game.minute < 8 * 60 + 30) return false; }
  if (a.id === "study") { const e = game.enrolments.find(x => x.courseId === game.selectedCourseId); const c = courses.find(x => x.id === game.selectedCourseId); if (!e || !c || e.progressMinutes >= c.totalHours * 60 || (e.period === currentMonth() && e.monthHours >= c.monthlyHours)) return false; }
  return true;
}
function activityTargetLocation(a: Action): string | null {
 const v=selected(a);
 if(activeEntry) return activeEntry.placeId;
 if(a.id==="move_house")return "home";
 if(a.id==="work"){const job=jobs.find(x=>x.id===game.selectedJobId);return job?.employer ?? null;}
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
// --- Routine: priorities live on places (design/specs/routine.md, src/systems/routine.ts) ---
// While an entry is evaluated or started, canStart/activityTargetLocation/dailyScheduleScore read it.
let activeEntry: RoutineEntry | null = null;
let lastFailedPlace: string | undefined;
function routineCtx(): RoutineContext {
 const officeOwned=game.properties.some(p=>p.id==="office");
 return {
  homeId:"home",
  employments:game.employments.map(e=>({jobId:e.jobId,employerId:jobs.find(j=>j.id===e.jobId)?.employer??""})).filter(e=>e.employerId),
  enrolments:game.enrolments.map(e=>({courseId:e.courseId,providerId:courses.find(c=>c.id===e.courseId)?.provider??"college"})),
  premises:[],
  homeMoveAvailable:!!game.pendingLease,
  placeIds:cityLocations.filter(x=>x.id!=="office"||officeOwned).map(x=>x.id)
 };
}
function travelMinutesTo(placeId:string){ return placeId===game.city.locationId?0:Math.max(3,Math.round(4+cityRouteDistance(game.city.locationId,placeId,game.city.homeNeighbourhood,game.city.map)*7)); }
function ensureRoutine(){
 if(!game.routine){
  game.routine=migrateRoutine(game.actions,routineCtx(),travelMinutesTo);
  // Eating: also cook at home (same priority) so the character only walks out when the pantry is empty.
  const eatOut=game.routine.find(e=>e.activityId==="eat"&&e.placeId!=="home");
  if(eatOut&&!game.routine.some(e=>e.id==="eat@home")) game.routine=setPriority(game.routine,"eat",{placeId:"home",selector:"home"},eatOut.priority,"cook");
 }
 if(game.pendingLease&&!(game.routine??[]).some(e=>e.activityId==="move_house"))game.routine=setPriority(game.routine??[],"move_house",{placeId:"home",selector:"home"},1,"movers");
 const r=syncRoutine(game.routine,routineCtx()); game.routine=r.routine;
 for(const e of r.removed) if(e.activityId!=="work"&&e.activityId!=="study") addLog(`${cityLocations.find(x=>x.id===e.placeId)?.name??e.placeId} is no longer available: removed from your routine.`);
}
/** Apply an entry to the legacy action/job/course selection (persists while the activity runs). */
function applyEntry(e:RoutineEntry){
 const a=game.actions.find(x=>x.id===e.activityId); if(!a) return undefined;
 if(a.variants.some(v=>v.id===e.variantId)) a.selectedVariant=e.variantId;
 if(e.activityId==="work"&&e.ref) game.selectedJobId=e.ref;
 if(e.activityId==="study"&&e.ref) game.selectedCourseId=e.ref;
 return a;
}
function withEntry<T>(e:RoutineEntry,fn:(a:Action)=>T):T|undefined {
 const a=game.actions.find(x=>x.id===e.activityId); if(!a) return undefined;
 const saved={p:a.priority,v:a.selectedVariant,j:game.selectedJobId,c:game.selectedCourseId,ae:activeEntry};
 applyEntry(e); a.priority=e.priority; activeEntry=e;
 try { return fn(a); } finally { a.priority=saved.p; a.selectedVariant=saved.v; game.selectedJobId=saved.j; game.selectedCourseId=saved.c; activeEntry=saved.ae; }
}
const entryCanDo=(e:RoutineEntry,allowTravel=true)=>!!withEntry(e,a=>canStart(a,allowTravel));
const entryScore=(e:RoutineEntry)=>withEntry(e,a=>dailyScheduleScore(a))??-999;
function chooseRoutineEntry(){
 return chooseEntry(game.routine??[],{minuteOfDay:game.minute,travelMinutes:travelMinutesTo,canDo:e=>entryCanDo(e),score:entryScore,lastFailedPlace});
}
/** Entries runnable now (incl. travel), best first: for "Next up". */
function rankedEntries(){
 return (game.routine??[]).filter(e=>isOpenAt(e.placeId,game.minute+travelMinutesTo(e.placeId))&&entryCanDo(e))
  .map(e=>({e,s:entryScore(e)-travelMinutesTo(e.placeId)*.6})).sort((a,b)=>b.s-a.s).map(x=>x.e);
}
function entryLabel(e:RoutineEntry){
 const a=game.actions.find(x=>x.id===e.activityId);
 const what=e.activityId==="work"?jobs.find(j=>j.id===e.ref)?.title??"Work":e.activityId==="study"?courses.find(c=>c.id===e.ref)?.title??"Study":a?.name??e.activityId;
 return what;
}
/** Start an entry now (forcing allowed: priority does not matter). Requires being at the place. */
function startEntry(e:RoutineEntry,automatic=false){
 const a=applyEntry(e); if(!a) return false;
 activeEntry=e; try { startActivity(a,automatic); } finally { activeEntry=null; }
 return !!game.active;
}
/** Add an action to the end of the Sims-style queue, then start it at once if the character is free. */
function enqueueEntry(e:RoutineEntry){
 const q=game.queue??(game.queue=[]);
 q.push({...e,id:`q${Date.now().toString(36)}${Math.floor(Math.random()*1e4).toString(36)}`});
 addLog(`Queued ${entryLabel(e).toLowerCase()}.`);
 pumpQueue();
}
/** Begin the next queued action immediately when idle: travel first if needed. Safe to call when paused. */
function pumpQueue(){
 if(game.active||game.city.travel) return;
 const q=game.queue??[];
 while(q.length){
  const next=q[0];
  if(next.placeId!==game.city.locationId){ if(autoTravelTo(next.placeId)>0) return; q.shift(); continue; }
  if(startEntry(next)){ q.shift(); return; }
  addLog(`Skipped "${entryLabel(next)}" from your queue — not possible right now.`); q.shift();
 }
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
  for (const [key, amount] of Object.entries(v.effects)) if (key in game.needs) { const adjusted=a.id==="shower"&&key==="hygiene"&&game.city.locationId==="home"&&(game.homeLease?.fixtures??[]).includes("shared_bathroom")?amount!*.8:amount!; game.needs[key]=clamp(game.needs[key]+adjusted*effectScale); }
  if (a.id === "study" && "stimulation" in game.needs) game.needs.stimulation = clamp(game.needs.stimulation + 12);
  if (a.id === "work" && "purpose" in game.needs) game.needs.purpose = clamp(game.needs.purpose + 14);
  if (a.id === "sleep" && "comfort" in game.needs) game.needs.comfort = clamp(game.needs.comfort + 10);
  const homeFurniture=game.city.locationId==="home"?propertyForLocation("home"):undefined;
  if(a.id==="sleep" && hasFurniture(homeFurniture,"bed")) { if("energy" in game.needs) game.needs.energy=clamp(game.needs.energy+10); if("comfort" in game.needs) game.needs.comfort=clamp(game.needs.comfort+5); }
  if(a.id==="eat" && v.id==="cook" && "hunger" in game.needs) { if(hasFurniture(homeFurniture,"kitchen"))game.needs.hunger=clamp(game.needs.hunger+10); if((game.homeLease?.fixtures??[]).includes("kitchen_premium"))game.needs.hunger=clamp(game.needs.hunger+5); }
  if (a.id === "movie" && "comfort" in game.needs) game.needs.comfort = clamp(game.needs.comfort + 16);
  if (a.id === "study" && "routine" in game.needs) game.needs.routine = clamp(game.needs.routine + 4);
  if (a.id === "work" && "routine" in game.needs) game.needs.routine = clamp(game.needs.routine + 5);
  if(a.id==="move_house")completePendingHomeMove();
  const gain = v.skill ?? 0;
  if (a.id === "work") { const job = jobs.find(x => x.id === game.selectedJobId); const contract = game.employments.find(x => x.jobId === game.selectedJobId); if (job && contract) { if (contract.period !== currentWeek()) { contract.period = currentWeek(); contract.hours = 0; } const needs = activeNeedKeys(game.traits).reduce((sum, key) => sum + (game.needs[key] ?? 70), 0) / Math.max(1, activeNeedKeys(game.traits).length); game.workPerformance = Math.round(Math.max(50, Math.min(115, 65 + needs * .35))); const hours = completedMinutes / 60; const paidHours = Math.min(hours, Math.max(0, job.weeklyHours - contract.hours)); const level=job.levels[Math.min(contract.level,job.levels.length-1)]; const levelMultiplier=level?.payMult ?? 1; const pay = job.wage * levelMultiplier * paidHours * (game.workPerformance / 100); game.cash += pay; for(const [skill,weight] of Object.entries(job.skillXp)) gainSkill(skill,weight*paidHours); contract.hours = Math.min(job.weeklyHours, contract.hours + hours); contract.totalHours += paidHours; game.jobExperience += paidHours; addLog(`${cityLocations.find(p=>p.id===job.employer)?.name ?? job.employer ?? "Employer"} paid €${pay.toFixed(2)} for your shift (${game.workPerformance}% performance, level ${contract.level+1}).`); while(contract.level+1<job.levels.length && contract.totalHours>=job.levels[contract.level+1].hoursToReach){contract.level++;addLog(`Promotion at ${job.employer}: ${job.levels[contract.level].title} level. Hourly pay increased.`);} if (contract.hours >= job.weeklyHours) addLog(`Weekly hours target met at ${job.employer}.`); } }
  if (a.id === "study") { const course = courses.find(x => x.id === game.selectedCourseId); if (course) for(const [skill,weight] of Object.entries(course.skillXp)) gainSkill(skill, weight * (completedMinutes/60) * (game.city.locationId==="home" && hasFurniture(homeFurniture,"desk") ? 1.25 : 1));
    if(game.city.locationId==="home" && hasFurniture(homeFurniture,"bookcase") && "stimulation" in game.needs) game.needs.stimulation=clamp(game.needs.stimulation+8); gainSkill("discipline", gain * .15 * (completedMinutes / v.minutes)); }
  if (a.id === "workout") gainSkill("fitness", gain);
  if (a.id === "eat" && v.id === "cook") gainSkill("cooking", 1.5);
  if (a.id === "study") { const course = courses.find(x => x.id === game.selectedCourseId); const enrolment = game.enrolments.find(x => x.courseId === game.selectedCourseId); if (course && enrolment) { if (enrolment.period !== currentMonth()) { enrolment.period = currentMonth(); enrolment.monthHours = 0; } const previousProgress=enrolment.progressMinutes; const minutes = completedMinutes * learningMultiplier(course.id, game.traits, game.qualifications, game.skillLevels); enrolment.progressMinutes = Math.min(course.totalHours * 60, enrolment.progressMinutes + minutes); enrolment.monthHours += completedMinutes / 60; if (previousProgress < course.totalHours*60 && enrolment.progressMinutes >= course.totalHours*60) { const grant=course.grants ? liveQualifications.find((q:any)=>q.id===course.grants) as any : undefined; if(grant && !game.qualifications.includes(grant.id)){game.qualifications.push(grant.id);for(const [skill,level] of Object.entries(grant.sets ?? {}) as [string,number][]){if(skill in game.skillLevels && skillNames[skill])game.skillLevels[skill]=Math.max(game.skillLevels[skill]??0,level);}addLog(`Qualification earned: ${grant.label ?? course.title}.`);} else addLog(`Course completed: ${course.title}.`); } if (enrolment.monthHours >= course.monthlyHours) addLog(`Monthly study target met: ${course.title}.`); if (course.id === "business-management") { game.courseMinutes = enrolment.progressMinutes; game.aspirationProgress = Math.min(100, game.courseMinutes / (120 * 60) * 100); if (game.courseMinutes >= 120 * 60 && !game.aspirationRewardClaimed) { game.aspirationRewardClaimed = true; game.cash += 250; game.fulfilment = Math.min(100, game.fulfilment + 20); addLog("Aspiration achieved: qualified business graduate. Reward: €250 and fulfilment boost."); } game.diplomaEarned = game.courseMinutes >= 120 * 60; } } }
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
      const q = game.queue ?? (game.queue = []);
      let next:RoutineEntry|undefined = q[0]; const fromQueue = !!next;
      if (!next) { ensureRoutine(); next = chooseRoutineEntry(); }
      if (next) {
        if(next.placeId!==game.city.locationId) { if(autoTravelTo(next.placeId)<=0 && fromQueue){ q.shift(); } continue; }
        if(!startEntry(next,!fromQueue)) {
          if(fromQueue){ q.shift(); addLog(`Skipped "${entryLabel(next)}" from your queue — not possible right now.`); continue; }
          lastFailedPlace=next.placeId; const idle=Math.min(remaining,10); tickNeeds(idle); advanceClock(idle); remaining-=idle; continue;
        }
        if(fromQueue) q.shift();
        lastFailedPlace=undefined;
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
  return `<div class="priorities" role="group" aria-label="Priority for ${a.name}">${[0,1,2,3,4].map(p => `<button data-p="${p}" class="priority ${a.priority === p ? "chosen" : ""}" data-priority="${p}" data-action="${a.id}" aria-pressed="${a.priority === p}">${p === 0 ? "–" : p}</button>`).join("")}</div>`;
}
function actionCard(a: Action) {
  const v = selected(a);
  const disabled = !canStart(a) || !!game.active || (a.id === "study" && game.diplomaEarned);
  return `<article class="action-card">
    <div class="action-top"><div class="action-name"><span class="action-sprite">${sprite(a.id,26)}</span><strong>${a.name}</strong><small>${a.category} · ${v.minutes} min/session · ${v.cost ? "€" + v.cost : "Free"}</small></div>${priorityControl(a)}</div>
    ${a.variants.length > 1 ? `<label class="variant-label">Approach<select data-variant="${a.id}">${a.variants.map(x => `<option value="${x.id}" ${x.id === a.selectedVariant ? "selected" : ""}>${x.label} · ${x.minutes} min${x.cost ? " · €" + x.cost : ""}</option>`).join("")}</select></label>` : ""}
    <div class="action-bottom"><span class="effect">${Object.entries(v.effects).map(([k,n]) => `${k} ${n! > 0 ? "+" : ""}${n}`).join(" · ") || "No direct effects"}</span><button class="do-button" data-do="${a.id}" ${disabled ? "disabled" : ""}>Start</button></div>
  </article>`;
}
let activePage = "home";
const pageTitles: Record<string, string> = { home: "Home", do: "Do", life: "Life", city: "City", biz: "Business", money: "Money" };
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
function routinePriorityControl(activityId:string,slot:PlaceSlot,current:number,label:string){
 return `<div class="priorities" role="group" aria-label="Priority for ${label}">${[0,1,2,3,4].map(p=>`<button data-p="${p}" class="priority ${current===p?"chosen":""}" data-routine-set="${p}" data-activity="${activityId}" data-place="${slot.placeId}" data-ref="${slot.ref??""}" data-selector="${slot.selector}" aria-pressed="${current===p}">${p===0?"–":p}</button>`).join("")}</div>`;
}
/** Rows for one place: every activity it offers, with its priority (or – if not in the routine). */
/** Work and study are one kind of thing: a place, a quota and a commitment you signed up to. */
const commitmentActivities=new Set(["work","study"]);
function placeRoutineRows(placeId:string, onlySet=false, opts:{only?:"commitments"|"rest";activity?:string;showPlace?:boolean}={}){
 const ctx=routineCtx(); const here=game.city.locationId===placeId;
 return slotsAtPlace(placeId,ctx).filter(slot=>(!opts.only||(commitmentActivities.has(slot.activity.id)===(opts.only==="commitments")))&&(!opts.activity||slot.activity.id===opts.activity)).map(slot=>{
  const a=slot.activity; const e=(game.routine??[]).find(x=>x.activityId===a.id&&x.placeId===placeId&&(x.ref??"")===(slot.ref??""));
  if(onlySet&&!e) return "";
  const probe:RoutineEntry=e??{id:"probe",activityId:a.id,placeId,ref:slot.ref,priority:4,variantId:variantsAt(a,slot)[0]?.id??a.selectedVariant};
  const label=entryLabel(probe);
  const variants=variantsAt(a,slot);
  const job=a.id==="work"?game.employments.find(x=>x.jobId===slot.ref):undefined; const jobData=job?jobs.find(j=>j.id===job.jobId):undefined;
  const enr=a.id==="study"&&slot.ref?game.enrolments.find(x=>x.courseId===slot.ref):undefined; const course=enr?courses.find(c=>c.id===enr.courseId):undefined;
  const quota=job&&jobData?` · ${(job.period===currentWeek()?job.hours:0).toFixed(0)}/${jobData.weeklyHours} h this week`:enr&&course?` · ${(enr.period===currentMonth()?enr.monthHours:0).toFixed(0)}/${course.monthlyHours} h this month`:"";
  const ready=entryCanDo(probe);
  const status=!isOpenAt(placeId,game.minute)?"Closed now":ready?(here?"Ready here":`Ready · ${travelMinutesTo(placeId)} min away`):"Currently unavailable";
  const where=opts.showPlace?`${cityLocations.find(x=>x.id===placeId)?.name??placeId} · `:"";
  const canNow=here&&!game.active&&!game.city.travel&&entryCanDo(probe,false);
  return `<div class="priority-row routine-row"><div class="priority-row-copy"><strong>${a.id==="work"?"Work shift · ":a.id==="study"&&slot.ref?"Study · ":""}${label}</strong><small>${where}${status}${quota}</small>${variants.length>1?`<button class="routine-variant" data-open-variant data-activity="${a.id}" data-place="${placeId}" data-ref="${slot.ref??""}" data-selector="${slot.selector}" ${e?"":"disabled"}>Approach · ${game.actions.find(x=>x.id===a.id)?.variants.find(v=>v.id===(e?.variantId??probe.variantId))?.label??"Choose"}</button>`:""}</div><div class="routine-actions">${ready&&isOpenAt(placeId,game.minute)?`<button class="routine-do" data-routine-do data-activity="${a.id}" data-place="${placeId}" data-ref="${slot.ref??""}" data-selector="${slot.selector}" data-variant-id="${e?.variantId??probe.variantId}">${canNow?"Do":"Queue"}</button>`:""}${routinePriorityControl(a.id,slot,e?.priority??0,label)}</div></div>`;
 }).join("");
}
/** Sims-style action queue strip: what the character will do next, in order, before falling back to routine. */
function queueStripView(){
 const q=game.queue??[];
 const chips=q.map((e,i)=>`<button class="queue-chip" data-dequeue="${i}" aria-label="Remove ${entryLabel(e)} from queue"><span class="queue-pos">${i+1}</span><span class="queue-copy"><strong>${entryLabel(e)}</strong><em>${cityLocations.find(x=>x.id===e.placeId)?.name??e.placeId}</em></span><b class="queue-x" aria-hidden="true">✕</b></button>`).join("");
 return `<div class="queue-strip ${q.length?"":"is-empty"}"><div class="queue-head"><small>UP NEXT${q.length?` · ${q.length}`:""}</small>${q.length?`<button class="queue-clear" data-clear-queue>Clear</button>`:""}</div>${q.length?`<div class="queue-list">${chips}</div>`:`<p class="queue-hint">Tap <b>Do</b> or <b>Queue</b> on any activity to line it up — the character works through the queue, then your routine priorities.</p>`}</div>`;
}
function prioritiesView() {
 ensureRoutine();
 const groups=groupByPlace(game.routine??[],"home");
 const used=new Set(groups.map(g=>g.placeId));
 const ctx=routineCtx();
 const suggestions=ctx.placeIds.filter(id=>!used.has(id)&&slotsAtPlace(id,ctx).length).sort((a,b)=>travelMinutesTo(a)-travelMinutesTo(b)).slice(0,5);
 const placeName=(id:string)=>cityLocations.find(x=>x.id===id)?.name??id;
 const commitments=["work","study"].map(act=>groups.map(g=>placeRoutineRows(g.placeId,true,{only:"commitments",activity:act,showPlace:true})).join("")).join("");
 const placeGroups=groups.map(g=>({placeId:g.placeId,rows:placeRoutineRows(g.placeId,true,{only:"rest"})})).filter(g=>g.rows);
 return `<p class="routine-intro">Priorities: <b>1</b> highest, <b>–</b> off. When the queue is empty your character picks the highest-priority thing it can do, nearest first.</p>
 ${commitments?`<section class="priority-list-group routine-group routine-commitments"><h2>Work &amp; study</h2>${commitments}</section>`:""}
 ${placeGroups.length?placeGroups.map(g=>`<section class="priority-list-group routine-group"><h2><button class="routine-place" data-open-place="${g.placeId}">${placeName(g.placeId)} <small>${g.placeId===game.city.locationId?"you are here":`${travelMinutesTo(g.placeId)} min`}</small></button></h2>${g.rows}</section>`).join(""):commitments?"":`<p class="page-note">Set priorities on places in the City.</p>`}
 ${suggestions.length?`<section class="priority-list-group routine-suggest"><h2>Suggestions nearby</h2>${suggestions.map(id=>`<div class="priority-row"><div class="priority-row-copy"><strong>${placeName(id)}</strong><small>${slotsAtPlace(id,ctx).map(x=>x.activity.name).join(" · ")} · ${travelMinutesTo(id)} min</small></div><button class="routine-do" data-open-place="${id}">Open</button></div>`).join("")}</section>`:""}`;
}
function characterView() {
  const traits = game.traits.map(id => `<article class="trait-card"><div class="trait-card-heading"><strong>${traitInfo[id].name}</strong><span>${traitInfo[id].description}</span></div><div class="drive-grid"><div><small>PERSONAL NEEDS</small><p>${traitInfo[id].needs}</p></div><div><small>WANTS</small><p>${traitInfo[id].wants}</p></div></div></article>`).join("");
  return `${fulfilmentPanel()}<section class="panel"><div class="panel-heading"><div><h2>Personality & personal drives</h2><p>Traits change the needs that drive your character.</p></div><small>TEST PROFILE</small></div><div class="trait-list">${traits}</div></section>
  <section class="panel skills-card"><div class="panel-heading"><div><h1>Character skills</h1><p>Skills grow through practice and slowly decay without it.</p></div></div>${[...new Set(Object.values(skillCategories))].sort().map(category => `<section class="skill-category"><h3>${category}</h3><div class="skills-grid">${(Object.keys(skillNames) as SkillKey[]).filter(key => skillCategories[key] === category).map(key => `<div class="skill${negativeSkillKeys.has(key) ? " skill-negative" : ""}"><div><span>${skillNames[key]}</span><b>${Math.floor(game.skillLevels[key] ?? 0)}</b></div><div class="skill-track"><i style="width:${Math.min(100, game.skillLevels[key] ?? 0)}%"></i></div></div>`).join("")}</div></section>`).join("")}</section>
  <section class="panel"><div class="panel-heading"><div><h2>Character needs</h2><p>Current condition</p></div></div><div class="needs character-needs">${activeNeedKeys(game.traits).map(key => needBar(key)).join("")}</div></section>`;
}
const neighbourhoods = [
 { id: "centre", name: "City Centre", character: "Busy streets, shops and services.", zone: 0, rent: 950 },
 { id: "residential", name: "Residential", character: "Everyday homes and local amenities.", zone: 1, rent: 650 },
 { id: "suburbs", name: "Outer Suburbs", character: "Quieter streets with more space.", zone: 2, rent: 480 },
 { id: "industrial", name: "Industrial Quarter", character: "Warehouses, workshops and logistics.", zone: 3, rent: 520 }
];
const cityLocations: CityLocation[] = allLocations.filter((item:any)=>item.status==="live"||["letting_budget","letting_prime"].includes(item.id)).map((item:any)=>({id:item.id,name:item.name,neighbourhood:item.neighbourhood,kind:item.kind,companyType:item.companyType??item.kind,description:item.description,x:item.x,y:item.y}));
for(const place of cityLocations)if(!game.city.map.positions[place.id])game.city.map.positions[place.id]={x:place.x,y:place.y};
{const network=buildCityRoadNetwork(game.city.map.positions,game.city.map.seed);game.city.map.roads=network.roads;game.city.map.bends=network.bends;}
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

const furnitureCatalog: FurnitureItem[] = liveFurniture.map((item:any)=>({id:item.id,name:item.name,area:item.area,price:item.price,description:item.description,buff:item.buff,rooms:item.rooms??[]}));

const propertyDefinitions = { office: { id: "office", name: "Small office suite", kind: "office" as const, floorSize: 60, price: 6500, rooms:[{id:"workspace",name:"Open workspace",floorSize:40,furniture:[]},{id:"meeting",name:"Meeting room",floorSize:20,furniture:[]}] } };

const jobs: Job[] = liveJobs as unknown as Job[];
const courses: Course[] = liveCourses as unknown as Course[];

function requirementMet(requirement: Requirement | null | undefined): boolean {
 if(!requirement) return true;
 if(requirement.anyOf) return requirement.anyOf.some(requirementMet);
 if(requirement.skill) return (game.skillLevels[requirement.skill]??0)>=(requirement.level??0);
 if(requirement.qual) return game.qualifications.includes(requirement.qual);
 return true;
}

function currentWeek() { return Math.floor((game.day - 1) / 7); }
function dayOfWeek() { return (game.day - 1) % 7; }
function isWeekend() { return dayOfWeek() >= 5; }
function weekdayName() { return ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][dayOfWeek()]; }
function currentMonth() { return Math.floor((game.day - 1) / 30); }
function workView() {
 const active=game.employments.map(e=>{const j=jobs.find(x=>x.id===e.jobId)!;if(e.period!==currentWeek()){e.period=currentWeek();e.hours=0;}return {e,j};});
 const offers=jobs.map(x=>{const eligible=requirementMet(x.requires);const hired=game.employments.some(e=>e.jobId===x.id);return `<article class="job-card"><div class="job-head"><div><strong>${x.title}</strong><small>${cityLocations.find(p=>p.id===x.employer)?.name ?? x.employer ?? "Various employers"} · €${x.wage.toFixed(2)}/hour</small></div><span class="job-requirement">${x.weeklyHours} h/week</span></div><p>${x.description}</p><button class="primary" data-apply="${x.id}" ${!eligible||hired?"disabled":""}>${hired?"Already employed":eligible?"Apply for job":`Requirements not met`}</button></article>`;}).join("");
 return `<section class="panel job-status"><div class="panel-heading"><div><h1>Employment</h1><p>Hold multiple jobs with weekly contracted hours. Automatic shifts run Monday–Friday, 08:00–18:00; weekends are reserved for recovery and personal time.</p><p class="page-note">Today: ${weekdayName()} · ${isWeekend()?"Weekend / recovery day":"Workday"}</p></div><span class="job-status-tag">${active.length} JOBS</span></div>${active.length?active.map(({e,j})=>`<div class="job-current"><div class="job-head"><div><strong>${j.title}</strong><small>${cityLocations.find(p=>p.id===j.employer)?.name ?? j.employer ?? "Employer"} · €${j.wage.toFixed(2)}/hour</small></div><b>${e.hours.toFixed(1)} / ${j.weeklyHours} h this week</b></div><div class="course-progress"><i style="width:${Math.min(100,e.hours/j.weeklyHours*100)}%"></i></div><p>${Math.max(0,j.weeklyHours-e.hours).toFixed(1)} hours remaining in this week's target.</p><div class="job-stats"><div><small>PERFORMANCE</small><b>${game.workPerformance}%</b></div><div><small>WEEKLY TARGET</small><b>${j.weeklyHours} h</b></div></div><button class="primary" data-select-job="${j.id}">${game.selectedJobId===j.id?"Selected for shifts":"Select for shifts"}</button><button class="text-button" data-quit-job="${j.id}">Resign</button></div>`).join(""):`<p class="job-intro">Apply to vacancies to build income. You can hold more than one job.</p>`}<h2>Available jobs</h2><div class="job-list">${offers}</div></section>`;
}
function educationView() {
 const cards=courses.map(c=>{const e=game.enrolments.find(x=>x.courseId===c.id);if(e&&e.period!==currentMonth()){e.period=currentMonth();e.monthHours=0;}const hours=e?e.progressMinutes/60:0;return `<article class="job-card"><div class="job-head"><div><strong>${c.title}</strong><small>${c.totalHours} total study hours · ${Object.keys(c.skillXp).join(", ")}</small></div><b>${e?`${e.monthHours.toFixed(1)} / ${c.monthlyHours} h this month`:"Not enrolled"}</b></div>${e?`<div class="course-progress"><i style="width:${Math.min(100,hours/c.totalHours*100)}%"></i></div><p>${hours.toFixed(1)} / ${c.totalHours} total hours · ${Math.max(0,c.monthlyHours-e.monthHours).toFixed(1)} monthly hours remaining.</p><button class="primary" data-select-course="${c.id}">${game.selectedCourseId===c.id?"Selected for study":"Select course"}</button><button class="text-button" data-drop-course="${c.id}">Withdraw</button>`:`<p>Monthly study target: ${c.monthlyHours} hours. Study at your own pace.</p><button class="primary" data-enrol-course="${c.id}" ${!requirementMet(c.requires)||game.cash<c.fee?"disabled":""}>Enrol${c.fee?` · €${c.fee}`:""}</button>`}</article>`;}).join("");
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
function hasFurniture(property: Property | undefined, id: string) { return !!property?.furniture.includes(id); }
function propertyInteriorView(property: Property) {
 const used=usedFloor(property),available=Math.max(0,property.floorSize-used);
 const items=property.furniture.length?`<div class="furniture-list">${property.furniture.map(id=>{const item=furnitureCatalog.find(x=>x.id===id)!;return `<div><strong>${item.name}</strong><small>${item.area} m² · ${item.buff}</small></div>`;}).join("")}</div>`:'<p class="page-note">No furniture yet. Buy some at the furniture store.</p>';
 const layout=property.rooms.length>1?`<p class="page-note">Layout: ${property.rooms.map(r=>r.name).join(" · ")}</p>`:"";
 const storage=property.kind==="home"&&(game.storage??[]).length?`<section class="property-storage"><strong>Storage</strong><p class="page-note">Items that didn't fit when you moved. Place them when there's floor space.</p>${(game.storage??[]).map((id,index)=>{const item=furnitureCatalog.find(x=>x.id===id);if(!item)return "";const fits=usedFloor(property)+item.area<=property.floorSize;return `<div class="furniture-list"><div><strong>${item.name}</strong><small>${item.area} m²</small></div><button data-storage-place="${index}" ${fits?"":"disabled"}>${fits?"Place":"No room"}</button></div>`;}).join("")}</section>`:"";
 return `<section class="panel property-interior"><div class="panel-heading"><div><h2>${property.name}</h2><p>${property.kind==="home"?"Your living space":"Your business workspace"} · ${property.owned?"Owned":"Rented"}</p></div><strong>${used}/${property.floorSize} m²</strong></div><div class="property-floor"><i style="width:${Math.min(100,used/property.floorSize*100)}%"></i></div><p class="page-note">${available.toFixed(1)} m² of floor space free</p>${layout}${items}${storage}${property.kind==="home"&&hasFurniture(property,"sofa")?'<button data-property-action="relax">Relax on the sofa · 30 min</button>':""}${property.kind==="office"&&hasFurniture(property,"desk")?'<button data-property-action="planning">Business planning · 60 min</button>':""}${property.kind==="home"&&hasFurniture(property,"fitness")?'<button data-property-action="training">Home training · 30 min</button>':""}</section>`;
}

function variantSheetView(){
 if(!variantSheet)return "";
 const activity=game.actions.find(a=>a.id===variantSheet!.activityId);
 const routine=(game.routine??[]).find(e=>e.activityId===variantSheet!.activityId&&e.placeId===variantSheet!.placeId&&(e.ref??"")===(variantSheet!.ref??""));
 if(!activity||!routine)return "";
 const slot:PlaceSlot={placeId:variantSheet.placeId,ref:variantSheet.ref,selector:variantSheet.selector};
 const variants=variantsAt(activity as any,slot).map(v=>activity.variants.find(x=>x.id===v.id)).filter(Boolean);
 return `<div class="variant-backdrop" data-variant-close></div><section class="variant-sheet" role="dialog" aria-modal="true" aria-label="Choose approach"><div class="sheet-handle" aria-hidden="true"></div><header><div><small>YOUR ROUTINE</small><h2>Choose approach</h2></div><button data-variant-close aria-label="Close">✕</button></header><div class="variant-options">${variants.map(v=>{const effects=Object.entries(v!.effects).map(([k,n])=>`${k} ${n!>0?"+":""}${n}`).join(" · ")||"No direct effects";return `<button class="variant-option ${v!.id===routine.variantId?"selected":""}" data-routine-variant data-activity="${variantSheet!.activityId}" data-place="${variantSheet!.placeId}" data-ref="${variantSheet!.ref??""}" data-selector="${variantSheet!.selector}" data-variant-id="${v!.id}" aria-pressed="${v!.id===routine.variantId}"><strong>${v!.label}</strong><span>${v!.minutes} min · ${v!.cost? "€"+v!.cost:"Free"}</span><small>${effects}</small></button>`;}).join("")}</div></section>`;
}
function monthlyJobIncome(){return monthlyIncome(game.employments.map(e=>({jobId:e.jobId,level:e.level})),jobs as any);}
function housingOfferView(agentId:string){return allHomes.filter((h:any)=>h.agent===agentId&&h.id!==game.properties.find(p=>p.kind==="home")?.id).map((home:any)=>{const check=housingEligibility({rentPerMonth:home.rentPerMonth,monthlyIncome:monthlyJobIncome(),cash:game.cash,bank:game.bank});const upfront=home.rentPerMonth*(home.depositMonths+1);const allowed=check.eligible&&game.cash+game.bank>=upfront&&!game.pendingLease&&game.city.locationId===agentId;return `<article class="job-card"><div class="job-head"><div><strong>${home.name}</strong><small>${home.floorSize} m² · ${home.rooms.length} rooms · ${home.neighbourhood}</small></div><b>€${home.rentPerMonth}/month</b></div><p>${home.description}</p><p class="page-note">${check.reason} · Deposit ${home.depositMonths} month(s) · Upfront €${upfront.toFixed(0)}</p><button class="primary" data-sign-lease="${home.id}" data-agent="${agentId}" ${allowed?"":"disabled"}>Sign lease</button></article>`;}).join("");}
function completePendingHomeMove(){const pending=game.pendingLease;if(!pending)return;const listing=allHomes.find((h:any)=>h.id===pending.homeId) as any;if(!listing)return;const old=game.properties.find(p=>p.kind==="home");if(game.homeLease){game.bank+=game.homeLease.deposit;addLog(`Refunded old deposit €${game.homeLease.deposit.toFixed(2)}.`);}const rooms=listing.rooms.map((room:any)=>({...room,furniture:[]}));const moved=placeFurnitureForMove(old?.furniture??[],listing.floorSize,furnitureCatalog as any);const property:Property={id:listing.id,name:listing.name,kind:"home",floorSize:listing.floorSize,owned:false,furniture:moved.furniture,rooms};game.properties=game.properties.filter(p=>p.kind!=="home");game.properties.unshift(property);game.storage=[...(game.storage??[]),...moved.storage];game.homeLease={homeId:pending.homeId,rentPerMonth:pending.rentPerMonth,deposit:pending.deposit,quality:pending.quality,prestige:pending.prestige,fixtures:pending.fixtures,nextBillDay:game.day+30};game.pendingLease=null;moveHomeToNeighbourhood(listing.neighbourhood);game.city.locationId="home";game.city.selectedLocationId="home";game.routine=syncRoutine(game.routine??[],routineCtx(),"home").routine;addLog(`Moved into ${listing.name}. ${moved.storage.length} item(s) placed in storage.`);}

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
 const nodes=visible.map(p=>`<button class="city-map-node ${p.id===game.city.locationId?"is-here":""} ${cityPopupOpen&&p.id===selected.id?"is-selected":""} ${p.id==="home"?"is-home":""}" aria-label="${p.name}" style="left:${mapPoint(p.id).x}%;top:${mapPoint(p.id).y}%" data-map-node="${p.id}"><i></i>${(()=>{const best=Math.min(...(game.routine??[]).filter(e=>e.placeId===p.id).map(e=>e.priority));return Number.isFinite(best)?`<b class="node-prio" data-p="${best}">${best}</b>`:"";})()}<span>${p.name}</span></button>`).join("");
 const distance=mapDistance(current.id,selected.id); const walk=Math.max(3,Math.round(4+distance*7)); const bus=Math.max(2,Math.round(2+distance*3)); const fare=Number((1.5+distance*.55).toFixed(2));
 const service=cityService(selected.id); const property=propertyForLocation(selected.id); const housing=selected.id==="letting_budget"||selected.id==="letting_prime"?housingOfferView(selected.id):"";
 const interior=property?propertyInteriorView(property):"";
 const market=selected.id==="market"?`<div class="city-popup-actions"><p>Pantry: <strong>${game.groceries} portions</strong></p><button data-buy-groceries="5" ${game.running||game.active||game.cash<20?"disabled":""}>Buy 5 · €20</button><button data-buy-groceries="12" ${game.running||game.active||game.cash<42?"disabled":""}>Buy 12 · €42</button></div>`:"";
 const furniture=selected.id==="furniture"?`<div class="furniture-shop-list">${furnitureCatalog.map(item=>`<article><div><strong>${item.name}</strong><small>${item.area} m² · €${item.price}</small><p>${item.description}</p></div><div class="furniture-buy-options">${game.properties.map(p=>{const fits=usedFloor(p)+item.area<=p.floorSize;const have=hasFurniture(p,item.id);return `<button data-buy-furniture="${item.id}" data-property="${p.id}" ${game.running||game.active||game.cash<item.price||!fits||have?"disabled":""}>${p.name} · ${have?"Owned":fits?"Place":"No room"}</button>`}).join("")}</div></article>`).join("")}</div>`:"";
 const office=selected.id==="civic"?`<div class="city-popup-actions"><strong>Small office suite · 60 m² · €6,500</strong><button data-buy-office ${officeOwned||game.cash+game.bank<6500||game.running||game.active?"disabled":""}>${officeOwned?"Already owned":"Purchase office"}</button></div>`:"";
 const areas=selected.id==="home"?`<div class="city-neighbourhoods">${neighbourhoods.map(n=>`<button class="city-neighbourhood ${n.id===home.id?"selected":""}" data-home-neighbourhood="${n.id}"><strong>${n.name}</strong><small>${n.character}</small><span>Rent €${n.rent}/month</span></button>`).join("")}</div>`:"";
 return `<section class="city-map-panel"><div class="city-map"><div class="city-map-world"><svg class="city-map-roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${roads}</svg>${nodes}</div><div class="city-map-hint">Drag to move · Pinch or scroll to zoom</div></div></section>${cityPopupOpen?`<section class="panel city-location-popup" role="dialog" aria-label="${selected.name}"><div class="sheet-handle" aria-hidden="true"></div><div class="city-popup-heading"><div><small>${selected.kind.toUpperCase()} ${selected.id===current.id?"· CURRENT LOCATION":""}</small><h2>${selected.name}</h2><p>${selected.description}</p></div><button class="sheet-close" data-close-sheet aria-label="Close">✕</button></div><div class="city-popup-travel"><span>${selected.id===current.id?"You are here":`${walk} min walk · ${bus} min bus`}</span>${selected.id===current.id?"":`<button data-travel="${selected.id}" data-mode="walk" ${game.running||game.active?"disabled":""}>Walk · Free</button><button data-travel="${selected.id}" data-mode="bus" ${game.running||game.active||game.cash<fare?"disabled":""}>Bus · €${fare.toFixed(2)}</button>`}</div>${slotsAtPlace(selected.id,routineCtx()).length?`<div class="city-routine"><h3>Your routine here</h3>${placeRoutineRows(selected.id)}</div>`:""}${service?`<div class="city-popup-actions"><p>${service.description}</p><button data-city-service="${selected.id}" ${game.running||game.active||game.cash<service.cost?"disabled":""}>${service.label}${service.cost?` · €${service.cost}`:" · Free"}</button></div>`:""}${market}${office}${housing}${game.pendingLease&&selected.id.startsWith("letting_")?`<div class="city-popup-actions"><strong>Lease signed</strong><p>Move house is now in your Do routine. Travel home to complete it.</p></div>`:""}${interior}${furniture}${areas}</section>`:""}`;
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
 <section class="panel finance-bills"><div class="panel-heading"><div><h2>Housing bills</h2><p>Rent and utilities are charged every 30 days.</p></div></div>${game.homeLease?`<div class="finance-property"><div><strong>Rent</strong><small>Due day ${game.homeLease.nextBillDay}</small></div><b>€${game.homeLease.rentPerMonth.toFixed(2)}</b></div><div class="finance-property"><div><strong>Utilities</strong><small>8% of rent</small></div><b>€${(game.homeLease.rentPerMonth*.08).toFixed(2)}</b></div><p class="page-note">Arrears: €${(game.rentArrears??0).toFixed(2)}</p>`:`<p class="page-note">No active rental lease.</p>`}</section>
 <section class="panel finance-properties"><div class="panel-heading"><div><h2>Properties</h2><p>Buy furniture at the furniture store; it fits by floor area.</p></div></div>${game.properties.map(p=>`<div class="finance-property"><div><strong>${p.name}</strong><small>${p.kind==="home"?"Home":"Office"} · ${usedFloor(p).toFixed(0)} / ${p.floorSize} m² · ${p.furniture.length} items</small></div><button data-open-property="${p.id}">View</button></div>`).join("")}</section>
 <section class="panel finance-history"><div class="panel-heading"><div><h2>Recent money activity</h2><p>Latest income and transfers</p></div></div>
  <div class="feed-list">${game.log.filter(x=>/paid €|transfer|moved €|reward/i.test(x)).slice(0,5).map(x=>feedItem("€",x,"Money")).join("") || '<p class="page-note">Your income and transfers will appear here as you play.</p>'}</div>
 </section>`;
}
function lifeView() {
 const log=game.log.slice(0,50).map(line=>feedItem("·",line,"Life")).join("");
 return `<div class="life-stack">${characterView()}${workView()}${educationView()}<section class="panel"><div class="panel-heading"><div><h2>Activity log</h2><p>Recent events and completed activities</p></div><span>${Math.min(50,game.log.length)} / 50</span></div><div class="feed-list">${log || '<p class="page-note">No activity yet.</p>'}</div></section></div>`;
}
let cityDirectoryFilter = "all";
function cityDirectoryView() {
 const places=cityLocations.filter(p=>p.id!=="office"||game.properties.some(x=>x.id==="office"));
 const types=["all",...new Set(places.map(p=>p.companyType??p.kind))];
 const visible=places.filter(p=>cityDirectoryFilter==="all"||(p.companyType??p.kind)===cityDirectoryFilter).sort((a,b)=>cityRouteDistance(game.city.locationId,a.id,game.city.homeNeighbourhood)-cityRouteDistance(game.city.locationId,b.id,game.city.homeNeighbourhood));
 return `<section class="panel city-directory"><div class="panel-heading"><div><h2>Places</h2><p>Nearby destinations, sorted by walking distance.</p></div></div><div class="city-filter-chips">${types.map(type=>`<button data-city-filter="${type}" aria-pressed="${cityDirectoryFilter===type}">${type==="all"?"All":type.replace(/_/g," ")}</button>`).join("")}</div><div class="city-directory-list">${visible.map(p=>`<button class="city-directory-item" data-city-list="${p.id}"><span><strong>${p.name}</strong><small>${p.kind} · ${neighbourhoods.find(n=>n.id===p.neighbourhood)?.name??p.neighbourhood}</small></span><b>${p.id===game.city.locationId?"HERE":`${Math.max(3,Math.round(4+cityRouteDistance(game.city.locationId,p.id,game.city.homeNeighbourhood)*7))} MIN`}</b></button>`).join("")}</div></section>`;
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
 const next=rankedEntries().slice(0,5).map(e=>`${entryLabel(e)} · ${e.placeId===game.city.locationId?"here":`${cityLocations.find(x=>x.id===e.placeId)?.name??e.placeId} (${travelMinutesTo(e.placeId)} min)`}`);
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
  jobs: game.employments.map(e=>{ const j=jobs.find(x=>x.id===e.jobId); return { id:e.jobId, title:j?.title??e.jobId, employer:cityLocations.find(x=>x.id===j?.employer)?.name??j?.employer??"", level:j?.levels?.[e.level]?.title??jobLevelNames[e.level]??"", hours:e.period===currentWeek()?e.hours:0, quota:j?.weeklyHours??0 }; }),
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
 sheetChange: (open: boolean) => { if (open) pauseForSheet(); else resumeAfterSheet(); },
 go: (link: string, tileType: string) => {
  leaveDashboard();
  if (link.startsWith("city:")) { const id=link.slice(5); activePage="city"; if(cityLocations.some(x=>x.id===id)){ game.city.selectedLocationId=id; openCityPopup(); } save(); render(); return; }
  const tab=link.replace(/^(tab|sheet):/,"");
  const page=tileType==="work_week"||tileType==="job"||tileType==="study_month"||tileType==="commitments"?"life":({ do:"do", life:"life", money:"money", city:"city", biz:"biz", job_centre:"life" } as Record<string,string>)[tab];
  activePage=page??"home"; render();
 }
};
function render() {
  ensureRoutine();
  const progress = game.active ? Math.round((1 - game.active.remaining / game.active.total) * 100) : 0;
  let pageContent = activePage === "home" ? dashboardPage(dashHost) : activePage === "do" ? prioritiesView() : activePage === "life" ? lifeView() : activePage === "city" ? cityView() + cityDirectoryView() : activePage === "money" ? financeView() + activityAverageGraph() : activePage === "biz" ? placeholderView("biz") : placeholderView(activePage);
  app.innerHTML = `<main class="shell refit-shell ${activePage==="city"?"city-mode":""}">
    <header id="top" class="refit-top">
      <div class="refit-top-row refit-identity-row"><div class="refit-identity">${avatar("OpenLate player",30)}<strong class="refit-brand">OPEN<span>LATE</span></strong><div class="refit-home-line"><span>HOME</span><strong id="home-name">${game.properties.find(p=>p.kind==="home")?.name??"No home"}</strong><small id="home-rent">€${game.homeLease?.rentPerMonth??(allHomes.find((h:any)=>h.id===game.properties.find(p=>p.kind==="home")?.id) as any)?.rentPerMonth??0}/month</small></div></div><div class="refit-wallet"><small>WALLET</small><strong id="wallet">€${game.cash.toFixed(0)}</strong></div></div>
      <div class="refit-time-row"><span>DAY <b id="day">${game.day}</b> · <b id="weekday">${weekdayName()}</b> <b id="clock">${clock(game.minute)}</b></span><div class="refit-controls"><button id="run" class="primary" aria-label="Play or pause">${game.running?"Pause":"Play"}</button><label><span class="sr-only">Simulation speed</span><select id="speed" aria-label="Simulation speed">${[1,4,16,64].map(v=>`<option value="${v}" ${game.speed===v?"selected":""}>${v}×</option>`).join("")}</select></label></div></div>
    </header>
    ${activePage==="do"?`<section id="status" class="status-strip"><div class="status-activity refit-current"><small>CURRENT TASK</small><strong id="current-activity">${game.city.travel?`Travelling to ${cityLocations.find(x=>x.id===game.city.travel!.target)?.name??"destination"}`:game.current}</strong><span class="status-mood" id="status-mood">Content ${Math.round(game.fulfilment)}</span><span class="status-detail" id="activity-remaining">${game.city.travel?`${Math.ceil(game.city.travel.remaining)} min travel remaining`:game.active?`${Math.ceil(game.active.remaining)} min remaining`:"Ready for the next activity"}</span><div class="activity-progress" id="activity-progress" style="${game.active||game.city.travel?"":"display:none"}"><i style="width:${game.active?Math.round((1-game.active.remaining/game.active.total)*100):game.city.travel?Math.round((1-game.city.travel.remaining/game.city.travel.total)*100):0}%"></i></div></div>${queueStripView()}<div class="needs">${activeNeedKeys(game.traits).map(key=>needBar(key)).join("")}</div><div class="status-fulfilment"><span>FULFILMENT</span><b id="fulfilment-value">${Math.round(game.fulfilment)}%</b><div><i id="fulfilment-progress" style="width:${game.fulfilment}%"></i></div></div></section>`:""}
    <section id="panel" class="page-area">${pageContent}</section>
    ${variantSheet?variantSheetView():""}
    <nav id="tabs" class="refit-tabs"><div class="inner">${[["home","Home"],["do","Do"],["life","Life"],["city","City"],["biz","Biz"],["money","Money"]].map(([id,label])=>`<button data-page="${id}" aria-selected="${activePage===id}">${label}</button>`).join("")}</div></nav>
    <footer><span>OpenLate</span><button id="reset" class="text-button">Reset save</button></footer>
  </main>`;
  setupCityMapGestures();
  if (activePage === "home") bindDashboard(app);
  const slotOf=(el:HTMLElement):PlaceSlot=>({placeId:el.dataset.place!,ref:el.dataset.ref||undefined,selector:el.dataset.selector!});
  app.querySelectorAll<HTMLButtonElement>("[data-routine-set]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();game.routine=setPriority(game.routine??[],b.dataset.activity!,slotOf(b),Number(b.dataset.routineSet) as 0|RoutinePriority);save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-open-variant]").forEach(b=>b.addEventListener("click",()=>openVariantSheet({activityId:b.dataset.activity!,placeId:b.dataset.place!,ref:b.dataset.ref||undefined,selector:b.dataset.selector!})));
  app.querySelectorAll<HTMLButtonElement>("[data-routine-variant]").forEach(b=>b.addEventListener("click",()=>{const cur=(game.routine??[]).find(x=>x.activityId===b.dataset.activity&&x.placeId===b.dataset.place&&(x.ref??"")===(b.dataset.ref??""));if(!cur)return;game.routine=setPriority(game.routine??[],cur.activityId,slotOf(b),cur.priority,b.dataset.variantId);save();closeVariantSheet();}));
  app.querySelectorAll<HTMLButtonElement>("[data-variant-close]").forEach(b=>b.addEventListener("click",closeVariantSheet));
  app.querySelectorAll<HTMLButtonElement>("[data-routine-do]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();const slot=slotOf(b);enqueueEntry({id:"now",activityId:b.dataset.activity!,placeId:slot.placeId,ref:slot.ref,priority:1,variantId:b.dataset.variantId!});save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-dequeue]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();const i=Number(b.dataset.dequeue);if(game.queue&&i>=0&&i<game.queue.length){game.queue.splice(i,1);save();render();}}));
  const clearQ=app.querySelector<HTMLButtonElement>("[data-clear-queue]");if(clearQ)clearQ.addEventListener("click",()=>{game.queue=[];save();render();});
  app.querySelectorAll<HTMLButtonElement>("[data-open-place]").forEach(b=>b.addEventListener("click",()=>{activePage="city";game.city.selectedLocationId=b.dataset.openPlace!;openCityPopup();save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-city-list]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.cityList;if(id){selectMapNode(id);}}));
  app.querySelectorAll<HTMLButtonElement>("[data-city-filter]").forEach(b=>b.addEventListener("click",()=>{cityDirectoryFilter=b.dataset.cityFilter??"all";render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-apply]").forEach(b => b.addEventListener("click", () => { const job = jobs.find(x => x.id === b.dataset.apply); if (!job || game.employments.some(e => e.jobId === job.id) || !requirementMet(job.requires)) return; game.employments.push({ jobId: job.id, hours: 0, period: currentWeek(), totalHours: 0, level: 0 }); game.jobId = game.jobId ?? job.id; game.selectedJobId = job.id; game.workPerformance = 100; addLog(`Hired as ${job.title} at ${cityLocations.find(p=>p.id===job.employer)?.name ?? job.employer ?? "the employer"} (${job.weeklyHours} h/week).`); save(); render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-quit-job]").forEach(b => b.addEventListener("click", () => { const id=b.dataset.quitJob; const job=jobs.find(x=>x.id===id); if(id&&confirm(`Resign from ${job?.employer ?? "this job"}?`)){game.employments=game.employments.filter(e=>e.jobId!==id);if(game.selectedJobId===id)game.selectedJobId=game.employments[0]?.jobId??null;game.jobId=game.employments[0]?.jobId??null;addLog(`You resigned from ${job?.employer??"your job"}.`);save();render();} }));
  app.querySelectorAll<HTMLButtonElement>("[data-select-job]").forEach(b=>b.addEventListener("click",()=>{game.selectedJobId=b.dataset.selectJob??null;save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-enrol-course]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.enrolCourse;const course=courses.find(c=>c.id===id);if(id&&course&&requirementMet(course.requires)&&game.cash>=course.fee&&!game.enrolments.some(e=>e.courseId===id)){game.cash-=course.fee;game.enrolments.push({courseId:id,progressMinutes:0,monthHours:0,period:currentMonth()});game.selectedCourseId=id;addLog(`Enrolled in ${courses.find(c=>c.id===id)?.title}.`);save();render();}}));
  app.querySelectorAll<HTMLButtonElement>("[data-select-course]").forEach(b=>b.addEventListener("click",()=>{game.selectedCourseId=b.dataset.selectCourse??null;save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-drop-course]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.dropCourse;if(id){game.enrolments=game.enrolments.filter(e=>e.courseId!==id);if(game.selectedCourseId===id)game.selectedCourseId=game.enrolments[0]?.courseId??null;addLog(`Withdrew from ${courses.find(c=>c.id===id)?.title??"course"}.`);save();render();}}));
  app.querySelectorAll<HTMLButtonElement>("[data-page]").forEach(b => b.addEventListener("click", () => { if(activePage==="home") leaveDashboard(); activePage = b.dataset.page ?? "home"; if(variantSheet){variantSheet=null;if(history.state?.rtVariant)history.replaceState(null,"");if(!cityPopupOpen)resumeAfterSheet();} if(cityPopupOpen){ cityPopupOpen=false; if(history.state?.rtSheet||history.state?.rtVariant) history.replaceState(null,""); resumeAfterSheet(); } render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-priority]").forEach(b => b.addEventListener("click", () => { const a = game.actions.find(x => x.id === b.dataset.action)!; a.priority = Number(b.dataset.priority) as Priority; save(); render(); }));
  app.querySelectorAll<HTMLSelectElement>("[data-variant]").forEach(s => s.addEventListener("change", () => { const a = game.actions.find(x => x.id === s.dataset.variant)!; a.selectedVariant = s.value; save(); render(); }));
  app.querySelectorAll<HTMLButtonElement>("[data-do]").forEach(b => b.addEventListener("click", () => { if (!game.active) { startActivity(game.actions.find(x => x.id === b.dataset.do)!); render(); } }));
  app.querySelectorAll<HTMLButtonElement>("[data-home-neighbourhood]").forEach(b => b.addEventListener("click", () => {
    if(game.active || game.running) return;
    const id=b.dataset.homeNeighbourhood; if(!neighbourhoods.some(n=>n.id===id)) return;
    moveHomeToNeighbourhood(id!);
    save(); render();
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-sign-lease]").forEach(b=>b.addEventListener("click",()=>{const home=allHomes.find((h:any)=>h.id===b.dataset.signLease) as any;if(!home||game.city.locationId!==b.dataset.agent||game.pendingLease)return;const check=housingEligibility({rentPerMonth:home.rentPerMonth,monthlyIncome:monthlyJobIncome(),cash:game.cash,bank:game.bank});const upfront=home.rentPerMonth*(home.depositMonths+1);if(!check.eligible||game.cash+game.bank<upfront)return;const paid=payFromBankThenCash(game.bank,game.cash,upfront);game.bank=paid.bank;game.cash=paid.cash;game.pendingLease={homeId:home.id,rentPerMonth:home.rentPerMonth,deposit:home.rentPerMonth*home.depositMonths,quality:home.quality,prestige:home.prestige,fixtures:home.fixtures??[]};game.routine=setPriority(game.routine??[],"move_house",{placeId:"home",selector:"home"},1,"movers");addLog(`Signed lease for ${home.name}; deposit and first month paid.`);save();render();}));
  app.querySelectorAll<HTMLButtonElement>("[data-storage-place]").forEach(b=>b.addEventListener("click",()=>{const index=Number(b.dataset.storagePlace),property=game.properties.find(p=>p.kind==="home"),id=game.storage?.[index],item=furnitureCatalog.find(x=>x.id===id);if(!property||!id||!item||hasFurniture(property,id)||usedFloor(property)+item.area>property.floorSize)return;property.furniture.push(id);game.storage!.splice(index,1);save();render();}));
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
    if(!item || !property || hasFurniture(property,item.id) || game.cash<item.price || usedFloor(property)+item.area>property.floorSize) return;
    game.cash-=item.price; property.furniture.push(item.id);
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
  app.querySelectorAll<HTMLButtonElement>("[data-open-property]").forEach(b=>b.addEventListener("click",()=>{activePage="city";game.city.selectedLocationId=b.dataset.openProperty==="office"?"office":"home";openCityPopup();render();}));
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
  lastSimSig=simSig();
}
function renderLive() {
  if (activePage === "home") updateDashboardLive(app);
  const setText = (selector: string, value: string) => {
    const element = app.querySelector<HTMLElement>(selector);
    if (element) element.textContent = value;
  };
  setText("#day", String(game.day));
  setText("#weekday", weekdayName());
  setText("#home-name", game.properties.find(p=>p.kind==="home")?.name??"No home");
  setText("#home-rent", `€${game.homeLease?.rentPerMonth??(allHomes.find((h:any)=>h.id===game.properties.find(p=>p.kind==="home")?.id) as any)?.rentPerMonth??0}/month`);
  setText("#clock", clock(game.minute));
  setText("#wallet", `€${game.cash.toFixed(0)}`);
  setText("#bank", game.bank.toFixed(0));
  setText("#current-activity", game.city.travel ? `Travelling to ${cityLocations.find(x=>x.id===game.city.travel!.target)?.name??"destination"}` : game.current);
  setText("#activity-remaining", `${cityLocations.find(x=>x.id===(game.city.travel?.target??game.city.locationId))?.name??"Unknown place"} · ${game.city.travel ? `${Math.ceil(game.city.travel.remaining)} min travel` : game.active ? `${Math.ceil(game.active.remaining)} min left` : "Ready"}`);
  setText("#status-mood", `Content ${Math.round(game.fulfilment)}`);
  setText("#fulfilment-value", `${Math.round(game.fulfilment)}%`);
  const fulfilmentFill=app.querySelector<HTMLElement>("#fulfilment-progress");if(fulfilmentFill)fulfilmentFill.style.width=`${game.fulfilment}%`;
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
let lastSimSig="";
function simSig(){return `${(game.queue??[]).map(e=>e.id).join(",")}|${game.active?game.active.actionId+game.active.variantId:""}|${game.city.travel?game.city.travel.target:""}`;}
function toggleRun() {
  if (game.running) { stopRun(); if(cityPopupOpen) sheetAutoPaused=false; render(); return; }
  sheetAutoPaused=false;
  game.running = true; lastFrame = performance.now(); render();
  timer = window.setInterval(() => {
    const now = performance.now();
    const elapsedSeconds = Math.min((now - lastFrame) / 1000, 1);
    lastFrame = now;
    simulate(elapsedSeconds * game.speed);
    save();
    const sig=simSig();
    if(sig!==lastSimSig){ lastSimSig=sig; render(); } else renderLive();
  }, 250);
}
function stopRun() { game.running = false; if (timer !== undefined) window.clearInterval(timer); timer = undefined; }
ensureRoutine();
render();
