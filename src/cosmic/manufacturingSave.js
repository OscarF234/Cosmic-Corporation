import {MANUFACTURING as M} from './manufacturingConfig.js';
import {RAW_PRODUCTS,RESOURCES,RECIPE_BY_ID,RECIPES} from './manufacturingRecipes.js';
import {planets} from './data.js';

const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const number=(n,max=M.maximumValue)=>Number.isFinite(n)&&n>=0&&n<=max;
const integer=(n,min=0,max=1e12)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const unique=(a,max,test)=>Array.isArray(a)&&a.length<=max&&new Set(a).size===a.length&&a.every(test);
export function validateManufacturing(s,game){
    if(s===undefined)return true; // Additive migration: old saves have no factory.
    if(!record(s)||s.version!==1||typeof s.unlocked!=='boolean'||!integer(s.tokens,0,1e12)
        ||!integer(s.nextJob,1)||!integer(s.nextOrder,1)||!number(s.nextMarket,1e12)
        ||!integer(s.crafted)||!integer(s.fulfilled))return false;
    if(s.completedRecipes!==undefined&&!unique(s.completedRecipes,RECIPES.length,id=>Object.hasOwn(RECIPE_BY_ID,id)))return false;
    const accessible=(id,seen=new Set())=>{
        if(!Object.hasOwn(RESOURCES,id)||seen.has(id))return false;
        const r=RAW_PRODUCTS[id];
        if(r)return game.planets[r.planetId]?.owned&&game.discoveries.includes(`${r.department}:${r.productId}`);
        const next=new Set(seen).add(id);return RECIPE_BY_ID[id].ingredients.every(i=>accessible(i.id,next));
    };
    if(s.unlocked&&game.planets[planets[0].id].departments[planets[0].department].value<M.unlockLevel)return false;
    if(!unique(s.automation,M.automation.length,id=>M.automation.some(u=>u.id===id))
        ||s.paused!==undefined&&!unique(s.paused,3,id=>id!=='workshop'&&s.automation.includes(id))
        ||!unique(s.achievements,M.achievements.length,id=>M.achievements.some(a=>a.id===id&&s.crafted>=(a.crafted??0)&&s.fulfilled>=(a.orders??0)))
        ||!unique(s.repeats,RECIPES.length,id=>Object.hasOwn(RECIPE_BY_ID,id)&&accessible(id))
        ||s.repeats.length&&!s.automation.includes('repeat'))return false;
    if(!record(s.allocations)||Object.keys(s.allocations).length>planets.length)return false;
    for(const [world,allocation] of Object.entries(s.allocations)){
        if(!game.planets[world]?.owned||!record(allocation)||Object.keys(allocation).length>50)return false;
        if(!Object.entries(allocation).every(([id,n])=>Object.hasOwn(RAW_PRODUCTS,id)&&RAW_PRODUCTS[id].planetId===world&&accessible(id)&&number(n,100))
            ||Object.values(allocation).reduce((a,b)=>a+b,0)>100)return false;
    }
    if(!record(s.policies)||Object.keys(s.policies).length>Object.keys(RESOURCES).length
        ||!Object.entries(s.policies).every(([id,p])=>accessible(id)&&record(p)&&['sell','store','excess'].includes(p.mode)&&number(p.target,M.maxInventory)))return false;
    if(!record(s.inventory)||Object.keys(s.inventory).length>Object.keys(RESOURCES).length
        ||!Object.entries(s.inventory).every(([id,p])=>accessible(id)&&record(p)&&number(p.quantity,M.maxInventory)&&p.quantity>0&&number(p.value)))return false;
    if(!record(s.supply)||Object.keys(s.supply).length>Object.keys(RESOURCES).length
        ||!Object.entries(s.supply).every(([id,n])=>accessible(id)&&number(n,M.maxInventory))
        ||Object.keys(s.supply).length&&!s.automation.includes('planner'))return false;
    if(!Array.isArray(s.queue)||s.queue.length>M.maxQueue||new Set(s.queue.map(j=>j?.id)).size!==s.queue.length)return false;
    for(const j of s.queue){
        if(!record(j)||!integer(j.id,1,s.nextJob-1)||!Object.hasOwn(RECIPE_BY_ID,j.recipe)||!accessible(j.recipe)
            ||!integer(j.quantity,1,M.maxBatch)||!['waiting','running'].includes(j.status)||!number(j.value)
            ||!integer(j.startedAt,0,game.elapsed)||!integer(j.endsAt))return false;
        if(j.status==='waiting'&&(j.startedAt!==0||j.endsAt!==0||j.value!==0))return false;
        if(j.status==='running'&&j.endsAt!==j.startedAt+RECIPE_BY_ID[j.recipe].seconds*j.quantity)return false;
    }
    if(s.queue.filter(j=>j.status==='running').length>(s.automation.includes('workshop')?2:1))return false;
    if(!Array.isArray(s.orders)||s.orders.length>M.market.slots||new Set(s.orders.map(o=>o?.id)).size!==s.orders.length)return false;
    for(const o of s.orders)if(!record(o)||!integer(o.id,1,s.nextOrder-1)||!Object.hasOwn(RECIPE_BY_ID,o.recipe)||!accessible(o.recipe)
        ||!M.market.quantities.includes(o.quantity)||!number(o.cash)||!integer(o.tokens,0,10000)
        ||o.rewardType!==undefined&&!Object.hasOwn(M.market.rewardTypes,o.rewardType)
        ||!integer(o.createdAt,0,game.elapsed)||!integer(o.difficulty,0,M.market.quantities.length-1))return false;
    if(s.orders.some(o=>o.tokens!==M.market.tokens[o.difficulty]*M.market.rewardTypes[o.rewardType??'supply'].tokens))return false;
    return s.unlocked||[s.inventory,s.policies,s.supply].every(o=>!Object.keys(o).length)&&!s.queue.length&&!s.orders.length&&!s.repeats.length;
}
