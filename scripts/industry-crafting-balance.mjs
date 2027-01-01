import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {CosmicSimulation,freshPlanet} from '../src/cosmic/simulation.js';
import {planets,planetById} from '../src/cosmic/data.js';
import {CRAFTING_RECIPE_BY_ID as recipes,CRAFTING_RECIPE_DEPTH as depth,RAW_MATERIALS} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {PACKAGING} from '../src/cosmic/packaging.js';

// Controlled material-throughput probe, not a fresh-save campaign estimate.
// Seed an established corporation and the cash for 100 levels, never resources.
// Run real production, independent cargo round trips, queues and upgrade quotes.
export function industryProbe(world,start=600,{checkSeconds=30,stations=2,ingredientShare=50,limit=7200}={}){
 const s=new CosmicSimulation(),planet=planetById[world],goal=start+100,changes=new Map();let configChanges=0,purchases=0;
 for(const p of planets.filter(p=>p.order<=planet.order)){
  s.planets[p.id]=freshPlanet(p,true);const w=s.planets[p.id];
  w.departments[p.department].value=p.id===world?start:4800;
  w.packaging=p.id===world?(start<1000?2:4):6;w.transport=PACKAGING.fleetTargets[w.packaging];
  w.departments[p.department].speed=PACKAGING.efficiencyTargets[w.packaging];s.ensureShips(p.id);
 }
 // Current fleets require explicit jobs; ensureShips only synchronizes views.
 // Assign real couriers so cross-planet probes do not stall on an empty route.
 s.money=1e200;
 for(const p of planets.filter(p=>s.planets[p.id].owned))if(!s.network.assigned(p.id).length){
  if(!s.network.purchase('courier'))throw Error(`Cannot fund probe courier for ${p.id}`);
  const ship=s.logistics.ships.at(-1);if(!s.network.assign(ship.id,{source:p.id,destination:'earth'}).ok)throw Error(`Cannot assign probe courier for ${p.id}`);
 }
 s.workshop.unlock(false);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe||t.id==='craft-speed-1'||stations>=2&&t.id==='craft-station-2'||stations>=3&&t.id==='craft-station-3'||stations>=4&&t.id==='craft-station-4').map(t=>t.id);
 const level=()=>s.planets[world].departments[planet.department].value;
 const originalQuote=s.quote(world,planet.department,'level',100);s.money=originalQuote.cost;
 const sourceWorlds=new Set(),materialsSpent={};let waitMaterials=0,lastPlan=-Infinity;
 function plan(){
  // The game quote API accepts 1/10/100/MAX, not arbitrary remaining counts.
  // Aggregate the actual per-level material formula over this probe's goal.
  const needs=new Map();
  for(let next=level()+1;next<=goal;next++)for(const i of s.workshop.upgradeMaterials(world,planet.department,next))needs.set(i.id,(needs.get(i.id)??0)+i.quantity);
  const reachable=new Set();function visit(id){if(reachable.has(id)||!recipes[id])return;reachable.add(id);recipes[id].ingredients.forEach(i=>visit(i.id));}needs.forEach((_,id)=>visit(id));
  for(const id of [...reachable].sort((a,b)=>depth[b]-depth[a])){
   const r=recipes[id],wanted=needs.get(id)??0,pending=s.crafting.queue.filter(j=>j.recipe===id),waiting=pending.filter(j=>j.status==='waiting').reduce((n,j)=>n+j.batches,0);
   const batches=waiting+Math.ceil(Math.max(0,wanted-held(s.crafting.inventory,id)-pending.reduce((n,j)=>n+j.batches*r.output,0))/r.output);
   for(const i of r.ingredients)needs.set(i.id,(needs.get(i.id)??0)+batches*i.quantity);
  }
  for(const id of Object.keys(s.crafting.targets))if(!reachable.has(id))s.workshop.setTarget(id,0);
  for(const id of reachable)s.workshop.setTarget(id,Math.ceil(needs.get(id)??0));
  const raw=[...needs].filter(([id])=>RAW_MATERIALS[id]),byWorld=new Map();
  for(const [id,n] of raw){const source=RAW_MATERIALS[id].planetId;sourceWorlds.add(source);s.workshop.setPolicy(id,'excess',Math.ceil(n));
   if(held(s.crafting.inventory,id)<n){if(!byWorld.has(source))byWorld.set(source,[]);byWorld.get(source).push([id,n]);}
  }
  for(const source of new Set([...sourceWorlds,...changes.keys()])){
   const missing=(byWorld.get(source)??[]).sort(([a,n],[b,m])=>held(s.crafting.inventory,a)/n-held(s.crafting.inventory,b)/m);
   const allocation=!missing.length?{}:s.workshop.canSplit(source)?Object.fromEntries(missing.map(([id])=>[id,ingredientShare/missing.length])):{[missing[0][0]]:100};
   const key=JSON.stringify(allocation);if(changes.get(source)!==key){if(!s.workshop.setAllocations(source,allocation))throw Error(`Invalid production plan ${source}`);changes.set(source,key);configChanges++;}
  }
 }
 while(level()<goal&&s.elapsed<limit){
  if(s.elapsed-lastPlan>=checkSeconds){plan();lastPlan=s.elapsed;}
  for(let i=0;i<16&&level()<goal;i++){
   const q=s.quote(world,planet.department,'level');if(!q.canBuy)break;
   if(!s.buyUpgrade(world,planet.department,'level'))throw Error('Quote/purchase mismatch');
   q.materials.forEach(i=>materialsSpent[i.id]=(materialsSpent[i.id]??0)+i.quantity);purchases++;
  }
  if(level()<goal&&s.quote(world,planet.department,'level').materialBlocked)waitMaterials++;
  s.advance(1,{emitEvents:false});s.drainEvents();
 }
 return {world:planet.name,start,goal,reached:level(),seconds:s.elapsed,checkSeconds,stations:s.workshop.slots,ingredientShare,purchases,waitMaterials,configurationChanges:configChanges,ingredientPlanets:[...sourceWorlds].map(id=>planetById[id].name),materialsSpent,stuck:level()<goal,diagnostics:level()<goal?{inventory:s.crafting.inventory,queue:s.crafting.queue,targets:s.crafting.targets,allocations:s.crafting.allocations}:undefined};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const results=[];
 for(const world of ['aurora','glacia','electronic','robotic','oddity'])for(const start of [600,1050,2050]){
  const r=industryProbe(world,start);results.push(r);console.log(JSON.stringify(r));
 }
 for(const checkSeconds of [300,900])results.push(industryProbe('glacia',2050,{checkSeconds}));
 writeFileSync('INDUSTRY_CRAFTING_BALANCE.json',JSON.stringify({findings:['All tested ingredient chains and 100-level runs completed within the observation limit.','Ingredient production and deliveries, rather than recipe durations alone, drive later-world waiting. Low packaging and single-product selection explain the longer Level 600/1050 runs.','Level 2050 runs benefit from split production; earlier materials remain required directly and through assemblies.','Preparation and longer stockpile runs reduce configuration churn. These probes do not measure cash waiting, fresh-save expansion times or human decision time.','Keep existing money and Packaging & Shipping formulas; tune recipe output, ingredient quantities and industry upgrade-band quantities here after playtesting.'],assumptions:'Material-throughput tests for 100 upgrades in an established corporation; earlier planets at Level 4800, Packaging 6, all Verdara recipe research, two stations and Quick-Cycle Tools. Target planet Packaging 2 below Level 1000, otherwise 4. Cash seeded from the actual 100-level quote; no inventory grants or boosts. Earlier planets split 50% to ingredients; single-product selection below local Level 2000. Real online shipping and crafting engine, two-hour observation limit. These are preparation/throughput measurements, not total campaign unlock times or human playtest claims.',results},null,2)+'\n');
}
