import {planets,planetById,departmentById} from './data.js';
import {CRAFTING} from './craftingConfig.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID as TECH,RECIPE_RESEARCH} from './craftingResearch.js';
import {economyMoney} from './economyFormat.js';
import {INTRO_RESEARCH,nextLevelMilestone,comebackMilestones,questResearchDescription} from './goalMilestones.js';
import {planetPreparations} from './campaign.js';

export const SHORT_GOALS={budgetSeconds:480};
const home=planets[0];
const task=(kind,id,text,detail,extra={})=>({kind,id,text,detail,screen:'planet',...extra});
const cashTask=(kind,id,text,detail,cost,money,extra)=>task(kind,id,text,detail,{current:money,total:cost,ready:money>=cost,...extra});

// Read-only coaching, derived from existing progress. No daily resets, extra
// timers, hidden rewards, or save migration. The legacy rewarded milestones stay
// in quests.js; this chooses useful milestone-led actions across the corporation.
export function shortTermGoal(sim,strategic) {
    const workshop=sim.workshop,homeLevel=sim.planets[home.id].departments[home.department].value;
    const ships=sim.logistics.ships,owned=planets.filter(p=>sim.planets[p.id].owned);
    // Plan the level step against normal export potential, not the temporarily
    // selected ingredient. Otherwise selecting Apples lowers the budget, asks
    // for less stock, then resuming exports raises it again: an endless loop.
    // This is a planning estimate only; funding/progress still use real money.
    const income=Math.max(.01,owned.reduce((sum,p)=>sum+Math.min(sim.rate(p.id,p.department),sim.transport(p.id).throughput)
        *sim.deliveryUnitValue(p.id,sim.product(p.id,p.department)),0));
    const budget=sim.money+income*SHORT_GOALS.budgetSeconds;
    const level=p=>sim.planets[p.id].departments[p.department].value;
    function canSource(id,seen=new Set()) {
        if(seen.has(id))return false;
        if(RAW_MATERIALS[id])return workshop.known(id);
        const r=RECIPES[id];if(!r)return false;
        const p=planetById[r.planetId??home.id];
        if(!sim.planets[p.id].owned)return false;
        const tech=TECH[RECIPE_RESEARCH[id]];
        if(tech&&!tech.recipe&&homeLevel<tech.level)return false;
        return r.ingredients.every(i=>canSource(i.id,new Set(seen).add(id)));
    }
    function materialGoal(id,required,depth=0) {
        if(depth>12||!canSource(id))return null;
        const held=sim.retailNetwork.available(id,'crafting'),material=MATERIALS[id];
        if(held+1e-8>=required)return null;
        const tech=RECIPE_RESEARCH[id];
        if(tech&&!workshop.recipeUnlocked(id))return researchGoal(tech,depth+1);
        const amount=required;
        const policy=workshop.policy(id);
        if(policy.mode==='sell'||policy.mode==='excess'&&policy.target<amount)
            return task('retain',`retain:${id}`,`Keep ${material.name} in Inventory`,
                'Turn off Auto-sell for this item so deliveries remain available for crafting and research.',{screen:'inventory',materialId:id,planetId:material.planetId??home.id,total:1,current:0,ready:true});
        if(RAW_MATERIALS[id]) {
            const allocation=workshop.allocation(material.planetId);
            if(!(allocation[id]>0))return task('select-product',`produce:${id}`,`Produce ${material.name} on ${planetById[material.planetId].name}`,
                `Choose this product, then collect ${Math.ceil(amount)} units at Earth.`,{screen:'production',planetId:material.planetId,materialId:id,total:1,current:0,ready:true});
            return task('inventory',`stock:${id}:${amount}`,`Store ${Math.ceil(amount)} × ${material.name}`,
                'Production is set. Stock counts when cargo reaches Earth; leave Auto-sell off for this item.',{screen:'inventory',planetId:material.planetId,materialId:id,current:held,total:amount});
        }
        const recipe=RECIPES[id];
        const batchLimit=Math.max(1,Math.floor(SHORT_GOALS.budgetSeconds/workshop.seconds(id)));
        const bucket=recipe.output*batchLimit,target=Math.min(required,(Math.floor(held/bucket)+1)*bucket);
        const batches=Math.max(1,Math.ceil((target-held)/recipe.output));
        const queued=sim.crafting.queue.find(job=>job.recipe===id);
        if(queued?.status==='waiting'&&!workshop.canConsume(recipe.ingredients.map(i=>({...i,quantity:i.quantity*queued.batches})),'crafting'))
            return task('queue-help',`queue:${queued.id}`,`Unblock ${material.name} crafting`,
                'This queued job lacks ingredients. Review it in Craft Queue; cancel and use a smaller batch if it is too large.',{screen:'queue',recipeId:id,queuedJobId:queued.id,planetId:recipe.planetId??home.id,current:0,total:1,ready:true});
        if(!queued)for(const ingredient of recipe.ingredients) {
            const missing=materialGoal(ingredient.id,ingredient.quantity*batches,depth+1);
            if(missing)return missing;
        }
        return task('craft',`craft:${id}:${target}`,`Craft ${Math.ceil(target)} × ${material.name}`,
            queued?'Your job is queued or running. Outputs arrive individually; no extra batch is needed yet.':`Craft ${batches} batch${batches===1?'':'es'} (${workshop.seconds(id)}s each). This stock pays for the next upgrade or research.`,
            {screen:'craft',planetId:recipe.planetId??home.id,recipeId:id,materialId:id,current:held,total:target,ready:!queued});
    }
    function researchGoal(id,depth=0) {
        if(depth>12||workshop.researchComplete(id))return null;
        const tech=TECH[id];if(!tech)return null;
        const description=questResearchDescription(sim,tech);
        const parent=tech.requires.find(p=>!workshop.researchComplete(p));
        if(parent)return researchGoal(parent,depth+1);
        if(!tech.recipe&&homeLevel<tech.level)return levelGoal(home,tech.level,`Prepare ${tech.name} in Research`,depth+1);
        for(const item of tech.materials){const missing=materialGoal(item.id,item.quantity,depth+1);if(missing)return {...missing,detail:`Unlock ${tech.name}: ${description} ${missing.detail}`};}
        for(const producer of owned){const resume=resumeGoal(producer);if(resume)return resume;}
        const offer=workshop.researchOffer(id);
        return cashTask('research',`research:${id}`,`Research ${tech.name}`,
            `${description} · ${economyMoney(offer.cost)}. Open Research to purchase.`,offer.cost,sim.money,{screen:'research',research:id,planetId:home.id,completion:`${tech.name} researched! ${tech.description}`});
    }
    function levelCost(p,target){let cost=0;for(let l=level(p);l<target;l++)cost+=sim.upgradeCost(p.id,p.department,'value',l);return cost;}
    function resumeGoal(p){
        const latest=sim.product(p.id,p.department),primary=workshop.primaryProduct(p.id);
        return primary.product.id===latest.id?null:task('select-product',`resume:${p.id}:${latest.id}`,`Resume ${latest.name} on ${p.name}`,
            'Your ingredients for the next milestone are ready. Resume your newest product so exports keep funding progress on other planets.',
            {screen:'production',planetId:p.id,materialId:`product:${p.department}:${latest.id}`,current:0,total:1,ready:true});
    }
    function levelGoal(p,limit,purpose,depth=0) {
        const milestone=nextLevelMilestone(sim,p,limit,purpose);if(!milestone)return null;
        const current=level(p),target=milestone.targetLevel;
        const objective=task('value',`milestone:${p.id}:${target}`,milestone.text,
            `Lv ${target} · ${milestone.benefit}. Use Product Level.`,{planetId:p.id,department:p.department,targetLevel:target,fromLevel:milestone.fromLevel,upgrade:'value',completion:milestone.completion,milestone:milestone.kind});
        // Ingredient/research steps help reach this objective; they do not
        // replace the main level target in the quest bar.
        if(depth<12&&sim.materialUpgrades) {
            const needs={};for(let l=current+1;l<=target;l++)for(const i of workshop.upgradeMaterials(p.id,p.department,l))needs[i.id]=(needs[i.id]??0)+i.quantity;
            for(const [id,quantity] of Object.entries(needs)){const missing=materialGoal(id,quantity,depth+1);if(missing)return {...missing,objective,detail:`For ${milestone.text}. ${missing.detail}`};}
        }
        // Ingredient collection may have happened on another planet. Restore
        // that export too before moving the task bar to the new department.
        for(const producer of [p,...owned.filter(other=>other.id!==p.id)]){
            const resume=resumeGoal(producer);if(resume)return {...resume,objective};
        }
        return objective;
    }
    function routeGoal(p) {
        const pending=ships.find(s=>s.pendingRoute?.source===p.id&&s.pendingRoute.destination==='earth'&&s.pendingRoute.mode==='export');
        if(pending)return task('assign',`queued:${pending.id}:${p.id}`,`Ship #${pending.id} is queued for ${p.name}`,
            'No further action is needed. It will finish its current round trip, wait for any remaining cooldown, then start this export route.',
            {screen:'fleet',fleetTab:'fleet',shipId:pending.id,planetId:p.id,current:0,total:1});
        const type=p.order>=15?'curvature':'courier';
        if(type==='curvature'&&!workshop.researchComplete('network-curvature'))return researchGoal('network-curvature');
        const ship=ships.find(s=>!s.source&&!s.pendingRoute&&s.state==='loading'&&s.availableAt<=sim.elapsed&&!sim.network.compatibility(s,p.id,'earth','export',null));
        if(ship)return task('assign',`assign:${ship.id}:${p.id}`,`Assign ship #${ship.id}: ${p.name} → Earth`,
            'Fleet & Routes → review the prepared export route → Confirm assignment. Round trips repeat automatically.',{screen:'fleet',fleetTab:'fleet',shipId:ship.id,planetId:p.id,route:{id:ship.id,source:p.id,destination:'earth',mode:'export'},current:0,total:1,ready:true});
        const resting=ships.find(s=>!s.source&&!s.pendingRoute&&s.state==='loading'&&!sim.network.compatibility(s,p.id,'earth','export',null));
        if(resting)return task('assign',`queue:${resting.id}:${p.id}`,`Queue ship #${resting.id} for ${p.name}`,
            `You already own this ship. Confirm its route now; it will leave after the remaining ${Math.ceil(resting.availableAt-sim.elapsed)}s cooldown.`,
            {screen:'fleet',fleetTab:'fleet',shipId:resting.id,planetId:p.id,route:{id:resting.id,source:p.id,destination:'earth',mode:'export'},current:0,total:1,ready:true});
        const offer=sim.network.purchaseOffer(type);
        if(offer.reason==='Fleet limit reached') {
            const reusable=ships.find(s=>!s.pendingRoute&&!sim.network.compatibility(s,p.id,'earth','export',null));
            if(reusable)return task('assign',`reuse:${reusable.id}:${p.id}`,`Move ship #${reusable.id} to ${p.name} → Earth`,
                'Your fleet is full. Queue the prepared route now; this ship finishes its round trip and cooldown before switching.',
                {screen:'fleet',fleetTab:'fleet',shipId:reusable.id,planetId:p.id,route:{id:reusable.id,source:p.id,destination:'earth',mode:'export'},current:0,total:1,ready:true});
            return task('review',`refit:${p.id}`,`Prepare a compatible ship for ${p.name}`,
                'The fleet is full. Park a ship, install the required propulsion equipment in Fleet, then reassign its route.',
                {screen:'fleet',fleetTab:'fleet',planetId:p.id,current:0,total:1,ready:true});
        }
        return cashTask('buy-ship',`ship:${p.id}:${ships.length}`,`Buy a ${type==='courier'?'Courier':'Curvature freighter'} for ${p.name}`,
            `Fleet → Shipyard → Purchase (${economyMoney(offer.cost)}). Then assign its route; buying alone does not start shipping.`,offer.cost,sim.money,{screen:'fleet',fleetTab:'shipyard',planetId:p.id,shipType:type,shipCount:ships.length});
    }

    const inactive=owned.find(p=>sim.planets[p.id].departments[p.department].owned&&!sim.network.assigned(p.id).length);
    if(inactive)return routeGoal(inactive);
    const newest=owned.at(-1);
    // Introduce every newly established department immediately, before optional
    // fleet lessons, older-world returns or a backlog of research purchases.
    if(owned.length>1&&level(newest)<10)return levelGoal(newest,10,`Start ${newest.title}'s product collection`);
    // A discovery on the frontier earns an attainable return, then its next
    // discovery. Keep this ahead of optional research so it cannot be buried.
    for(const thread of comebackMilestones(sim,owned)){
        const next=nextLevelMilestone(sim,thread.planet,thread.limit,thread.purpose);
        if(next&&levelCost(thread.planet,next.targetLevel)<=budget){
            const goal=levelGoal(thread.planet,thread.limit,thread.purpose);
            if(goal)return {...goal,detail:`Return to ${thread.planet.name} · ${goal.detail}`};
        }
    }
    if(owned.length>1&&level(newest)<25)return levelGoal(newest,25,`Start ${newest.title}'s product collection`);
    if(homeLevel<25)return levelGoal(home,25,'Discover your next fruit');
    if(homeLevel>=100&&ships.length<2)return routeGoal(home);
    const idle=ships.find(s=>!s.source&&s.state==='loading'&&s.availableAt<=sim.elapsed);
    if(idle)return routeGoal(home);
    if(homeLevel>=150&&!ships.some(s=>s.level>1)) {
        const ship=ships.find(s=>s.source),offer=ship&&sim.network.upgradeOffer(ship.id);
        if(offer?.cost<=budget)return cashTask('ship-upgrade',`ship-upgrade:${ship.id}`,`Upgrade ship #${ship.id} to Lv 2`,
            `Fleet & Routes → select this ship → Upgrade (${economyMoney(offer.cost)}). This improves its hold and speed.`,offer.cost,sim.money,{screen:'fleet',fleetTab:'fleet',shipId:ship.id,planetId:ship.planetId});
    }
    const firstPacking=owned.find(p=>level(p)>=150&&(sim.planets[p.id].packaging??0)===0&&sim.packagingOffer(p.id).cost<=budget);
    if(firstPacking){const offer=sim.packagingOffer(firstPacking.id);return cashTask('packaging',`packing:${firstPacking.id}`,`Improve ${firstPacking.title} production & packing`,
        `Planet menu → Production & Packing → Upgrade (${economyMoney(offer.cost)}). This improves output and loading; it does not buy ships.`,offer.cost,sim.money,
        {planetId:firstPacking.id,upgrade:'packaging',targetLevel:1});}
    if(strategic.kind==='planet'&&sim.planetOffer(strategic.planetId).canBuy)
        return cashTask('planet',`planet:${strategic.planetId}`,`Establish ${planetById[strategic.planetId].name}`,
            'Planet menu → Establish. Then allocate an export ship to start receiving its products.',sim.planetOffer(strategic.planetId).cost,sim.money,{planetId:strategic.planetId});
    if(strategic.kind==='fleet')return routeGoal(planetById[strategic.planetId]);
    if(workshop.state.unlocked) {
        const introductions=INTRO_RESEARCH;
        const research=CRAFTING_RESEARCH.filter(t=>!workshop.researchComplete(t.id)&&(t.recipe||homeLevel>=t.level)&&t.materials.every(i=>canSource(i.id))&&(!t.recipe||sim.planets[RECIPES[t.recipe].planetId??home.id].owned&&RECIPES[t.recipe].ingredients.every(i=>canSource(i.id))));
        const priority=id=>introductions.includes(id)?introductions.indexOf(id):introductions.length;
        research.sort((a,b)=>priority(a.id)-priority(b.id)||a.cost-b.cost);
        const tech=research.find(t=>workshop.researchOffer(t.id).cost<=budget);
        if(tech)return researchGoal(tech.id);
    }
    if(strategic.kind==='planet') {
        const offer=sim.planetOffer(strategic.planetId);
        if(offer.cost<=budget)return cashTask('planet',`planet:${strategic.planetId}`,`Establish ${planetById[strategic.planetId].name}`,
            `Planet menu → Establish (${economyMoney(offer.cost)}). Your next task will connect its first export ship.`,offer.cost,sim.money,{planetId:strategic.planetId});
    }
    const nextLesson=INTRO_RESEARCH.map(id=>TECH[id]).find(t=>!t.recipe&&!workshop.researchComplete(t.id));
    if(owned.length===1&&workshop.state.unlocked&&nextLesson&&homeLevel<nextLesson.level)
        return levelGoal(home,nextLesson.level,`Unlock ${nextLesson.name} in Research at Lv ${nextLesson.level}`);
    const frontier=owned.at(-1),nextWorld=planets.find(p=>!sim.planets[p.id].owned);
    const frontierGate=(planetPreparations[nextWorld?.id]??[]).find(r=>r.planet===frontier.id&&!r.return);
    // A distant return gate must not monopolize the task bar before the new
    // department has had a turn. Comebacks above advance those gates in parallel.
    const growFrontier=frontierGate&&level(frontier)<frontierGate.level;
    const p=growFrontier?frontier:planetById[strategic.planetId]??frontier;
    const limit=growFrontier?frontierGate.level:strategic.kind==='value'?strategic.targetLevel:Infinity;
    const milestone=nextLevelMilestone(sim,p,limit);
    if(milestone&&levelCost(p,milestone.targetLevel)>budget){
        // If this discovery would be a long wait, another world's attainable
        // discovery can fund it. Prefer a real outcome over invented level steps.
        const alternatives=owned.filter(other=>other.id!==p.id).map(other=>({planet:other,next:nextLevelMilestone(sim,other)}))
            .filter(row=>row.next).map(row=>({...row,cost:levelCost(row.planet,row.next.targetLevel)}))
            .filter(row=>row.cost<=budget).sort((a,b)=>a.cost-b.cost||a.planet.order-b.planet.order);
        if(alternatives.length){const other=alternatives[0];const goal=levelGoal(other.planet,other.next.targetLevel,`Fund ${p.name}'s next milestone`);
            if(goal)return {...goal,detail:`Help fund ${p.name} · ${goal.detail}`};}
        const packing=sim.packagingOffer(p.id);
        if(!packing.max&&packing.cost<=budget)return cashTask('packaging',`packing:${p.id}:${packing.nextLevel}`,`Expand ${p.title} production & packing`,
            `Improve output, hold and travel speed to fund ${milestone.name}. Planet menu → Production & Packing.`,packing.cost,sim.money,
            {planetId:p.id,upgrade:'packaging',targetLevel:packing.nextLevel,completion:`${p.title} production and packing expanded on ${p.name}.`});
        const current=Math.min(sim.rate(p.id,p.department),sim.transport(p.id).throughput);
        const extra=sim.network.transportSummary(p.id,sim.baseTransport(p.id),1);
        const pending=ships.some(s=>s.pendingRoute?.source===p.id&&s.pendingRoute.mode==='export');
        const offer=sim.network.purchaseOffer(p.order>=15?'curvature':'courier');
        if(!pending&&offer.cost<=budget&&Math.min(sim.rate(p.id,p.department),extra.throughput)>=current*1.15)return routeGoal(p);
    }
    const growth=limit>level(p)?levelGoal(p,limit,level(p)<CRAFTING.unlockLevel&&p.id===home.id?'Open Inventory, Craft and Research at Lv 500':`Build toward ${strategic.kind==='value'?'your next expansion':'your next discovery'}`):null;
    if(growth)return growth;
    return task('review','review','Review your Fleet and Research', 'Choose a researched recipe, improve an export ship, or establish your next world.',{screen:'fleet',fleetTab:'fleet',current:0,total:1,ready:true});
}

