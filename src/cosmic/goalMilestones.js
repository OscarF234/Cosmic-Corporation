import {departmentById} from './data.js';
import {milestoneThresholds} from './economyConfig.js';
import {CRAFTING} from './craftingConfig.js';
import {CRAFTING_RESEARCH_BY_ID} from './craftingResearch.js';
import {planetPreparations} from './campaign.js';

export const INTRO_RESEARCH=['recipe-pressed-apple-juice','craft-speed-1','recipe-puree','craft-station-2'];
const factor=n=>`${Number(n.toFixed(2))}×`;

export function questResearchDescription(sim,tech){
    return tech.recipe&&!sim.workshop.accessible(tech.recipe)?'Unlock a new crafting recipe.':tech.description;
}

// A level objective must end at an actual discovery, revenue multiplier,
// feature unlock, research prerequisite or expansion gate. No arbitrary chunks.
export function nextLevelMilestone(sim,planet,limit=Infinity,purpose='') {
    const level=sim.planets[planet.id].departments[planet.department].value;
    const catalog=departmentById[planet.department].catalog;
    const points=catalog.map(product=>({level:product.unlockLevel,kind:'product',name:product.name,productId:product.id}));
    points.push(...milestoneThresholds(planet.milestoneOffset).map(m=>({...m,kind:'revenue',name:`${factor(m.revenue)} revenue milestone`})));
    if(planet.order===0){
        points.push({level:CRAFTING.unlockLevel,kind:'workshop',name:'Inventory, Craft & Research'});
        for(const id of INTRO_RESEARCH){const tech=CRAFTING_RESEARCH_BY_ID[id];if(tech.recipe)continue;
            points.push({level:tech.level,kind:'research-level',name:tech.name,benefit:questResearchDescription(sim,tech)});}
    }
    if(Number.isFinite(limit))points.push({level:limit,kind:'preparation',name:purpose});
    const target=Math.min(...points.filter(m=>m.level>level&&m.level<=limit).map(m=>m.level));
    if(!Number.isFinite(target))return null;
    const events=points.filter(m=>m.level===target);
    // A newly available feature takes precedence; a coinciding discovery is
    // still listed in the benefit. Research availability is not a free purchase.
    const milestone=events.find(m=>m.kind==='workshop')??events.find(m=>m.kind==='research-level')??events.find(m=>m.kind==='product')??events[0];
    const from=Math.max(1,...points.filter(m=>m.level<target).map(m=>m.level));
    const before=sim.product(planet.id,planet.department,from),after=sim.product(planet.id,planet.department,target);
    const discovery=events.find(m=>m.kind==='product'),revenue=events.find(m=>m.kind==='revenue');
    const discoveryName=discovery&&(sim.discoveries.includes(`${planet.department}:${discovery.productId}`)?discovery.name:'a new product');
    const gain=discovery?after.profitMultiplier:after.price/before.price;
    const benefits=[];
    if(milestone.kind==='workshop')benefits.push('Inventory, crafting and research become available');
    if(milestone.kind==='research-level')benefits.push(`${milestone.name} becomes researchable: ${milestone.benefit}`);
    if(discovery)benefits.push(`Unlock ${discoveryName} · ${factor(gain)} extra discovery profit`);
    else if(revenue)benefits.push(`${factor(revenue.revenue)} department revenue multiplier`);
    if(milestone.kind==='preparation')benefits.push(purpose);
    const text=milestone.kind==='product'?`Discover ${discoveryName} · ${planet.name}`
        :milestone.kind==='workshop'?`Open ${milestone.name}`
        :milestone.kind==='research-level'?`Prepare ${milestone.name} · ${planet.name}`
        :milestone.kind==='revenue'?`${planet.name}: ${milestone.name}`:`${planet.name}: ${purpose}`;
    return {...milestone,name:milestone.kind==='product'?discoveryName:milestone.name,targetLevel:target,fromLevel:from,text,benefit:benefits.join(' · '),
        completion:milestone.kind==='research-level'?`${milestone.name} can now be researched.`
            :milestone.kind==='workshop'?'Inventory, Craft and Research are now available.'
            :discovery?`${discovery.name} discovered on ${planet.name}! ${factor(gain)} extra discovery profit.`
            :revenue?`${planet.name}: ${factor(revenue.revenue)} revenue milestone reached!`:purpose};
}

// New-world discoveries earn short returns to established industries. The
// baseline is the real prerequisite of already-owned worlds, not an invented
// level grind. One return per two frontier discoveries keeps threads braided.
export function comebackMilestones(sim,owned) {
    if(owned.length<2)return [];
    const frontier=owned.at(-1),older=owned.slice(0,-1);
    const tier=departmentById[frontier.department].catalog.findLastIndex(p=>p.unlockLevel<=sim.planets[frontier.id].departments[frontier.department].value);
    const turns=Math.ceil(tier/2);if(!turns)return [];
    const upcoming=Object.values(planetPreparations).find(needs=>needs.some(n=>n.planet===frontier.id));
    const ids=new Set([older.at(-1).id,...(upcoming??[]).filter(n=>n.return).map(n=>n.planet),owned[0].id]);
    return older.filter(p=>ids.has(p.id)).map(p=>{
        const catalog=departmentById[p.department].catalog;
        const gates=owned.flatMap(world=>planetPreparations[world.id]??[]).filter(r=>r.planet===p.id);
        const baseline=Math.max(1,...gates.map(r=>r.level));
        const baselineTier=catalog.findLastIndex(product=>product.unlockLevel<=baseline);
        const target=catalog[Math.min(catalog.length-1,baselineTier+turns)];
        return {planet:p,limit:target.unlockLevel,purpose:`Strengthen ${p.title} while ${frontier.name} grows`};
    }).filter(r=>sim.planets[r.planet.id].departments[r.planet.department].value<r.limit)
        .sort((a,b)=>b.planet.order-a.planet.order);
}

export function goalCompletionText(goal){return goal.completion??`Task complete: ${goal.text}`;}
