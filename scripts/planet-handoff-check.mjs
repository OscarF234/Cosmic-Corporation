// A fresh-run purchasing probe: real production, cargo and delivered cash.
// Ingredient upgrade costs alone are disabled to isolate the cash/quest handoff.
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

export function measureHandoff(seconds=4000,{stopAt=50,includeSave=false}={}){
    const sim=new CosmicSimulation({materialUpgrades:false}),goals=[],discoveries=[];
    let lastId,establishedAt;
    for(let second=0;second<=seconds;second++){
        const action=sim.nextGoal(),objective=action.objective??action;
        if(action.id!==lastId){goals.push({second,kind:action.kind,planet:objective.planetId,target:objective.targetLevel});lastId=action.id;}
        if(action.kind==='value')while(sim.planets[action.planetId].departments[action.department].value<action.targetLevel
            &&sim.buyUpgrade(action.planetId,action.department,'value')){}
        else if(action.kind==='planet'){if(sim.buyPlanet(action.planetId)&&action.planetId==='aurora')establishedAt=second;}
        else if(action.kind==='buy-ship')sim.network.purchase(action.shipType);
        else if(action.kind==='assign'&&action.route)sim.network.assign(action.shipId,action.route);
        else if(action.kind==='ship-upgrade')sim.network.upgrade(action.shipId);
        else if(action.kind==='packaging')sim.buyPackaging(action.planetId);
        else if(action.kind==='research')sim.workshop.buyResearch(action.research);
        for(const event of sim.drainEvents())if(event.kind==='product')discoveries.push({second,planet:event.planetId,level:sim.planets[event.planetId].departments[event.department].value});
        if(sim.planets.aurora.owned&&sim.planets.aurora.departments.bakery.value>=stopAt)break;
        if(second<seconds)sim.advance(1);
    }
    validateCosmicSave(captureCosmicSave(sim));
    return {elapsed:sim.elapsed,establishedAt,earned:sim.stats.earned,money:sim.money,
        levels:{verdara:sim.planets.venus.departments.fruit.value,hearthwyn:sim.planets.aurora.departments.bakery.value},goals,discoveries,
        ...(includeSave?{save:captureCosmicSave(sim)}:{})};
}
if(process.argv[1]?.endsWith('planet-handoff-check.mjs'))console.log(JSON.stringify(measureHandoff(Number(process.argv[2]??4000)),null,2));
