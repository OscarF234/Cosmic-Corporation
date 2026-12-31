// Follow the actual task suggestions with ordinary purchases and production.
// No free cash, unlocked products, timers, or inventory are injected.
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {shortGoalComplete} from '../src/cosmic/shortGoals.js';
import {CRAFTING_RECIPE_BY_ID as RECIPES} from '../src/cosmic/craftingRecipes.js';
import {captureCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
const sim=new CosmicSimulation(),completed=[];let active=null,started=0;
const duration=Number(process.env.GOAL_CHECK_SECONDS??3600);
for(let seconds=1;seconds<=duration;seconds++){
    sim.advance(1,{emitEvents:false});
    for(let action=0;action<60;action++){
        const goal=sim.nextGoal();
        if(active?.id!==goal.id){
            if(active&&shortGoalComplete(sim,active))completed.push({task:active.text,kind:active.kind,planet:active.planetId,benefit:active.completion??null,seconds:seconds-started});
            active=goal;started=seconds;
        }
        let changed=false;
        if(goal.kind==='value')changed=sim.buyUpgrade(goal.planetId,goal.department,'value');
        else if(goal.kind==='buy-ship')changed=sim.network.purchase(goal.shipType);
        else if(goal.kind==='assign'&&goal.route)changed=sim.network.assign(goal.shipId,goal.route).ok;
        else if(goal.kind==='ship-upgrade')changed=sim.network.upgrade(goal.shipId);
        else if(goal.kind==='packaging')changed=sim.buyPackaging(goal.planetId);
        else if(goal.kind==='planet')changed=sim.buyPlanet(goal.planetId);
        else if(goal.kind==='research')changed=sim.workshop.buyResearch(goal.research);
        else if(goal.kind==='retain')changed=sim.workshop.toggleAutosell(goal.materialId,false);
        else if(goal.kind==='select-product')changed=sim.workshop.selectProduct(goal.planetId,goal.materialId);
        else if(goal.kind==='craft'&&!sim.crafting.queue.some(j=>j.recipe===goal.recipeId)){
            const held=sim.crafting.inventory[goal.recipeId]?.quantity??0;
            changed=sim.workshop.enqueue(goal.recipeId,Math.ceil((goal.total-held)/RECIPES[goal.recipeId].output));
        }
        if(!changed)break;
    }
}
validateCosmicSave(captureCosmicSave(sim));
console.log(JSON.stringify({completed,overTenMinutes:completed.filter(t=>t.seconds>600),current:sim.nextGoal(),currentSeconds:sim.elapsed-started,
    level:sim.planets.venus.departments.fruit.value,worlds:Object.values(sim.planets).filter(p=>p.owned).length,
    researched:sim.crafting.researched,elapsed:sim.elapsed},null,2));
