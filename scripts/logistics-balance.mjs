// Repeatable, deterministic tuning report. No saves or player data are read.
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {SHIP_TYPES,LOGISTICS} from '../src/cosmic/interplanetaryConfig.js';
import {LOGISTICS_RESEARCH} from '../src/cosmic/logisticsRecipes.js';
import {planets} from '../src/cosmic/data.js';

const sim=new CosmicSimulation();
const prices=Object.keys(SHIP_TYPES).map(type=>({type,buy:sim.network.purchaseOffer(type).cost,
    manufacture:SHIP_TYPES[type].materials.length?sim.network.purchaseOffer(type,true).cost:null}));
const roles=['mars','europa',planets.find(p=>p.department==='furniture').id].map(world=>{
    return {world,...Object.fromEntries(Object.keys(SHIP_TYPES).map(type=>{
        const t=sim.network.transport({type,level:1,equipment:[],source:world,destination:'earth'});
        return [type,{capacity:t.capacity,roundTrip:t.interval,unitsPerMinute:t.capacity/t.interval*60}];
    }))};
});
const discoveries=[];let last=sim.product('venus','fruit').id;
for(let seconds=1;seconds<=600;seconds++){
    sim.advance(1,{emitEvents:false});
    while(sim.buyUpgrade('venus','fruit','value')){}
    const p=sim.product('venus','fruit');
    if(p.id!==last){last=p.id;discoveries.push({product:p.name,seconds,level:sim.planets.venus.departments.fruit.value});}
}
console.log(JSON.stringify({prices,roles,openingTenMinutes:{discoveries,level:sim.planets.venus.departments.fruit.value,
    earned:sim.stats.earned,ships:sim.logistics.ships.length},research:LOGISTICS_RESEARCH.map(t=>({name:t.name,cost:t.cost})),
    demand:{cycleHours:LOGISTICS.demandCycle/3600,quantityCap:LOGISTICS.requestQuantityCap,
        bonusMinutes:LOGISTICS.bonusSeconds.map(s=>s/60),strength:LOGISTICS.bonusStrength}},null,2));
