import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const source = await readFile("src/main.ts", "utf8");
const styles = await readFile("src/style.css", "utf8");
const refitStyles = await readFile("src/ui-refit.css", "utf8");
const html = await readFile("dist/index.html", "utf8");
const assets = await readdir("dist/assets");
const jsFiles = assets.filter((name) => name.endsWith(".js"));
assert.ok(jsFiles.length > 0, "production JavaScript bundle exists");
const bundle = (await Promise.all(jsFiles.map((name) => readFile(join("dist/assets", name), "utf8")))).join("\n");

const requiredPages = ["Home", "Do", "Life", "City", "Biz", "Money"];
for (const page of requiredPages) assert.ok(source.includes(page), `page exists: ${page}`);
assert.match(html, /assets\/.*\.js/, "built HTML references a JavaScript bundle");
assert.match(bundle, /OPEN/, "built bundle contains the application");

// Catalogs live in design/data since T-001: check the live items there.
const liveData = async (name) => JSON.parse(await readFile(`design/data/${name}.json`, "utf8")).items.filter((item) => item.status === "live");
const cityIds = (await liveData("locations")).map((item) => item.id);
assert.ok(cityIds.length >= 8, "city has its expected destination set");
assert.equal(new Set(cityIds).size, cityIds.length, "city destination IDs are unique");
for (const id of ["home", "market", "civic", "cinema", "deli", "park", "logistics", "college"]) {
  assert.ok(cityIds.includes(id), `city destination is configured: ${id}`);
}
for (const id of ["deli", "cinema", "park", "college"]) {
  assert.match(source, new RegExp(`\\b${id}:\\s*\\{`), `location service exists: ${id}`);
}
for (const selector of ["data-travel", "data-map-node", "data-city-service", "data-buy-groceries", "data-buy-furniture", "data-buy-office", "data-property-action", "data-transfer", "data-home-neighbourhood"]) {
  assert.ok(source.includes(selector), `interaction handler exists: ${selector}`);
}
assert.match(source, /groceries:\s*number/, "saved game tracks pantry inventory");
assert.match(source, /game\.groceries\s*\+=\s*quantity/, "market purchases add groceries");
assert.match(source, /game\.groceries--/, "home cooking consumes groceries");
assert.match(source, /game\.groceries\s*<\s*1/, "cooking is blocked without groceries");
assert.match(source, /floorSize:\s*number/, "buildings track fixed floor area");
assert.match(source, /usedFloor\(property\)/, "furniture consumes building floor area");
assert.match(source, /usedRoomFloor\(room\)\+item\.area<=room\.floorSize/, "furniture placement checks floor capacity");
assert.match(source, /properties: Property\[\]/, "property data is part of saved game state");
const furnitureIds = (await liveData("furniture")).map((item) => item.id);
for (const item of ["bed", "desk", "sofa", "bookcase", "kitchen", "fitness"]) {
  assert.ok(furnitureIds.includes(item), `furniture catalogue includes ${item}`);
}
const activityIds = (await liveData("activities")).map((item) => item.id);
for (const id of ["eat", "sleep", "shower", "work", "study", "workout", "movie"]) {
  assert.ok(activityIds.includes(id), `core activity exists: ${id}`);
}

assert.match(source, /\["home","Home"\].*\["do","Do"\].*\["life","Life"\].*\["city","City"\].*\["biz","Biz"\].*\["money","Money"\]/s, "six reference tabs render in order");


const routineSystem = await readFile("src/systems/routine.ts", "utf8");
assert.match(routineSystem, /homeMoveAvailable\?: boolean/, "move routine is gated on a signed lease");
assert.match(routineSystem, /activity\.id==="move_house"&&!ctx\.homeMoveAvailable/, "move routine is hidden until a lease is signed");

