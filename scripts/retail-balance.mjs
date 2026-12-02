import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {CosmicSimulation,freshPlanet} from '../src/cosmic/simulation.js';
import {planets,planetById} from '../src/cosmic/data.js';
import {RETAILERS,RETAILER_BY_ID} from '../src/cosmic/retailConfig.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {RAW_MATERIALS,CRAFTING_RECIPE_BY_ID as recipes,CRAFTING_RECIPE_DEPTH as depth} from '../src/cosmic/craftingRecipes.js';
import {PACKAGING} from '../src/cosmic/packaging.js';
import {addMaterial,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

const frontiers={'outfit-boutique':4,'lunch-counter':4,'produce-market':4,'convenience-store':6,'family-grocery':9,'dessert-cafe':6,'gourmet-restaurant':9,'home-market':13,'tech-outlet':16,'luxury-dining':9,'explorer-outfitters':22,'interstellar-luxury':27,'curiosity-gallery':29};
function setup(frontier){
 const s=new CosmicSimulation();
 for(const p of planets.slice(0,frontier+1)){
  s.planets[p.id]=freshPlanet(p,true);const world=s.planets[p.id],level=frontier===4?(p.order===frontier?500:1050):2500;
  world.departments[p.department].value=level;world.packaging=frontier===4?2:5;
  world.transport=PACKAGING.fleetTargets[world.packaging];world.departments[p.department].speed=PACKAGING.efficiencyTargets[world.packaging];s.ensureShips(p.id);
 }
 s.workshop.unlock(false);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe&&t.level<=s.planets.venus.departments.fruit.value||frontier>4&&['craft-station-2','craft-speed-1'].includes(t.id)).map(t=>t.id);
 s.money=0;return s;
}
function assignments(s,id){const d=RETAILER_BY_ID[id],items=s.retailNetwork.defaults(d);
 // Use the earliest accessible entree/dessert first; later alternatives remain
 // player options. This avoids automatically diverting the newest industry.
 d.slots.forEach((slot,index)=>{if(slot.kind==='crafted')items[index]=slot.ids.find(id=>s.workshop.accessible(id))??items[index];});
 return items;
}
function planSupply(s,baskets,second){
 const demand=new Map(),rawRetail=new Map(),reachable=new Set();
 for(const [id,items]of baskets){const d=RETAILER_BY_ID[id];items.forEach((item,index)=>{
  const map=RAW_MATERIALS[item]?rawRetail:demand;map.set(item,(map.get(item)??0)+d.slots[index].quantity*s.retail.bufferBaskets);
 });}
 function visit(id){if(reachable.has(id)||!recipes[id])return;reachable.add(id);recipes[id].ingredients.forEach(i=>visit(i.id));}
 demand.forEach((_,id)=>visit(id));
 for(const id of [...reachable].sort((a,b)=>depth[b]-depth[a])){
  const r=recipes[id],wanted=demand.get(id)??0,pending=s.crafting.queue.filter(j=>j.recipe===id),waiting=pending.filter(j=>j.status==='waiting').reduce((n,j)=>n+j.batches,0);
  const batches=waiting+Math.ceil(Math.max(0,wanted-held(s.crafting.inventory,id)-pending.reduce((n,j)=>n+j.batches*r.output,0))/r.output);
  for(const i of r.ingredients)demand.set(i.id,(demand.get(i.id)??0)+batches*i.quantity);
 }
 for(const id of reachable)s.workshop.setTarget(id,Math.ceil(demand.get(id)??0));
 const raw=new Map(rawRetail);
 for(const [id,n]of demand)if(RAW_MATERIALS[id]){raw.set(id,(raw.get(id)??0)+n);s.workshop.setPolicy(id,'excess',Math.ceil(n));}
 const supplies=new Map();for(const [id,n]of raw){if(!n)continue;const world=RAW_MATERIALS[id].planetId;if(!supplies.has(world))supplies.set(world,[]);supplies.get(world).push([id,n]);}
 let changes=0;
 for(const world of Object.keys(s.crafting.allocations))if(!supplies.has(world))supplies.set(world,[]);
 for(const [world,items]of supplies){const newest=`product:${planetById[world].department}:${s.product(world,planetById[world].department).id}`;
  const old=items.filter(([id,n])=>id!==newest&&held(s.crafting.inventory,id)<n),allocation={};
  if(old.length&&s.workshop.canSplit(world))for(const [id]of old)allocation[id]=5/old.length;
  else if(old.length)allocation[old[Math.floor(second/180)%old.length][0]]=100;
  if(JSON.stringify(allocation)!==JSON.stringify(s.crafting.allocations[world]??{})){if(!s.workshop.setAllocations(world,allocation))throw Error(`Invalid supply ${world}`);changes++;}
 }
 return changes;
}
export function retailProbe(ids,{seconds=3600,mode='normal',capacity=0}={}){
 const frontier=Math.max(...ids.map(id=>frontiers[id])),retail=setup(frontier),baseline=setup(frontier);
 if(mode==='older-world')for(const sim of [retail,baseline])sim.planets.venus.departments.fruit.value=4800;
 if(mode==='supplied-network')for(const sim of [retail,baseline])for(const p of planets.slice(0,frontier+1)){const w=sim.planets[p.id];w.packaging=10;w.transport=PACKAGING.fleetTargets[10];w.departments[p.department].speed=PACKAGING.efficiencyTargets[10];sim.ensureShips(p.id);}
 const baskets=ids.map(id=>[id,assignments(retail,id)]);
 // Same starting investment budget in both branches. No granted products,
 // manufactured goods, prestige, boosts or retired research.
 const budget=ids.reduce((n,id)=>n+retail.retailNetwork.offer(id).cost,0)*1.1;retail.money=baseline.money=budget;
 const cashGoal=budget+baseline.quote(planets[frontier].id,planets[frontier].department,'level',100).cost;
 let openedAt=null,breakEven=null,lastBehind=-1,baselineCashGoal=null,retailCashGoal=null,configurationChanges=0;
 const blocked={},perShop={};
 for(let second=0;second<seconds;second++){
  if(second%60===0&&!(mode==='manufacturing-shortage'&&second>=Math.floor(seconds/2)))configurationChanges+=planSupply(retail,baskets,second);
  for(const [id,items]of baskets){
   if(!retail.retail.businesses[id]&&retail.retailNetwork.offer(id).canBuy){retail.retailNetwork.buy(id);retail.retailNetwork.configure(id,items);retail.retailNetwork.setActive(id,true);openedAt??=second;
    
   }
   const b=retail.retail.businesses[id];if(!b)continue;
   if(second%60===0&&b.tier<capacity&&retail.retailNetwork.offer(id).canBuy)retail.retailNetwork.buy(id);
   if(mode==='shortage'&&second===Math.floor(seconds/2))retail.retailNetwork.configure(id,[null,...b.assignments.slice(1)]);
   if(mode==='manufacturing-shortage'&&second===Math.floor(seconds/2))for(const material of Object.keys(retail.crafting.targets))retail.workshop.setTarget(material,0);
   const why=retail.retailNetwork.bottleneck(id).split(':')[0];blocked[why]=(blocked[why]??0)+1;
  }
  baseline.advance(1,{emitEvents:false});retail.advance(1,{emitEvents:false});baseline.drainEvents();retail.drainEvents();
  if(openedAt!==null&&retail.money>=baseline.money&&breakEven===null)breakEven=second+1;
  if(openedAt!==null&&retail.money<baseline.money)lastBehind=second;
  if(baseline.money>=cashGoal&&baselineCashGoal===null)baselineCashGoal=second+1;
  if(retail.money>=cashGoal&&retailCashGoal===null)retailCashGoal=second+1;
 }
 for(const [id]of baskets){const b=retail.retail.businesses[id];perShop[id]=b?{...b.stats,capacityLevel:b.tier+1,revenuePerSecond:b.stats.revenue/seconds,extraProfitPerSecond:b.stats.premium/seconds,marginOnlyPaybackSeconds:b.stats.premium?b.stats.spent/(b.stats.premium/seconds):null}:null;}
 // Replay a ten-minute segment through the actual save/offline entry point.
 const checkpoint=captureCosmicSave(retail,100000),offline=new CosmicSimulation();retail.advance(600,{emitEvents:false});restoreCosmicSave(offline,checkpoint,700000);
 if(JSON.stringify(retail.capture())!==JSON.stringify(offline.capture()))throw Error('Offline retail mismatch');
 const earned=checkpoint.state.stats.earned,revenue=Object.values(perShop).reduce((n,r)=>n+(r?.revenue??0),0);
 return {ids,frontier:planets[frontier].name,seconds,mode,targetCapacityLevel:capacity+1,openedAt,configurationChanges,
  baselineRevenue:baseline.stats.earned,totalRevenue:earned,retailRevenue:revenue,retailIncomePercent:earned?revenue/earned*100:0,
  grossIncomeFactor:baseline.stats.earned?earned/baseline.stats.earned:1,netFundsFactor:baseline.money?checkpoint.state.money/baseline.money:1,
  firstCrossingSeconds:breakEven,breakEvenSeconds:checkpoint.state.money>=baseline.money?lastBehind+1:null,cashGoal:{baseline:baselineCashGoal,retail:retailCashGoal,meaning:'Time to fund the same fixed 100-level cash quote, including the retail investment. Material availability and actual level purchases are not included.'},perShop,bottleneckSeconds:blocked,offlineMatches:true};
}
export function preparedUpgradeRace(seconds=7200){
 const wholesale=setup(4),retail=setup(4),world=planets[4],material=wholesale.workshop.upgradeMaterials(world.id,world.department,501)[0];
 // Isolate the cash decision with an identical, explicitly prepared 100-level
 // material stockpile in both branches. No cash is granted for this race.
 for(const s of [wholesale,retail]){s.workshop.setPolicy(material.id,'store');addMaterial(s.crafting.inventory,material.id,material.quantity*100,s.workshop.product(material.id).price*material.quantity*100);s.retailNetwork.setReserve(material.id,0,material.quantity*100);}
 const reached={wholesale:null,retail:null};let openedAt=null;
 for(let second=0;second<seconds;second++){
  if(!retail.retail.businesses['outfit-boutique']&&retail.retailNetwork.offer('outfit-boutique').canBuy){retail.retailNetwork.buy('outfit-boutique');retail.retailNetwork.setActive('outfit-boutique',true);openedAt=second;}
  if(second%60===0&&retail.retail.businesses['outfit-boutique'])retail.retailNetwork.configure('outfit-boutique',retail.retailNetwork.defaults(RETAILER_BY_ID['outfit-boutique']));
  for(const [name,s]of [['wholesale',wholesale],['retail',retail]]){
   if(name==='wholesale'||openedAt!==null)for(let n=0;n<16&&s.planets[world.id].departments[world.department].value<600;n++)if(!s.buyUpgrade(world.id,world.department,'level'))break;
   if(s.planets[world.id].departments[world.department].value===600&&reached[name]===null)reached[name]=second;
   s.advance(1,{emitEvents:false});s.drainEvents();
  }
  if(reached.wholesale!==null&&reached.retail!==null)break;
 }
 return {assumptions:'Real Product Level purchases from 500 to 600 on the fifth planet. Identical prepared 300-unit upgrade stockpiles; zero initial cash. Wholesale buys levels immediately; retail deliberately saves for an Outfit Boutique before buying levels, and updates its raw assortment once per minute. Other planets stay at established levels. This compares two strategies rather than guaranteeing retail is always the better immediate purchase.',seconds,retailerOpenedAt:openedAt,reached600:reached,finalLevels:{wholesale:wholesale.planets[world.id].departments[world.department].value,retail:retail.planets[world.id].departments[world.department].value},retailStats:retail.retail.businesses['outfit-boutique']?.stats??null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const results=[];
 for(const d of RETAILERS){const r=retailProbe([d.id]);results.push(r);console.log(JSON.stringify(r));}
 for(const [ids,options]of [[['lunch-counter','produce-market'],{}],[['family-grocery','gourmet-restaurant','luxury-dining'],{}],[['lunch-counter'],{mode:'shortage'}],[['dessert-cafe'],{mode:'manufacturing-shortage'}],[['outfit-boutique'],{capacity:3}],[['produce-market'],{mode:'older-world'}],[['family-grocery'],{capacity:3,seconds:14400}],[['family-grocery'],{capacity:3,seconds:14400,mode:'supplied-network'}]]){const r=retailProbe(ids,options);results.push(r);console.log(JSON.stringify(r));}
 const upgradeRace=preparedUpgradeRace();console.log(JSON.stringify({upgradeRace}));
 writeFileSync('RETAIL_BALANCE.json',JSON.stringify({assumptions:'Paired income simulations (one hour unless stated; four hours for grocery expansion tests) with real production, round-trip shipping, inventory, crafting and paid retail investments. Early five-world corporations have previous worlds at Level 1050 and their fifth world at Level 500, with Packaging 2; established later corporations at Level 2500/Packaging 5 with appropriate Verdara recipe research, two crafting stations and Quick-Cycle Tools. Both branches receive the same opening cash budget; no inventory is granted in the paired income probes. Retail plans supply every minute, using 5% split production when available and single-product changes otherwise. Wholesale baseline leaves all newest products autoselling. Cash-goal timings measure purchasing power, not a full fresh-save campaign or material-gated level milestones. Margin-only payback excludes diverted wholesale income; paired break-even includes investment and opportunity costs. Capacity expansions are paid only when affordable. The older-world scenario develops Verdara to Level 4800 in both branches before comparing retail, illustrating how the preferred retailer can change; that earlier planetary investment is not priced in this throughput test. The supplied-network case gives both branches the same previously established Packaging 10 fleet and production; the cost of those common prior planetary investments is excluded. The separate prepared-upgrade race states its own stockpile assumptions.',results,upgradeRace},null,2)+'\n');
}
