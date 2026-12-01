import {planets,planetById,departmentById} from './data.js';
import {UNIVERSE1 as U} from './universe1Config.js';
import {ECONOMY} from './economyConfig.js';

export const createUniverse1State=()=>({version:1,charters:[],completed:[]});
export function hiddenPlanetProgress(simulation,id){
    const world=planetById[id],planet=simulation.planets[id];
    if(!world?.hidden||!planet)return null;
    const catalog=departmentById[world.department].catalog,level=planet.departments[world.department].value;
    const discovered=catalog.filter(p=>simulation.runDiscoveries.includes(`${world.department}:${p.id}`)).length;
    const allProducts=discovered===U.completion.products,maximumLevel=level>=ECONOMY.maxProductLevel;
    return {id,name:world.name,unlocked:planet.owned,chartered:simulation.universe1.charters.includes(id),level,
        maxLevel:ECONOMY.maxProductLevel,discovered,totalProducts:U.completion.products,allProducts,maximumLevel,
        complete:planet.owned&&allProducts&&(!U.completion.requireMaximumLevel||maximumLevel),
        lifetimeComplete:simulation.universe1.completed.includes(id)};
}
export function universe1Progress(simulation){
    const worlds=U.hidden.map(p=>hiddenPlanetProgress(simulation,p.id));
    return {worlds,completed:simulation.universe1.completed.length,total:U.hidden.length,
        complete:simulation.universe1.completed.length===U.hidden.length};
}
export function hiddenPlanetOffer(simulation,id){
    const index=U.hidden.findIndex(p=>p.id===id);if(index<0)return null;
    const config=U.hidden[index],owned=simulation.planets[id].owned,needs=[];
    const previous=U.hidden[index-1],chartered=simulation.universe1.charters.includes(id);
    const tokens=chartered?0:config.tokens,balance=simulation.manufacturing.tokens;
    if(!simulation.manufacturing.unlocked)needs.push({kind:'manufacturing',label:'Unlock Manufacturing at Verdara level 500'});
    if(previous&&!simulation.planets[previous.id].owned)needs.push({kind:'planet',planet:previous.id,label:`Establish ${previous.name} first`});
    const normals=U.normalWorlds.filter(p=>simulation.planets[p].owned).length;
    if(normals<config.normalWorlds)needs.push({kind:'worlds',current:normals,target:config.normalWorlds,label:`Establish ${normals} / ${config.normalWorlds} normal worlds`});
    if(!chartered){
        if(config.recipe&&!simulation.manufacturing.completedRecipes.includes(config.recipe))needs.push({kind:'recipe',recipe:config.recipe,label:`Manufacture ${config.recipeName}`});
        if(simulation.manufacturing.fulfilled<config.orders)needs.push({kind:'orders',current:simulation.manufacturing.fulfilled,target:config.orders,label:`Fulfill ${simulation.manufacturing.fulfilled} / ${config.orders} Earth orders`});
        if(simulation.manufacturing.crafted<config.crafted)needs.push({kind:'crafted',current:simulation.manufacturing.crafted,target:config.crafted,label:`Manufacture ${simulation.manufacturing.crafted} / ${config.crafted} goods`});
    }
    if(previous&&simulation.planets[previous.id].owned){
        const level=simulation.planets[previous.id].departments[previous.department].value;
        if(level<config.previousLevel)needs.push({kind:'value',planet:previous.id,department:previous.department,level:config.previousLevel,label:`${previous.name}: Product Level ${level} / ${config.previousLevel}`});
    }
    const requirement=needs[0]?.label??'';
    return {cost:0,tokenCost:tokens,tokenBalance:balance,needs,requirement,available:!requirement,chartered,
        canBuy:!owned&&!requirement&&balance>=tokens};
}
export function evaluateUniverse1(simulation,announce=true){
    for(const world of U.hidden){
        const progress=hiddenPlanetProgress(simulation,world.id);
        if(!progress.complete||progress.lifetimeComplete)continue;
        simulation.universe1.completed.push(world.id);
        if(announce)simulation.emit({kind:'hiddenComplete',planetId:world.id,rank:world.revealRank});
        if(simulation.universe1.completed.length===U.hidden.length&&announce)
            simulation.emit({kind:'universeComplete',planetId:world.id,universe:1});
    }
}
