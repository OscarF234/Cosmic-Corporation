import {RETAIL,RETAILERS,RETAILER_BY_ID} from './retailConfig.js';
import {retailUnlocked,retailSlotMatches,retailEffortFactor,retailBasketValue} from './retailRules.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {inventoryAmount as held,canConsumeMaterials,consumeMaterials} from './craftingInventory.js';
import {ECONOMY} from './economyConfig.js';
import {CRAFTING as C} from './craftingConfig.js';
const MAX=ECONOMY.numeric.maximumStoredAmount;
const total=()=>({revenue:0,basis:0,premium:0,baskets:0,spent:0});
export const createRetailState=()=>({version:1,priority:'crafting',bufferBaskets:RETAIL.bufferBaskets,reserves:{},made:[],businesses:{},cursor:0});
export class RetailNetwork{
 constructor(sim){this.sim=sim;this.routingCache=null;}
 get state(){return this.sim.retail;}
 get unlocked(){return retailUnlocked(this.sim);}
 invalidate(){this.routingCache=null;}
 recordCraft(id){if(!this.state.made.includes(id))this.state.made.push(id);}
 eligible(slot){return Object.values(MATERIALS).filter(r=>retailSlotMatches(slot,r.id)&&this.sim.workshop.accessible(r.id));}
 produced(id){return this.state.made.includes(id)||held(this.sim.crafting.inventory,id)>0;}
 requirements(id){const d=RETAILER_BY_ID[id];if(!d)return ['Unknown retailer'];
  if(!this.unlocked)return [`Own five planets and unlock crafting at Verdara Level ${C.unlockLevel}`];
  return d.slots.flatMap(slot=>{const choices=this.eligible(slot);return !choices.length?[`Discover ${slot.label}`]:slot.kind==='crafted'&&!choices.some(r=>this.produced(r.id))?[`Craft ${choices[0].name}`]:[];});
 }
 estimate(id){const raw=RAW_MATERIALS[id];if(raw)return this.sim.deliveryUnitValue(raw.planetId,this.sim.workshop.product(id));
  const r=RECIPES[id];return r.ingredients.reduce((n,i)=>n+this.estimate(i.id)*i.quantity,0)/r.output;
 }
 defaults(d){const used=new Set();return d.slots.map(slot=>{
  const choices=this.eligible(slot).filter(r=>!used.has(r.id)).sort((a,b)=>(slot.kind==='crafted'?Number(this.produced(b.id))-Number(this.produced(a.id)):0)||(b.unlockLevel??b.level)-(a.unlockLevel??a.level));
  const id=choices[0]?.id??null;if(id)used.add(id);return id;
 });}
 offer(id){const d=RETAILER_BY_ID[id];if(!d)return {canBuy:false,requirements:['Unknown retailer']};
  const b=this.state.businesses[id],assignments=b?.assignments??this.defaults(d),requirements=this.requirements(id),max=b?.tier===RETAIL.capacity.length-1;
  const basis=b?.investmentBasis??assignments.reduce((n,id,index)=>n+(id?this.estimate(id)*retailEffortFactor(id)*d.slots[index].quantity:0),0);
  const nextTier=b?b.tier+1:0,delta=max?0:RETAIL.capacity[nextTier]-(b?RETAIL.capacity[b.tier]:0);
  const cost=max?0:Math.max(1,Math.ceil(basis*(d.multiplier-1)*60/d.cycleSeconds*delta*RETAIL.paybackMinutes[nextTier]));
  return {definition:d,assignments,requirements,owned:!!b,max,cost,level:b?b.tier+1:0,nextLevel:b?b.tier+2:1,
   capacity:60/d.cycleSeconds*(b?RETAIL.capacity[b.tier]:0),nextCapacity:max?60/d.cycleSeconds*RETAIL.capacity[b.tier]:60/d.cycleSeconds*RETAIL.capacity[nextTier],
   canBuy:!max&&!requirements.length&&Number.isFinite(cost)&&cost<=MAX&&(b?.stats.spent??0)+cost<=MAX&&this.sim.money>=cost,basis};
 }
 buy(id){const q=this.offer(id);if(!q.canBuy)return false;const b=this.state.businesses[id];
  if(b){b.tier++;b.stats.spent+=q.cost;}else this.state.businesses[id]={tier:0,active:false,assignments:[...q.assignments],credit:0,investmentBasis:q.basis,stats:{...total(),spent:q.cost}};
  this.sim.money-=q.cost;this.invalidate();return true;
 }
 configure(id,assignments){const d=RETAILER_BY_ID[id],b=this.state.businesses[id];
  if(!b||!Array.isArray(assignments)||assignments.length!==d.slots.length||new Set(assignments.filter(Boolean)).size!==assignments.filter(Boolean).length
   ||!assignments.every((item,index)=>item===null||retailSlotMatches(d.slots[index],item)&&this.sim.workshop.accessible(item)))return false;
  b.assignments=[...assignments];b.credit=0;this.invalidate();return true;
 }
 setActive(id,active){const b=this.state.businesses[id];if(!b||typeof active!=='boolean'||active&&!this.unlocked)return false;b.active=active;b.credit=0;this.invalidate();return true;}
 setPriority(value){if(!['crafting','retail','wholesale'].includes(value))return false;this.state.priority=value;this.invalidate();return true;}
 setBuffer(value){if(!Number.isSafeInteger(value)||value<1||value>RETAIL.maxBufferBaskets)return false;this.state.bufferBaskets=value;this.invalidate();return true;}
 setReserve(id,crafting,upgrades){if(!this.unlocked||!this.sim.workshop.accessible(id)||![crafting,upgrades].every(n=>Number.isFinite(n)&&n>=0&&n<=C.maximumInventory/2))return false;
  if(crafting+upgrades===0)delete this.state.reserves[id];else this.state.reserves[id]={crafting,upgrades};this.invalidate();return true;
 }
 protectedFloor(id){const r=this.state.reserves[id];return (r?.crafting??0)+(r?.upgrades??0);}
 available(id,use){const r=this.state.reserves[id],protectedAmount=use==='crafting'?(r?.upgrades??0):use==='upgrade'?(r?.crafting??0):this.protectedFloor(id);
  const policy=this.sim.workshop.policy(id),floor=use==='retail'&&policy.mode==='excess'?Math.max(protectedAmount,policy.target):protectedAmount;
  return Math.max(0,held(this.sim.crafting.inventory,id)-floor);
 }
 canUse(needs,use){const totals={};for(const i of needs)totals[i.id]=(totals[i.id]??0)+i.quantity;return Object.entries(totals).every(([id,n])=>n<=this.available(id,use));}
 targets(){if(this.routingCache)return this.routingCache;
  const targets=Object.fromEntries(Object.entries(this.state.reserves).map(([id])=>[id,this.protectedFloor(id)]));
  const baskets={};
  if(this.unlocked&&this.state.priority!=='wholesale')for(const [id,b]of Object.entries(this.state.businesses))if(b.active){const d=RETAILER_BY_ID[id];b.assignments.forEach((item,index)=>{if(item)baskets[item]=(baskets[item]??0)+d.slots[index].quantity*this.state.bufferBaskets;});}
  for(const [id,amount]of Object.entries(baskets)){const policy=this.sim.workshop.policy(id);targets[id]=Math.max(targets[id]??0,policy.mode==='excess'?policy.target:0)+amount;}
  return this.routingCache=targets;
 }
 holdTarget(id){return this.targets()[id]??0;}
 needs(id){const d=RETAILER_BY_ID[id],b=this.state.businesses[id];return !b?[]:b.assignments.map((item,index)=>({id:item,quantity:d.slots[index].quantity}));}
 bottleneck(id){const d=RETAILER_BY_ID[id],b=this.state.businesses[id];if(!b)return this.requirements(id)[0]??'Not opened';if(!b.active)return 'Paused';
  const needs=this.needs(id),empty=needs.find(i=>!i.id);if(empty)return 'Assign every basket item';
  const missing=needs.filter(i=>this.available(i.id,'retail')<i.quantity).sort((a,b)=>this.available(a.id,'retail')/a.quantity-this.available(b.id,'retail')/b.quantity)[0];
  if(missing)return `${RECIPES[missing.id]?'Manufacturing':'Supply'}: ${MATERIALS[missing.id].name}${this.protectedFloor(missing.id)>held(this.sim.crafting.inventory,missing.id)-missing.quantity?' (protected stock)':''}`;
  if(!canConsumeMaterials(this.sim.crafting.inventory,needs))return 'Inventory precision limit';
  const value=retailBasketValue(this.sim.crafting.inventory,needs,d.multiplier);if(!Number.isFinite(value.revenue)||value.revenue>MAX-this.sim.money)return 'Currency limit';
  return 'Sales capacity';
 }
 report(id){const b=this.state.businesses[id],rows=this.sim.recent.map(r=>r.retail?.[id]),seconds=Math.max(1,this.sim.recent.length);
  const sum=key=>rows.reduce((n,r)=>n+(r?.[key]??0),0);return {revenueRate:sum('revenue')/seconds,premiumRate:sum('premium')/seconds,basketsPerMinute:sum('baskets')/seconds*60,
   stats:b?.stats??total(),bottleneck:this.bottleneck(id)};
 }
 tick(activity){if(!this.unlocked)return;const active=RETAILERS.filter(d=>this.state.businesses[d.id]?.active);if(!active.length)return;
  // Rotate the first customer between shops sharing scarce products.
  const offset=this.state.cursor%active.length;this.state.cursor=(this.state.cursor+1)%RETAILERS.length;
  for(let index=0;index<active.length;index++){
   const d=active[(index+offset)%active.length],b=this.state.businesses[d.id];b.credit+=RETAIL.capacity[b.tier];if(b.credit<d.cycleSeconds)continue;
   const basket=this.needs(d.id);if(basket.some(i=>!i.id)){b.credit=Math.min(b.credit,d.cycleSeconds);continue;}
   const count=Math.min(Math.floor(b.credit/d.cycleSeconds),...basket.map(i=>Math.floor(this.available(i.id,'retail')/i.quantity)));
   if(count<1){b.credit=Math.min(b.credit,d.cycleSeconds);continue;}
   const needs=basket.map(i=>({...i,quantity:i.quantity*count}));if(!this.canUse(needs,'retail')||!canConsumeMaterials(this.sim.crafting.inventory,needs)){b.credit=Math.min(b.credit,d.cycleSeconds);continue;}
   const {basis,appraised,revenue,premium}=retailBasketValue(this.sim.crafting.inventory,needs,d.multiplier);
   if(![basis,appraised,revenue,premium,this.sim.money+revenue,this.sim.stats.earned+revenue,b.stats.revenue+revenue].every(n=>Number.isFinite(n)&&n<=MAX)){b.credit=d.cycleSeconds;continue;}
   if(consumeMaterials(this.sim.crafting.inventory,needs)===null){b.credit=d.cycleSeconds;continue;}
   b.credit=Math.min(d.cycleSeconds,b.credit-d.cycleSeconds*count);b.stats.baskets+=count;b.stats.basis+=basis;b.stats.revenue+=revenue;b.stats.premium+=premium;
   this.sim.money+=revenue;this.sim.stats.earned+=revenue;this.sim.stats.runEarned+=revenue;activity.earned+=revenue;
   activity.retail??={};const receipt=activity.retail[d.id]??={revenue:0,basis:0,premium:0,baskets:0};receipt.revenue+=revenue;receipt.basis+=basis;receipt.premium+=premium;receipt.baskets+=count;
  }
 }
}
