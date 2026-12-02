import {RETAIL,RETAILERS,RETAILER_BY_ID} from './retailConfig.js';
import {retailMaterialKnown,retailSlotMatches,retailUnlocked} from './retailRules.js';
import {CRAFTING_RECIPE_BY_ID} from './craftingRecipes.js';
import {CRAFTING as C} from './craftingConfig.js';
import {ECONOMY} from './economyConfig.js';
const record=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const finite=(n,max=ECONOMY.numeric.maximumStoredAmount)=>Number.isFinite(n)&&n>=0&&n<=max;
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const near=(a,b)=>Math.abs(a-b)<=Math.max(1e-8,Math.abs(b)*1e-10);
export function validateRetail(state,game){
 if(state===undefined)return true;
 if(!record(state)||state.version!==1||!['crafting','retail','wholesale'].includes(state.priority)||!integer(state.bufferBaskets,1,RETAIL.maxBufferBaskets)||!integer(state.cursor,0,RETAILERS.length-1))return false;
 if(!record(state.reserves)||!Object.entries(state.reserves).every(([id,r])=>retailMaterialKnown(game,id)&&record(r)&&finite(r.crafting,C.maximumInventory/2)&&finite(r.upgrades,C.maximumInventory/2)))return false;
 if(!Array.isArray(state.made)||state.made.length>Object.keys(CRAFTING_RECIPE_BY_ID).length||new Set(state.made).size!==state.made.length||!state.made.every(id=>Object.hasOwn(CRAFTING_RECIPE_BY_ID,id)&&retailMaterialKnown(game,id)))return false;
 if(!record(state.businesses)||Object.keys(state.businesses).length>RETAILERS.length)return false;
 if(Object.keys(state.businesses).length&&!retailUnlocked(game))return false;
 for(const [id,b]of Object.entries(state.businesses)){
  const d=RETAILER_BY_ID[id];
  if(!d||!record(b)||!integer(b.tier,0,RETAIL.capacity.length-1)||typeof b.active!=='boolean'||!integer(b.credit,0,d.cycleSeconds)||!finite(b.investmentBasis)||!record(b.stats))return false;
  if(!Array.isArray(b.assignments)||b.assignments.length!==d.slots.length||new Set(b.assignments.filter(Boolean)).size!==b.assignments.filter(Boolean).length
   ||!b.assignments.every((item,index)=>item===null||retailSlotMatches(d.slots[index],item)&&retailMaterialKnown(game,item)))return false;
  if(!['revenue','basis','premium','spent'].every(k=>finite(b.stats[k]))||!integer(b.stats.baskets,0,1e12)||!near(b.stats.revenue,b.stats.basis+b.stats.premium))return false;
 }
 for(const r of game.recent??[])if(r.retail!==undefined){
  if(!record(r.retail)||!Object.entries(r.retail).every(([id,v])=>state.businesses[id]&&record(v)&&['revenue','basis','premium'].every(k=>finite(v[k]))&&integer(v.baskets,1,RETAIL.capacity.at(-1))&&near(v.revenue,v.basis+v.premium)))return false;
  const revenue=Object.values(r.retail).reduce((n,v)=>n+v.revenue,0);if(revenue>r.earned+Math.max(1e-8,r.earned*1e-10))return false;
 }
 return true;
}
