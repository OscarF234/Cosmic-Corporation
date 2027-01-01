import {CRAFTING_RESEARCH,RECIPE_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID,MATERIALS} from '../src/cosmic/craftingRecipes.js';
import {writeFileSync} from 'node:fs';

export function auditResearch(technologies=CRAFTING_RESEARCH){
    const byId=new Map(technologies.map(t=>[t.id,t])),issues=[],visiting=new Set(),cache=new Map();
    function ancestors(id){
        if(cache.has(id))return cache.get(id);
        if(visiting.has(id)){issues.push({kind:'cycle',id});return new Set();}
        visiting.add(id);const all=new Set();
        for(const parent of byId.get(id)?.requires??[]){
            if(!byId.has(parent)){issues.push({kind:'unknown-parent',id,parent});continue;}
            all.add(parent);for(const p of ancestors(parent))all.add(p);
        }
        visiting.delete(id);cache.set(id,all);return all;
    }
    const nodes=technologies.map(tech=>{
        const all=ancestors(tech.id),recipe=CRAFTING_RECIPE_BY_ID[tech.recipe];
        if(!Number.isFinite(tech.cost)||tech.cost<=0)issues.push({kind:'invalid-price',id:tech.id});
        for(const parent of tech.requires)if(byId.get(parent)?.cost>tech.cost)issues.push({kind:'price-inversion',id:tech.id,parent,ratio:byId.get(parent).cost/tech.cost});
        for(const item of [...(recipe?.ingredients??[]),...tech.materials]){
            if(!MATERIALS[item.id])issues.push({kind:'unknown-material',id:tech.id,material:item.id});
            const parent=RECIPE_RESEARCH[item.id];
            if(parent&&!all.has(parent))issues.push({kind:'missing-ingredient-research',id:tech.id,parent});
        }
        return {id:tech.id,name:recipe?.name??tech.name,cost:tech.cost,investmentLevel:tech.investmentLevel??tech.level,
            planet:recipe?.planetId??'venus',requires:[...tech.requires],ancestors:[...all],
            prerequisiteCost:[...all].reduce((sum,id)=>sum+byId.get(id).cost,0)};
    });
    return {nodesChecked:nodes.length,recipesChecked:nodes.filter(n=>byId.get(n.id).recipe).length,issues,nodes};
}

if(process.argv[1]?.endsWith('research-progression-audit.mjs')){
    const result=auditResearch(),save=process.argv.indexOf('--save');
    if(save>=0)writeFileSync(process.argv[save+1],JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify({nodesChecked:result.nodesChecked,recipesChecked:result.recipesChecked,issues:result.issues},null,2));
}
