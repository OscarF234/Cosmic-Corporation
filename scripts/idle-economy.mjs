// Decision policies use real quotes, purchases, boost rules and delivery ticks.
// A visit is a bounded hold/purchase decision, not an automatic in-game mechanic.
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,research} from '../src/cosmic/data.js';
import {milestoneThresholds} from '../src/cosmic/economyConfig.js';
import {captureCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

export const profiles=['passive','idle','casual','active','milestones','boosts','stacked'];
const percentile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:0;
export function runIdleStrategy({profile='active',hours=24,prestige=true,prestigeLimit=Infinity,decisionSeconds=60,casualSeconds=1800,holdLimit=30}={}) {
    if(!profiles.includes(profile)||!Number.isFinite(hours)||hours<=0||hours>336)throw Error('Invalid balance scenario');
    if(!Number.isFinite(decisionSeconds)||decisionSeconds<=0||!Number.isFinite(casualSeconds)||casualSeconds<=0
        ||!Number.isInteger(holdLimit)||holdLimit<1||holdLimit>10000
        ||prestigeLimit!==Infinity&&(!Number.isInteger(prestigeLimit)||prestigeLimit<0))throw Error('Invalid decision policy');
    const sim=new CosmicSimulation(),timeline=[],snapshots=[],purchases=[],boostUses=[];
    let decisions=0,nextDecision=0,nextSnapshot=0,peakWorlds=1;
    const investments=new Map();
    function hold(world,target,limit=holdLimit) {
        let count=0;while(count<limit&&sim.planets[world.id].departments[world.department].value<target&&sim.buyUpgrade(world.id,world.department,'level'))count++;
        return count>0;
    }
    function useBoosts(worlds,frontier) {
        if(!['boosts','stacked'].includes(profile))return;
        const relevant=worlds.reduce((best,p)=>sim.projected(p.id)>sim.projected(best.id)?p:best,worlds[0]);
        const d=sim.planets[relevant.id].departments[relevant.department],progress=sim.progress(relevant.id,relevant.department);
        const plan=frontier&&sim.planetOffer(frontier.id);
        const opportunity=progress.fraction>=.45||plan?.available||d.value<25;
        const use=(type,target=null)=>{
            if(!sim.boosts.active.some(b=>b.type===type&&b.planetId===target)&&sim.activateBoost(type,target))boostUses.push({second:sim.elapsed,type,target});
        };
        if(opportunity)use('market');
        if(profile==='stacked'&&opportunity) {
            if(sim.transport(relevant.id).throughput<sim.rate(relevant.id,relevant.department)*3)use('freight',relevant.id);
            use('overdrive',relevant.id);
            if(sim.cargo.some(c=>c.arrivesAt-sim.elapsed<=60))use('rush');
        }
    }
    function choose() {
        decisions++;
        if(profile==='passive')return;
        const worlds=planets.filter(p=>sim.planets[p.id].owned),frontier=planets.find(p=>!sim.planets[p.id].owned);
        useBoosts(worlds,frontier);
        if(prestige&&sim.galaxy<prestigeLimit&&sim.prestigeOffer().ready){sim.prestige();return;}
        if(frontier&&sim.planetOffer(frontier.id).canBuy){sim.buyPlanet(frontier.id);return;}
        const tech=research.find(r=>sim.researchOffer(r.id).available);
        if(tech&&sim.researchVisible()&&sim.researchOffer(tech.id).canBuy
            &&(sim.researchOffer(tech.id).cost<=sim.money*.2||frontier&&!sim.canAccess(frontier.id))){sim.buyResearch(tech.id);return;}
        const need=frontier&&sim.planetOffer(frontier.id).needs[0];
        if(need?.kind==='value'&&decisions%3===0&&hold(planets.find(p=>p.id===need.planet),need.level))return;
        const offers=[];
        for(const world of worlds) {
            const level=sim.planets[world.id].departments[world.department].value,before=sim.projected(world.id);
            const nextProduct=sim.progress(world.id,world.department).next?.unlockLevel;
            const nextMilestone=milestoneThresholds(world.milestoneOffset).find(m=>m.level>level)?.level;
            const targets=[level+1,nextProduct,nextMilestone].filter(n=>n&&n<=10000&&n-level<=200);
            for(const target of new Set(targets)) {
                const key=`${world.id}:${level}:${target}:${sim.bonuses().cost}`;
                let cost=investments.get(key);
                if(cost===undefined){cost=0;for(let n=level;n<target;n++)cost+=sim.upgradeCost(world.id,world.department,'value',n);investments.set(key,cost);}
                const after=sim.projected(world.id,{kind:'value',level:target});
                const gain=after-before;
                const score=gain/Math.max(1,cost)*(profile==='milestones'&&target===nextMilestone?4:1);
                offers.push({score,cost:sim.quote(world.id,world.department,'value').cost,
                    buy:()=>hold(world,target,profile==='casual'&&sim.elapsed>=1200?100:holdLimit)});
            }
            const logistics=sim.packagingOffer(world.id);
            if(!logistics.max)offers.push({score:(logistics.projectedAfter-logistics.projectedBefore)/logistics.cost,
                cost:logistics.cost,buy:()=>sim.buyPackaging(world.id)});
        }
        offers.sort((a,b)=>b.score-a.score);
        const best=offers[0];
        if(best?.cost<=sim.money){best.buy();return;}
        if(best&&(best.cost-sim.money)/Math.max(.001,sim.deliveredRate())>120)offers.find(o=>o.cost<=sim.money)?.buy();
    }
    function collectEvents() {
        for(const e of sim.drainEvents())if(['product','planet','breakthrough','prestige'].includes(e.kind))timeline.push({
            second:sim.elapsed,galaxy:sim.galaxy,kind:e.kind,planet:e.planetId,name:e.product?.name??e.name,reward:e.reward,firstTime:e.firstTime});
        peakWorlds=Math.max(peakWorlds,Object.values(sim.planets).filter(p=>p.owned).length);
    }
    while(sim.elapsed<hours*3600) {
        if(sim.elapsed>=nextDecision) {
            const cash=sim.money;
            for(let action=0;action<(profile==='casual'&&sim.elapsed>=1200?6:1);action++){choose();collectEvents();}
            if(sim.money<cash)purchases.push(sim.elapsed);
            nextDecision=sim.elapsed+(profile==='passive'?Infinity:sim.elapsed<1200?15:profile==='idle'?Infinity:profile==='casual'?casualSeconds:decisionSeconds);
        }
        collectEvents();
        if(sim.elapsed>=nextSnapshot) {
            const owned=planets.filter(p=>sim.planets[p.id].owned),rate=sim.deliveredRate();peakWorlds=Math.max(peakWorlds,owned.length);
            const older=owned.slice(0,-1).reduce((n,p)=>n+sim.report(p.id).deliveredRate,0);
            snapshots.push({second:sim.elapsed,worlds:owned.length,galaxy:sim.galaxy,cash:sim.money,income:rate,
                levels:owned.map(p=>sim.planets[p.id].departments[p.department].value),
                olderIncomeShare:rate?older/rate:0,bottlenecks:owned.filter(p=>sim.transport(p.id).throughput<sim.rate(p.id,p.department)*.95).length});
            nextSnapshot+=3600;
        }
        sim.advance(Math.max(1,Math.min(nextDecision-sim.elapsed,nextSnapshot-sim.elapsed,hours*3600-sim.elapsed)));
    }
    const purchaseGaps=purchases.slice(1).map((time,i)=>time-purchases[i]);
    const discoveryGaps=[];const lastByPlanet=new Map();
    for(const e of timeline.filter(e=>e.kind==='product')){const key=`${e.galaxy}:${e.planet}`;if(lastByPlanet.has(key))discoveryGaps.push(e.second-lastByPlanet.get(key));lastByPlanet.set(key,e.second);}
    const final={worlds:Object.values(sim.planets).filter(p=>p.owned).length,galaxy:sim.galaxy,charters:sim.charters,
        income:sim.deliveredRate(),cash:sim.money,totalEarned:sim.stats.earned,runEarned:sim.stats.runEarned,
        availableFirstWorldLevels:sim.quote('venus','fruit','value','max').count,lifetimeProducts:sim.discoveries.length};
    validateCosmicSave(captureCosmicSave(sim));
    return {profile,hours,policy:{prestige,prestigeLimit:Number.isFinite(prestigeLimit)?prestigeLimit:'unlimited',decisionSeconds,casualSeconds,holdLimit},decisions,purchaseDecisions:purchases.length,peakWorlds,final,boostUses,timeline,snapshots,
        cadence:{purchaseGapMean:purchaseGaps.length?purchaseGaps.reduce((n,v)=>n+v,0)/purchaseGaps.length:0,
            purchaseGapP50:percentile(purchaseGaps,.5),purchaseGapP90:percentile(purchaseGaps,.9),
            discoveryGapP50:percentile(discoveryGaps,.5),discoveryGapP90:percentile(discoveryGaps,.9)},
        warnings:[final.income>1e100?'Very large income; inspect numeric headroom':null,
            !['idle','passive'].includes(profile)&&percentile(purchaseGaps,.9)>1800?'Long waits between purchases':null].filter(Boolean)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
    const hours=Number(process.argv[2]??24),chosen=process.argv.find(a=>a.startsWith('--profile='))?.split('=')[1];
    const option=(name,fallback)=>Number(process.argv.find(a=>a.startsWith(`--${name}=`))?.split('=')[1]??fallback);
    const results=[];for(const profile of (chosen?[chosen]:profiles)) {results.push(runIdleStrategy({profile,hours,prestige:!process.argv.includes('--no-prestige'),prestigeLimit:option('prestige-limit',Infinity),decisionSeconds:option('decision-seconds',60),holdLimit:option('hold-limit',30)}));process.stderr.write(`Finished ${profile} (${hours}h)\n`);}
    const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6);if(out)writeFileSync(out,JSON.stringify(results,null,2));
    console.log(JSON.stringify(results.map(r=>({profile:r.profile,hours:r.hours,...r.final,peakWorlds:r.peakWorlds,cadence:r.cadence,
        planets:r.timeline.filter(e=>e.kind==='planet').slice(0,12),prestiges:r.timeline.filter(e=>e.kind==='prestige'),boosts:r.boostUses.length,warnings:r.warnings})),null,2));
}
