import {CRAFTING as C} from './craftingConfig.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
const record=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const number=(n,max=C.maximumValue)=>Number.isFinite(n)&&n>=0&&n<=max;
const integer=(n,min=0,max=1e12)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateCrafting(s,game){
    if(s===undefined)return true;
    if(!record(s))return false;
    if(s.autosellDefault!==undefined&&s.autosellDefault!==null&&typeof s.autosellDefault!=='boolean')return false;
    if(!record(s)||s.version!==1||typeof s.unlocked!=='boolean'||!integer(s.nextJob,1)||!number(s.crafted)||s.unlocked&&game.planets[C.planet].departments[C.department].value<C.unlockLevel)return false;
    const known=id=>Object.hasOwn(RAW_MATERIALS,id)&&game.planets[RAW_MATERIALS[id].planetId]?.owned&&(game.planets[RAW_MATERIALS[id].planetId].departments[RAW_MATERIALS[id].department].value>=RAW_MATERIALS[id].unlockLevel||game.discoveries.includes(`${RAW_MATERIALS[id].department}:${RAW_MATERIALS[id].productId}`));
    const accessible=(id,seen=new Set())=>{if(!Object.hasOwn(MATERIALS,id)||seen.has(id))return false;if(RAW_MATERIALS[id])return known(id);const r=RECIPES[id];return game.planets[C.planet].departments[C.department].value>=r.level&&r.ingredients.every(i=>accessible(i.id,new Set(seen).add(id)));};
    for(const key of ['allocations','profiles']){
        if(!record(s[key])||Object.keys(s[key]).length>Object.keys(game.planets).length)return false;
        for(const [world,shares] of Object.entries(s[key]))if(!game.planets[world]||!record(shares)||Object.keys(shares).length>50||!Object.entries(shares).every(([id,n])=>Object.hasOwn(RAW_MATERIALS,id)&&RAW_MATERIALS[id].planetId===world&&number(n,100)&&(key==='profiles'||known(id)))||Object.values(shares).reduce((a,b)=>a+b,0)>100)return false;
    }
    if(!record(s.policies)||!Object.entries(s.policies).every(([id,p])=>accessible(id)&&record(p)&&['sell','store','excess'].includes(p.mode)&&number(p.target,C.maximumInventory)))return false;
    if(!record(s.inventory)||Object.keys(s.inventory).length>Object.keys(MATERIALS).length||!Object.entries(s.inventory).every(([id,lot])=>accessible(id)&&record(lot)&&number(lot.quantity,C.maximumInventory)&&lot.quantity>0&&number(lot.value)))return false;
    if(!record(s.targets)||!Object.entries(s.targets).every(([id,n])=>Object.hasOwn(RECIPES,id)&&accessible(id)&&integer(n,1,C.maximumInventory)))return false;
    if(!Array.isArray(s.queue)||s.queue.length>C.maxQueue||new Set(s.queue.map(j=>j?.id)).size!==s.queue.length)return false;
    for(const j of s.queue)if(!j||!integer(j.id,1,s.nextJob-1)||!Object.hasOwn(RECIPES,j.recipe)||!accessible(j.recipe)||!integer(j.batches,1,C.maxBatch)||!['waiting','running'].includes(j.status)||!number(j.value)||!integer(j.startedAt,0,game.elapsed)||!integer(j.endsAt)||j.status==='waiting'&&(j.startedAt!==0||j.endsAt!==0||j.value!==0)||j.status==='running'&&j.endsAt!==j.startedAt+RECIPES[j.recipe].seconds*j.batches)return false;
    if(s.queue.filter(j=>j.status==='running').length>1)return false;
    return s.unlocked||s.autosellDefault==null&&[s.allocations,s.policies,s.inventory,s.targets].every(o=>!Object.keys(o).length)&&s.queue.length===0;
}
