import {readFileSync,writeFileSync} from 'node:fs';
import {industryProbe} from './industry-crafting-balance.mjs';
import {CRAFTING_RECIPES} from '../src/cosmic/craftingRecipes.js';
import {materialBandsForPlanet} from '../src/cosmic/planetMaterialCosts.js';
import {planets} from '../src/cosmic/data.js';
import {INGREDIENT_BALANCE} from '../src/cosmic/ingredientBalance.js';

// Controlled, cash-funded tests isolate material pacing. No ingredient grants:
// the existing probe uses real allocations, cargo trips, queues and purchases.
const baseline=process.argv.includes('--baseline');
if(baseline){
    for(const r of CRAFTING_RECIPES)r.ingredients=r.legacyIngredients.map(i=>({...i}));
    for(const p of planets)for(const b of materialBandsForPlanet(p.id))b.materials=b.legacyMaterials?.map(i=>({...i}))??b.materials.map(i=>({...i,quantity:i.quantity/(i.id.startsWith('product:')?INGREDIENT_BALANCE.rawUpgradeMultiplier:INGREDIENT_BALANCE.craftedUpgradeMultiplier)}));
}
const cases=[['venus',500],['venus',600],['venus',800],['venus',1250],['venus',2300],['aurora',600],['aurora',1050],['glacia',2050]];
const results=cases.map(([world,start])=>{
    const r=industryProbe(world,start,{limit:12*3600});
    const {diagnostics,...summary}=r;console.log(JSON.stringify(summary));return summary;
});
const report={assumptions:'Established corporations, cash for 100 actual levels, no ingredient grants or boosts. Existing industryProbe: real production, round-trip deliveries, per-planet production selection, repeat crafting targets and research bonuses; planning every 30 seconds. These isolate material throughput, not fresh-save campaign times.',results};
if(!baseline){
    const previous=JSON.parse(readFileSync('docs/ingredient-demand-baseline.json','utf8'));
    report.comparison=results.map((r,index)=>({planet:r.world,levels:`${r.start}–${r.goal}`,beforeSeconds:previous.results[index].seconds,afterSeconds:r.seconds,ratio:Number((r.seconds/previous.results[index].seconds).toFixed(2)),stuck:r.stuck,materials:r.materialsSpent}));
    const {diagnostics,...focused}=industryProbe('glacia',2050,{stations:4,ingredientShare:100,limit:12*3600});
    report.focusedManufacturing=focused;
    console.log(JSON.stringify({focusedManufacturing:focused}));
}
writeFileSync(baseline?'docs/ingredient-demand-baseline.json':'docs/ingredient-demand-report.json',JSON.stringify(report,null,2)+'\n');
