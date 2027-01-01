// Real simulation receipts, no free money, boosts or frame-based earnings.
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,departmentById} from '../src/cosmic/data.js';
import {captureCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {writeFileSync} from 'node:fs';

export function measurePacing({seconds=3600,decisionSeconds=1,packing=false}={}){
    const sim=new CosmicSimulation({materialUpgrades:false}),world=planets[0],events=[];
    let last=0;
    for(let second=0;second<=seconds;second++){
        if(second%decisionSeconds===0){
            if(packing&&sim.packagingOffer(world.id).canBuy)sim.buyPackaging(world.id);
            while(sim.planets[world.id].departments[world.department].value<departmentById[world.department].catalog.at(-1).unlockLevel
                &&sim.buyUpgrade(world.id,world.department,'value')){}
        }
        const meaningful=sim.drainEvents().filter(e=>e.kind==='product'||e.kind==='breakthrough');
        if(meaningful.length){
            events.push({second,gap:second-last,level:sim.planets[world.id].departments[world.department].value,
                kinds:meaningful.map(e=>e.kind),product:meaningful.find(e=>e.kind==='product')?.product.name});last=second;
        }
        if(second<seconds)sim.advance(1);
    }
    validateCosmicSave(captureCosmicSave(sim));
    return {seconds,decisionSeconds,packing,level:sim.planets[world.id].departments[world.department].value,
        earned:sim.stats.earned,events};
}
if(process.argv[1]?.endsWith('minute-pacing-check.mjs')){
    const report=measurePacing({seconds:Number(process.argv[2]??3600),packing:process.argv.includes('--packing')});
    if(process.argv.includes('--save'))writeFileSync('docs/minute-pacing-report.json',JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify(report,null,2));
}