export function shortGoalComplete(sim,goal) {
    if(goal.kind==='value')return sim.planets[goal.planetId]?.departments[goal.department]?.value>=goal.targetLevel;
    if(goal.kind==='buy-ship')return sim.logistics.ships.length>goal.shipCount;
    if(goal.kind==='assign')return sim.logistics.ships.some(s=>s.id===goal.shipId&&s.source===goal.planetId&&s.destination==='earth');
    if(goal.kind==='ship-upgrade')return sim.logistics.ships.some(s=>s.id===goal.shipId&&s.level>=2);
    if(goal.kind==='packaging')return (sim.planets[goal.planetId]?.packaging??0)>=goal.targetLevel;
    if(goal.kind==='ship-ready')return sim.logistics.ships.some(s=>s.id===goal.shipId&&s.availableAt<=sim.elapsed);
    if(goal.kind==='research')return sim.workshop.researchComplete(goal.research);
    if(goal.kind==='planet')return sim.planets[goal.planetId]?.owned;
    if(goal.kind==='inventory'||goal.kind==='craft')return sim.retailNetwork.available(goal.materialId,'crafting')>=goal.total;
    if(goal.kind==='retain')return sim.workshop.policy(goal.materialId).mode==='store';
    if(goal.kind==='queue-help')return !sim.crafting.queue.some(j=>j.id===goal.queuedJobId&&j.status==='waiting');
    if(goal.kind==='select-product')return sim.workshop.allocation(goal.planetId)[goal.materialId]>0;
    return false;
}
