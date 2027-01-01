import {CRAFTING as C} from './craftingConfig.js';
import {recipeProgressAccessible} from './craftingAccess.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,RECIPE_RESEARCH,craftingBonuses} from './craftingResearch.js';
import {PREVIOUS_RESEARCH_REQUIREMENTS} from './craftingResearch.js';
import {paidCraftRecipe} from './craftingContracts.js';
const record=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const number=(n,max=C.maximumValue)=>Number.isFinite(n)&&n>=0&&n<=max;
const integer=(n,min=0,max=1e12)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateCrafting(s,game){
    if(s===undefined)return true;
    if(!record(s))return false;
    if(s.recipeUnlockVersion!==undefined&&s.recipeUnlockVersion!==1)return false;
    if(s.autosellDefault!==undefined&&s.autosellDefault!==null&&typeof s.autosellDefault!=='boolean')return false;
    if(!record(s)||s.version!==1||typeof s.unlocked!=='boolean'||!integer(s.nextJob,1)||!number(s.crafted)||s.unlocked&&game.planets[C.planet].departments[C.department].value<C.unlockLevel)return false;
    const legacy=s.researchVersion===undefined,researched=s.researched??[],legacyRecipes=s.legacyRecipes??[];
    const unique=(list,max,known)=>Array.isArray(list)&&list.length<=max&&new Set(list).size===list.length&&list.every(known);
    if(!legacy&&(s.researchVersion!==1||!Array.isArray(s.researched)||!Array.isArray(s.legacyRecipes)))return false;
    const retained=s.retainedResearch??[];
    if(s.researchTreeVersion!==undefined&&s.researchTreeVersion!==2||!unique(retained,CRAFTING_RESEARCH.length,id=>researched.includes(id)))return false;
    const prerequisites=s.researchTreeVersion===2?id=>CRAFTING_RESEARCH_BY_ID[id].requires:id=>PREVIOUS_RESEARCH_REQUIREMENTS[id];
    if(!unique(researched,CRAFTING_RESEARCH.length,id=>Object.hasOwn(CRAFTING_RESEARCH_BY_ID,id))
        ||!researched.every(id=>retained.includes(id)||prerequisites(id).every(parent=>researched.includes(parent)||legacyRecipes.includes(CRAFTING_RESEARCH_BY_ID[parent]?.recipe)))
        ||!unique(legacyRecipes,Object.keys(RECIPES).length,id=>Object.hasOwn(RECIPES,id)))return false;
    const known=id=>Object.hasOwn(RAW_MATERIALS,id)&&game.planets[RAW_MATERIALS[id].planetId]?.owned&&(game.planets[RAW_MATERIALS[id].planetId].departments[RAW_MATERIALS[id].department].value>=RAW_MATERIALS[id].unlockLevel||game.discoveries.includes(`${RAW_MATERIALS[id].department}:${RAW_MATERIALS[id].productId}`));
    const accessible=(id,seen=new Set())=>{if(!Object.hasOwn(MATERIALS,id)||seen.has(id))return false;if(RAW_MATERIALS[id])return known(id);const r=RECIPES[id];return recipeProgressAccessible(game,s,r,RECIPE_RESEARCH[id],{legacy});};
    for(const key of ['allocations','profiles']){
        if(!record(s[key])||Object.keys(s[key]).length>Object.keys(game.planets).length)return false;
        for(const [world,shares] of Object.entries(s[key]))if(!game.planets[world]||!record(shares)||Object.keys(shares).length>50||!Object.entries(shares).every(([id,n])=>Object.hasOwn(RAW_MATERIALS,id)&&RAW_MATERIALS[id].planetId===world&&number(n,100)&&(key==='profiles'||known(id)))||Object.values(shares).reduce((a,b)=>a+b,0)>100)return false;
    }
    if(!record(s.policies)||!Object.entries(s.policies).every(([id,p])=>accessible(id)&&record(p)&&['sell','store','excess'].includes(p.mode)&&number(p.target,C.maximumInventory)))return false;
    if(!record(s.inventory)||Object.keys(s.inventory).length>Object.keys(MATERIALS).length||!Object.entries(s.inventory).every(([id,lot])=>accessible(id)&&record(lot)&&number(lot.quantity,C.maximumInventory)&&lot.quantity>0&&number(lot.value)))return false;
    if(!record(s.targets)||!Object.entries(s.targets).every(([id,n])=>Object.hasOwn(RECIPES,id)&&accessible(id)&&integer(n,1,C.maximumInventory)))return false;
    if(!Array.isArray(s.queue)||s.queue.length>C.maxQueue||new Set(s.queue.map(j=>j?.id)).size!==s.queue.length)return false;
    for(const j of s.queue){
        if(j?.automatic!==undefined&&typeof j.automatic!=='boolean')return false;
        if(!j||!integer(j.id,1,s.nextJob-1)||!Object.hasOwn(RECIPES,j.recipe)||!accessible(j.recipe)||!integer(j.batches,1,C.maxBatch)||!['waiting','running'].includes(j.status)||!number(j.value)||!integer(j.startedAt,0,game.elapsed)||!integer(j.endsAt))return false;
        if(j.status==='waiting'&&(j.startedAt!==0||j.endsAt!==0||j.value!==0||j.secondsPerBatch!==undefined||j.refunds!==undefined||j.recipeSnapshot!==undefined))return false;
        if(j.status==='running'){
            const recipe=paidCraftRecipe(j,RECIPES[j.recipe]);
            if(!record(recipe)||!integer(recipe.output,1,C.maximumInventory)
                ||!Array.isArray(recipe.ingredients)||!recipe.ingredients.length||recipe.ingredients.length>50
                ||new Set(recipe.ingredients.map(i=>i?.id)).size!==recipe.ingredients.length
                ||!recipe.ingredients.every(i=>record(i)&&accessible(i.id)&&number(i.quantity,C.maximumInventory)&&i.quantity>0))return false;
            const seconds=j.secondsPerBatch??(legacy?(j.endsAt-j.startedAt)/j.batches:NaN);
            // The saved duration is a contract for paid work, not a fresh quote
            // from today's research and balancing formulas.
            if(!integer(seconds,5,300)||j.endsAt!==j.startedAt+seconds*j.batches)return false;
            if(j.refunds!==undefined){
                if(!Array.isArray(j.refunds)||j.refunds.length!==recipe.ingredients.length)return false;
                for(let i=0;i<recipe.ingredients.length;i++){
                    const refund=j.refunds[i],ingredient=recipe.ingredients[i];
                    if(!record(refund)||refund.id!==ingredient.id||refund.quantity!==ingredient.quantity*j.batches||!number(refund.value))return false;
                }
                const total=j.refunds.reduce((n,i)=>n+i.value,0);
                if(!number(total)||Math.abs(total-j.value)>Math.max(1e-10,j.value*1e-12))return false;
            }
        }
    }
    if(s.queue.filter(j=>j.status==='running').length>craftingBonuses(researched).stations)return false;
    return s.unlocked||s.autosellDefault==null&&[s.allocations,s.policies,s.inventory,s.targets].every(o=>!Object.keys(o).length)&&s.queue.length===0;
}
