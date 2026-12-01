import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RECIPE_BY_ID as RECIPES,RAW_MATERIALS} from '../src/cosmic/craftingRecipes.js';
import {inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {writeFileSync} from 'node:fs';
export function craftingProbe(profile='prepared',limit=172800){
 const s=new CosmicSimulation({materialUpgrades:!profile.startsWith('money-only')}),marks={},purchases=[],packaging=[],configurations=[],waiting={money:0,materials:0,both:0,idle:0};
 const level=()=>s.planets.venus.departments.fruit.value;let planKey='',nextPlan=0,maxStall=0,lastPurchase=0,diversionSum=0,samples=0;
 const policy=profile==='crafting-heavy'?{share:45,buffer:100,prepare:true}:profile==='reactive'?{share:20,buffer:40,prepare:false}:{share:20,buffer:80,prepare:true};
 function configure(){
  const current=s.workshop.band(level()+1),next=s.workshop.upcoming(level());
  const bands=[current];if(policy.prepare&&next&&next.from-level()<=70)bands.push(next);
  const required={};for(const band of bands.filter(Boolean))for(const i of band.materials)required[i.id]=Math.max(required[i.id]??0,Math.min(policy.buffer,(band.to-Math.max(level(),band.from-1))*i.quantity));
  const targets={},raw={};
  function expand(id,quantity){if(RAW_MATERIALS[id]){raw[id]=(raw[id]??0)+quantity;return;}const r=RECIPES[id];if(!s.workshop.accessible(id))return;targets[id]=Math.max(targets[id]??0,quantity);const missing=Math.max(0,quantity-held(s.crafting.inventory,id));for(const i of r.ingredients)expand(i.id,Math.ceil(missing/r.output)*i.quantity);}
  for(const [id,n]of Object.entries(required))expand(id,n);
  for(const id of Object.keys(s.crafting.targets))if(!(id in targets))s.workshop.setTarget(id,0);
  for(const [id,n]of Object.entries(targets))s.workshop.setTarget(id,Math.ceil(n));
  const needed=Object.keys(raw).filter(id=>s.workshop.pipeline(id)<raw[id]+2);
  const shares=Object.fromEntries(needed.map(id=>[id,policy.share/needed.length]));
  for(const id of Object.keys(raw))s.workshop.setPolicy(id,'excess',Math.ceil(raw[id]+2));
  const key=JSON.stringify(shares);if(key!==planKey){s.workshop.setAllocations('venus',shares);planKey=key;configurations.push(s.elapsed);}
 }
 while(s.elapsed<limit&&level()<1000){
  const boughtBefore=purchases.length;
  const casual=profile.includes('idle')&&s.elapsed>600,playing=!casual||s.elapsed%600<30;
  if(playing){
   if(level()>=500&&!profile.startsWith('money-only')&&(s.elapsed>=nextPlan||s.workshop.band(level()+1)?.from!==s.__band)){
    configure();nextPlan=s.elapsed+(casual?600:60);s.__band=s.workshop.band(level()+1)?.from;
   }
   // Same logistics policy in all comparisons; no boosts, expansion or research.
   const po=s.packagingOffer('venus');if(po.canBuy&&level()>=[75,300,675,1050][s.planets.venus.packaging??0]){s.buyPackaging('venus');packaging.push({second:s.elapsed,level:s.planets.venus.packaging,productLevel:level()});}
   for(let n=0;n<16&&level()<1000;n++){if(!s.buyUpgrade('venus','fruit','level'))break;purchases.push(s.elapsed);maxStall=Math.max(maxStall,s.elapsed-lastPurchase);lastPurchase=s.elapsed;for(const l of [500,600,700,800,900,1000])if(level()>=l&&marks[l]===undefined)marks[l]=s.elapsed;}
  }
  const q=s.quote('venus','fruit','level');if(!playing)waiting.idle++;else if(purchases.length===boughtBefore&&!q.canBuy){const cash=q.cost>s.money;waiting[cash&&q.materialBlocked?'both':q.materialBlocked?'materials':'money']++;}
  if(level()>=500&&s.elapsed%60===0){const full=s.deliveryUnitValue('venus',s.product('venus','fruit'))*Math.min(s.rate('venus','fruit'),s.transport('venus').throughput);diversionSum+=full?1-s.projected('venus')/full:0;samples++;}
  s.advance(1,{emitEvents:false});s.drainEvents();
 }
 const intervals=configurations.slice(1).map((t,i)=>t-configurations[i]);return {profile,marks,elapsed:s.elapsed,level:level(),waiting,packaging,purchases:purchases.length,averagePurchaseSeconds:purchases.length?s.elapsed/purchases.length:null,configurationChanges:configurations.length,averageConfigurationSeconds:intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:null,maxPurchaseGapSeconds:maxStall,averageDivertedIncomePercent:samples?100*diversionSum/samples:0,stuck:level()<1000,finalMoney:s.money};
}
if(process.argv[1]?.endsWith('crafting-balance.mjs')){const results=['money-only','money-only-idle','prepared','reactive','crafting-heavy','mostly-idle'].map(p=>{const r=craftingProbe(p);console.log(JSON.stringify(r));return r;});writeFileSync('MATERIAL_CRAFTING_BALANCE.json',JSON.stringify({assumptions:'Fresh Build 5 cash curve; one planet, no research, expansion or activated boosts. Real one-second production, round-trip ships, correct cash and material purchases. Active players buy up to 16 levels each second; idle has 30-second visits every 10 minutes after first 10 minutes. Allocation decisions at most once per minute (idle: once per visit) plus band transitions.',results},null,2));}