const housing = await readFile("src/systems/housing.ts", "utf8");
assert.match(housing, /monthlyIncome\(/, "housing income uses all active employments");
assert.match(housing, /weeklyHours \* 4\.3/, "housing income is converted to monthly income");
assert.match(housing, /rentPerMonth \* 2\.5/, "housing eligibility checks income multiple");
assert.match(housing, /rentPerMonth \* 6/, "housing eligibility checks savings multiple");
assert.match(housing, /Math\.min\(Math\.max\(0, bank\)/, "housing bills are paid from bank first");
assert.match(housing, /placeFurnitureForMove/, "moving preserves furniture and allocates overflow");
assert.match(source, /function housingOfferView\(/, "letting agents list available homes");
assert.match(source, /data-sign-lease/, "eligible listings can be leased");
assert.match(source, /id:"move_house",name:"Move house"/, "moving is a first-class routine activity");
assert.match(source, /data-routine-do/, "move house can be run from the Do routine");
assert.match(source, /completePendingHomeMove\(\)/, "finishing the move activity completes the lease move");
assert.match(source, /if\(!game\.actions\.some\(a=>a\.id==="move_house"\)\)/, "existing saves gain the move-house action");
assert.match(source, /if\(game\.pendingLease&&!\(game\.routine\?\?\[\]\)\.some\(e=>e\.activityId==="move_house"\)\)/, "existing pending leases gain a move routine row");
assert.match(source, /homeLease:\{homeId:"apartment",rentPerMonth:650/, "the starter apartment has its existing monthly rent");
assert.match(source, /game\.city\.locationId===agentId/, "lease signing requires the character to be at the letting agent");
assert.match(source, /function chargeHousingBills\(/, "rent and utilities are charged every 30 days");
assert.match(source, /rent\*\.08/, "utilities equal eight percent of rent");
assert.match(source, /nextBillDay\+=30/, "housing bills recur on a 30-day cycle");
assert.match(source, /game\.rentArrears/, "unpaid housing bills are recorded as arrears");
assert.match(source, /game\.homeLease\?\.prestige/, "home prestige contributes daily mood");
assert.match(source, /shared_bathroom/, "shared bathrooms reduce shower effectiveness");
assert.match(source, /kitchen_premium/, "premium kitchens improve cooking");
const allHomes = JSON.parse(await readFile("design/data/homes.json", "utf8")).items;
assert.ok(allHomes.length >= 7, "all designed housing listings remain available to the system");
assert.match(source, /letting_budget.*letting_prime/, "both letting agents are included in the city");

console.log("QA smoke checks passed: production bundle, six tabs, city destinations, services, interactions and core activities.");

assert.ok((await liveData("locations")).every((item) => Number.isFinite(item.x) && Number.isFinite(item.y)), "city destinations have map coordinates");
assert.match(source, /mapDistance\(current.id,selected.id\)/, "popup travel estimates use map distance");
assert.match(source, /cityRouteDistance\(from.id,destination.id,game.city.homeNeighbourhood,game.city.map\)/, "travel follows shortest road route");
assert.match(source, /roads:\[string,string\]\[\]/, "city roads are defined as reusable graph links");

assert.match(source, /type PropertyRoom/, "property rooms are modelled");
assert.match(source, /usedRoomFloor\(room\)/, "furniture capacity is checked per room");
assert.match(source, /data-room="\$\{room.id\}"/, "furniture placement selects a room");
assert.match(source, /name:"Bedroom",floorSize:12/, "starter apartment has room layouts");

assert.match(source, /function generateCityMap\(/, "new saves generate a city map");
assert.match(source, /return \{seed,positions,roads:network\.roads,bends:network\.bends\}/, "generated city stores a seed, buildings and street network");
assert.match(source, /parsed\.city\?\.map\?\.positions && Object\.keys\(parsed\.city\.map\.positions\)\.some\(id=>id\.startsWith\("street-"\)\) \? parsed\.city\.map : generateCityMap/, "older saves migrate to the connected street layout");
assert.ok(cityIds.includes("cafe"), "city includes a cafe");
assert.ok(cityIds.includes("restaurant"), "city includes a restaurant");
assert.ok(cityIds.includes("gym"), "city includes a gym");
assert.ok(cityIds.includes("nightlife"), "city includes nightlife");
assert.ok(cityIds.includes("arcade"), "city includes an arcade");
assert.match(source, /home:\{label:"Sleep for the night"/, "home location offers sleep");

assert.match(source, /function prioritiesView\(\)[\s\S]*groupByPlace\(game\.routine/, "routine screen groups priorities by place");
assert.match(source, /data-open-variant/, "routine approach opens a dedicated picker sheet");
assert.match(source, /function variantSheetView\(/, "approach picker lists variant details in a sheet");
assert.match(source, /data-routine-variant[^>]*data-variant-id/, "variant choices preserve routine variant data attributes");
assert.match(source, /function chooseRoutineEntry\(\)[\s\S]*chooseEntry\(game\.routine[\s\S]*canDo:e=>entryCanDo\(e\)/, "automatic selector considers routine entries that require travel");
assert.match(source, /if\(next\.placeId!==game\.city\.locationId\) \{ autoTravelTo\(next\.placeId\)/, "the character travels to the chosen place first");
assert.match(source, /function activityTargetLocation\(/, "automatic activities resolve destination locations");
assert.match(source, /city\.travel=\{target,remaining:minutes,total:minutes\}/, "walking progress is persisted in game state");
assert.match(source, /if \(!game\.active && game\.city\.travel\)/, "simulation completes travel before starting an activity");
assert.match(source, /Currently unavailable/, "priority screen explains unavailable actions");

assert.match(source, /function dailyScheduleScore\(a:Action\)/, "autonomous scheduler scores activities using daily routine");
assert.match(source, /const urgency=Object\.entries\(v\.effects\)/, "autonomous scheduler responds to unmet needs and activity side effects");
assert.match(source, /hour>=20\|\|hour<6/, "sleep receives a night-time schedule preference");
assert.match(source, /hour>=8&&hour<12/, "work receives a daytime schedule preference");
assert.match(source, /hour>=18&&hour<23/, "entertainment receives an evening schedule preference");
assert.match(source, /const entryScore=\(e:RoutineEntry\)=>withEntry\(e,a=>dailyScheduleScore\(a\)\)/, "automatic selection uses daily schedule scores");

assert.match(source, /function dayOfWeek\(\)/, "weekly schedule identifies day of week");
assert.match(source, /function isWeekend\(\)/, "weekly schedule identifies weekends");
assert.match(source, /!e \|\| !j \|\| isWeekend\(\)/, "automatic work is unavailable on weekends");
assert.match(source, /routine=isWeekend\(\)\?-100/, "work is strongly deprioritised on weekends");
assert.match(source, /routine=isWeekend\(\)\?\(hour>=12&&hour<23\?22:-8\)/, "weekend leisure receives a daytime and evening preference");
assert.match(source, /Today: \$\{weekdayName\(\)\}/, "employment page displays the current weekday and schedule type");

assert.match(source, /refit-current/, "current task is rendered in the reference header");
assert.match(source, /function moveHomeToNeighbourhood\(/, "moving home updates its city position");
assert.match(source, /game\.city\.map\.positions\.home=/, "moving home relocates the home map node");
assert.match(source, /game\.city\.map\.roads=network\.roads;game\.city\.map\.bends=network\.bends/, "moving home rebuilds its road connections");
assert.match(source, /game\.city\.travel=\{target:destination\.id,remaining:minutes,total:minutes\}/, "manual travel persists a trip instead of teleporting");
assert.match(source, /Travelling to \$\{cityLocations\.find/, "header identifies active travel destination");

assert.match(source, /function buildCityRoadNetwork\(/, "city generates a connected street network");
assert.match(source, /const xs=\[10,26,42,58,74,90\],ys=\[10,26,42,58,74,90\]/, "city streets form a block grid");
assert.match(source, /Two street connections per destination create loops and alternative routes/, "destinations connect to multiple streets");
assert.match(source, /new Set\(Object\.keys\(map\.positions\)\)/, "route finding includes street intersections");
assert.match(source, /game\.city\.map\.roads=network\.roads;game\.city\.map\.bends=network\.bends/, "moving home reconnects it to the street network");

assert.match(source, /let activePage = "home"/, "home dashboard is the main screen on launch");
assert.match(styles, /\.city-mode \.city-map\{position:absolute;inset:0;width:100%;height:100%/, "city map fills the viewport");
assert.match(source, /function setupCityMapGestures\(/, "map supports touch gestures");
assert.match(source, /pointermove/, "map supports drag and pinch");
assert.match(source, /addEventListener\("wheel"/, "map supports wheel zoom");
assert.match(source, /Object\.values\(pos\)/, "map bounds include street intersections");
assert.match(source, /city-map-world/, "map content is a pannable and zoomable layer");

assert.match(source, /refit-home-line/, "header shows home and monthly rent");
assert.match(source, /id="weekday"/, "header shows weekday");
assert.match(source, /class="status-activity(?: refit-current)?"/, "Do tab shows current activity status");
assert.match(refitStyles, /\.refit-home-line/, "compact three-row reference header styles exist");
assert.match(refitStyles, /#status \.needs\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/, "needs use a three-column grid");

assert.match(source, /<div class="refit-top-row refit-identity-row">[\s\S]*?<div class="refit-time-row">/, "header uses two compact rows");
assert.ok(refitStyles.includes(".refit-time-row .refit-controls button,.refit-time-row .refit-controls select{min-height:44px}"), "header Play and speed controls meet the 44px touch target");
assert.ok(!refitStyles.includes(".refit-time-row .refit-controls button{min-height:32px}") && !refitStyles.includes(".refit-time-row .refit-controls select{min-height:32px}"), "header controls are not reduced below 44px later in the cascade");
assert.ok(refitStyles.includes(".build-sheet{position:fixed;z-index:51;left:0;bottom:calc(var(--tabh) + env(safe-area-inset-bottom));transform:none;width:min(88vw,390px);height:min(50dvh,430px);max-height:50dvh"), "Build opens as a left-side popup within the 50vh limit");
assert.match(source, /function buildSheetView\(/, "Build opens as a dedicated sheet");
assert.match(source, /data-build-close/, "Build sheet has close controls");
assert.match(source, /data-build-property/, "Build sheet can switch properties");
assert.match(source, /p\.owned\?"Owned":"Rented"/, "Build sheet identifies each owned or rented property");
assert.match(source, /p\.name\}<small>\$\{p\.owned/, "Build selector names the actual property");
assert.match(source, /data-open-build/, "City and Money property views open Build");
assert.match(source, /data-open-build/, "City property sheets and Money properties open Build");
assert.match(refitStyles, /\.build-sheet\{position:fixed[^}]*height:min\(50dvh,430px\);max-height:50dvh/, "Build sheet stays within the 50vh sheet limit");
assert.match(refitStyles, /\.build-backdrop\{position:fixed;inset:0 0 calc\(var\(--tabh\) \+ env\(safe-area-inset-bottom\)\)/, "Build backdrop leaves the bottom tab bar accessible");
assert.match(refitStyles, /\.build-property-tab small\{display:block/, "Build property selector shows a compact ownership label");
assert.match(refitStyles, /\.city-filter-chips\{display:flex;flex-wrap:wrap;gap:6px;overflow:visible/, "City filters wrap without horizontal scrolling");
assert.match(refitStyles, /\.city-filter-chips button\{[^}]*min-height:44px/, "City filter chips meet the 44px tap target minimum");
assert.match(refitStyles, /#panel button,\.dash button,\.build-sheet button\{min-width:44px;min-height:44px\}/, "UI content buttons meet the 44px tap target minimum");
assert.match(refitStyles, /\.variant-sheet\{[^}]*max-height:50dvh;overflow-y:auto/, "routine approach sheet stays within the 50vh limit and scrolls internally");
assert.match(refitStyles, /\.variant-backdrop\{[^}]*calc\(var\(--tabh\) \+ env\(safe-area-inset-bottom\)\)/, "routine approach backdrop leaves the bottom tabs accessible");
assert.match(refitStyles, /\.variant-sheet button\{min-width:44px;min-height:44px\}/, "routine approach choices and close control meet the 44px tap target minimum");
assert.match(source, /window\.addEventListener\("popstate",\(\)=>\{if\(variantSheet\)/, "Android/browser Back closes the routine approach sheet");
assert.match(source, /if\(variantSheet\)closeVariantSheet\(\);else if\(buildSheetOpen\)/, "Escape closes the topmost approach or Build sheet");
assert.doesNotMatch(styles + "\n" + refitStyles, /overflow-x\s*:\s*(?:auto|scroll)\b/i, "application styles do not introduce horizontal scrolling");


assert.match(source, /function pauseForSheet\(/, "opening a sheet soft-pauses simulation");
assert.match(source, /function resumeAfterSheet\(/, "closing a sheet restores its prior running state");
const dashboard = await readFile("src/ui/dashboard.ts", "utf8");
assert.match(dashboard, /sheetChange: \(open: boolean\) => void/, "dashboard exposes sheet lifecycle to the simulation");
assert.match(dashboard, /host!\.sheetChange\(true\)/, "dashboard sheets soft-pause on open");
assert.match(dashboard, /host\?\.sheetChange\(false\)/, "dashboard sheets restore simulation on close or browser back");
assert.match(source, /sheetAutoPaused=false;\s*game\.running = true/, "manual Play overrides the automatic sheet pause");

assert.match(source, /id="status-mood"/, "Do status shows a mood chip");
assert.match(source, /id="fulfilment-progress"/, "Do status includes a fulfilment bar");
assert.match(refitStyles, /\.status-fulfilment/, "fulfilment bar has compact styling");

// T-002: every catalogued skill is tracked and shown by category.
const skillCatalog = JSON.parse(await readFile("design/data/skills.json", "utf8")).items;
assert.ok(skillCatalog.length > 0, "skill catalog is populated");
assert.match(source, /trackedSkillKeys\.map\(key => \[key, Math\.max\(0, Math\.min\(100, Number\(parsed\.skillLevels/, "existing saves migrate all skill levels into the 0–100 range");
assert.match(source, /new Set\(Object\.values\(skillCategories\)\)/, "Character groups skills by catalog category");
assert.match(source, /negativeSkillKeys\.has\(key\) \? " skill-negative"/, "negative-polarity skills receive a distinct class");
assert.ok(refitStyles.includes(".skill-negative span,#panel .skill-negative b{color:var(--bad)}"), "negative skills use the adverse color token");
assert.match(refitStyles, /\.skill-negative \.skill-track i\{background:var\(--bad\)\}/, "negative skill bars use the adverse color token");
const skillSystem = await readFile("src/systems/skills.ts", "utf8");
assert.match(skillSystem, /allSkills\.map\(skill => \[skill\.id, skill\.label\]\)/, "all catalogued skills, including planned skills, are tracked");
assert.match(skillSystem, /Math\.min\(100, \(levels\[key\] \?\? 0\) \+ amount\)/, "skill gains are capped at 100");
assert.match(skillSystem, /Math\.min\(100, levels\[key\] - minutes \/ 60 \* 0\.015\)/, "skill decay preserves the 0–100 range");
assert.equal(new Set(skillCatalog.map(skill => skill.id)).size, skillCatalog.length, "skill catalog IDs are unique");
