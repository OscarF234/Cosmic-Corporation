import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RECIPE_BY_ID as recipes,RAW_MATERIALS} from '../src/cosmic/craftingRecipes.js';
import {RECIPE_RESEARCH,CRAFTING_RESEARCH_BY_ID as techs} from '../src/cosmic/craftingResearch.js';
import {inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {writeFileSync} from 'node:fs';

// No starting resource grants, temporary boosts, old research or prestige.
// Money only becomes spendable after real deliveries. Before local Level 2000
// the policy alternates one ingredient at 100% with normal cash production.
export function probe(profile='prepared',goal=4800,limit=7*86400){
 const s=new CosmicSimulation({materialUpgrades:profile!=='money-only'}),marks={},research=[],changes=[],wait={money:0,materials:0,both:0,away:0};
 let lastPlan=-Infinity,lastKey='',purchases=0;const level=()=>s.planets.venus.departments.fruit.value;
 function plan(){
  const raw={},targets={},requiredTech=new Set(),buffer=profile==='reactive'?60:240;
  function expand(id,n,trail=new Set()){
   if(trail.has(id))throw Error('Recipe cycle');
   if(RAW_MATERIALS[id]){raw[id]=(raw[id]??0)+n;return;}
   const r=recipes[id],tech=RECIPE_RESEARCH[id];
   if(!s.workshop.recipeUnlocked(id)&&tech){prepareTech(tech);return;}
   if(!s.workshop.accessible(id))return;
   targets[id]=Math.max(targets[id]??0,n);
   // A previously queued batch still needs its full inputs, even when only a
   // few levels remain in this band and the desired stock target falls.
   const waiting=s.crafting.queue.filter(j=>j.recipe===id&&j.status==='waiting').reduce((sum,j)=>sum+j.batches,0);
   const batches=Math.max(waiting,Math.ceil(Math.max(0,n-s.workshop.pipeline(id))/r.output));
   if(batches)for(const i of r.ingredients)expand(i.id,batches*i.quantity,new Set(trail).add(id));
  }
  function prepareTech(id){
   if(requiredTech.has(id)||s.workshop.researchComplete(id))return;
   requiredTech.add(id);const t=techs[id];if(level()<t.level)return;
   t.requires.forEach(prepareTech);for(const i of t.materials)expand(i.id,i.quantity);
  }
  const band=s.workshop.band(level()+1),next=s.workshop.upcoming(level());
  for(const b of [band,profile!=='reactive'&&next&&next.from-level()<=150?next:null].filter(Boolean))
   for(const i of b.materials)expand(i.id,Math.min(buffer,Math.max(1,b.to-Math.max(level(),b.from-1))*i.quantity));
  for(const t of s.workshop.researchOffers())if(!t.recipe&&t.available)prepareTech(t.id);
  for(const id of Object.keys(s.crafting.targets))if(!(id in targets))s.workshop.setTarget(id,0);
  for(const [id,n]of Object.entries(targets))s.workshop.setTarget(id,Math.ceil(n));
  for(const [id,n]of Object.entries(raw))s.workshop.setPolicy(id,'excess',Math.ceil(n));
  const needed=Object.entries(raw).filter(([id,n])=>s.workshop.pipeline(id)<n).sort((a,b)=>(held(s.crafting.inventory,a[0])/a[1])-(held(s.crafting.inventory,b[0])/b[1]));
  let allocation={};
  // Once a cash-only purchase is blocked, replenish income before another
  // ingredient run. A stock target sells excess after the input is collected.
  const q=s.quote('venus','fruit','level');
  if(needed.length&&(q.materialBlocked||s.money>=q.cost*8))allocation=s.workshop.canSplit('venus')
   ?Object.fromEntries(needed.map(([id])=>[id,25/needed.length])):{[needed[0][0]]:100};
  const key=JSON.stringify(allocation);if(key!==lastKey){if(!s.workshop.setAllocations('venus',allocation))throw Error('Invalid production plan');lastKey=key;changes.push({second:s.elapsed,level:level(),allocation});}
  for(const id of requiredTech){const q=s.workshop.researchOffer(id);if(q.canBuy&&s.money>=q.cost*1.2){s.workshop.buyResearch(id);research.push({id,second:s.elapsed,level:level()});}}
 }
 while(s.elapsed<limit&&level()<goal){
  const playing=profile!=='casual'||s.elapsed<600||s.elapsed%600<30;
  if(playing){
   if(s.crafting.unlocked&&profile!=='money-only'&&s.elapsed-lastPlan>=(profile==='casual'?600:60)){plan();lastPlan=s.elapsed;}
   const packaging=s.packagingOffer('venus');if(packaging.canBuy&&level()>=[75,300,675,1050,1500,2000,2700,3500,4200,4800][s.planets.venus.packaging??0])s.buyPackaging('venus');
   for(let i=0;i<16&&level()<goal;i++){if(!s.buyUpgrade('venus','fruit','level'))break;purchases++;for(const n of [250,350,500,750,1000,1100,1500,2000,2500,3000,3600,4200,4800])if(level()>=n&&marks[n]===undefined)marks[n]=s.elapsed;}
   const q=s.quote('venus','fruit','level');if(!q.canBuy)wait[q.cost>s.money?(q.materialBlocked?'both':'money'):'materials']++;
  }else wait.away++;
  s.advance(1,{emitEvents:false});s.drainEvents();
 }
 const intervals=changes.slice(1).map((c,i)=>c.second-changes[i].second);
 return {profile,goal,level:level(),elapsed:s.elapsed,marks,research,wait,purchases,productionChanges:changes.length,averagePlanSeconds:intervals.reduce((a,b)=>a+b,0)/Math.max(1,intervals.length),stuck:level()<goal,diagnostics:level()<goal?{quote:s.quote('venus','fruit','level'),inventory:s.crafting.inventory,targets:s.crafting.targets,queue:s.crafting.queue,allocation:s.workshop.allocation('venus')}:undefined};
}
if(process.argv[1]?.endsWith('sustained-crafting-balance.mjs')){
 const results=['money-only','prepared','reactive','casual'].map(p=>{const r=probe(p,Number(process.argv[2])||4800);console.log(JSON.stringify(r));return r;});
 writeFileSync('SUSTAINED_CRAFTING_BALANCE.json',JSON.stringify({assumptions:'Single planet from a fresh save; actual production, shipping, cash, material and research spending. No boosts, retired research, prestige, expansion or gifted ingredients. Single-product plans before Level 2000. Active checks each minute; casual checks every ten minutes. Seven-day observation limit.',results},null,2));
}
