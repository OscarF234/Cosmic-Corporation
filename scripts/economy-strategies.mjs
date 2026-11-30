// Balance probes use the real quotes, purchases, shipping, goals, and prestige.
// These bounded policies are diagnostics, not claims about human enjoyment.
import { pathToFileURL } from 'node:url';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, research } from '../src/cosmic/data.js';
import { ECONOMY, milestoneThresholds } from '../src/cosmic/economyConfig.js';
import { captureCosmicSave, validateCosmicSave } from '../src/cosmic/save.js';

export const strategies = ['newest','milestones','levels','efficiency','fleet','balanced'];
const percentile = (values,p) => values.length ? [...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))] : 0;

export function runEconomyStrategy({strategy='balanced',minutes=120,decisionSeconds=10,prestige=true}={}) {
    if(!strategies.includes(strategy)||!Number.isFinite(minutes)||minutes<=0||minutes>1440||!Number.isInteger(decisionSeconds)||decisionSeconds<1)
        throw new Error('Invalid economy probe settings');
    const sim=new CosmicSimulation(), purchases=[],discoveries=[],expansion=[],milestones=[],prestiges=[],snapshots=[];
    const shipsBought=[],contributions=[],returnQuests=[];
    let decisions=0,peakWorlds=1;
    const choose=()=>{
        decisions++;
        if(prestige&&sim.prestigeOffer().ready){sim.prestige();return;}
        const worlds=planets.filter(p=>sim.planets[p.id].owned),latest=worlds.at(-1);
        const frontier=planets.find(p=>!sim.planets[p.id].owned);
        if(frontier&&sim.planetOffer(frontier.id).canBuy){sim.buyPlanet(frontier.id);return;}
        const tech=research.find(r=>sim.researchOffer(r.id).available);
        if(tech&&sim.researchVisible()&&sim.researchOffer(tech.id).canBuy&&
            (sim.researchOffer(tech.id).cost<=sim.money*.3||frontier&&!sim.canAccess(frontier.id))){sim.buyResearch(tech.id);return;}
        // Every policy develops the displayed expansion objective periodically;
        // their remaining decisions express the investment preference being tested.
        const need=frontier?sim.planetOffer(frontier.id).needs[0]:null;
        if(need?.kind==='value'&&decisions%3===0) {
            const q=sim.quote(need.planet,need.department,'value',10);
            if(q.canBuy){sim.buyUpgrade(need.planet,need.department,'value',10);return;}
            if(sim.buyUpgrade(need.planet,need.department,'value',1))return;
        }
        const offers=[];
        for(const world of worlds) {
            const id=world.department,d=sim.planets[world.id].departments[id],before=sim.projected(world.id);
            const kinds=strategy==='levels'?['value','transport']:strategy==='efficiency'?['speed','value','transport']:['value','speed','transport'];
            for(const kind of kinds)for(const amount of kind==='transport'?[1]:kind==='value'?[1,10,100]:[1]) {
                const q=sim.upgradeOffer(world.id,id,kind,amount);
                if(q.max||!q.count||q.cost<=0)continue;
                const gain=q.projectedAfter-before;
                if(gain<=0)continue;
                let score=gain/q.cost;
                if(strategy==='newest'&&world.id===latest.id)score*=6;
                if(strategy==='levels'&&kind==='value')score*=5;
                if(strategy==='efficiency'&&kind==='speed')score*=12;
                if(strategy==='fleet'&&kind==='transport')score*=12;
                if(strategy==='milestones'&&kind==='value'&&world.id!==latest.id)score*=3;
                // Prefer substantial buys over a sequence of near-identical clicks.
                if(kind==='value'&&amount>1)score*=1.15;
                offers.push({score,cost:q.cost,buy:()=>sim.buyUpgrade(world.id,id,kind,amount),label:`${kind}:${world.id}:${q.count}`});
            }
            // Look ahead to the next discovery / major milestone using actual costs.
            const nextProduct=sim.progress(world.id,id).next?.unlockLevel;
            const nextMilestone=milestoneThresholds(world.milestoneOffset).find(m=>m.level>d.value)?.level;
            for(const target of [...new Set([nextProduct,nextMilestone])].filter(n=>n&&n-d.value<=500)) {
                let cost=0;for(let level=d.value;level<target;level++)cost+=sim.upgradeCost(world.id,id,'value',level);
                const gain=sim.projected(world.id,{kind:'value',department:id,level:target})-before;
                let score=gain/cost;
                if(strategy==='milestones'&&target===nextMilestone)score*=6;
                if(strategy==='newest'&&world.id===latest.id)score*=6;
                if(strategy==='levels')score*=5;
                const amount=target-d.value>=100&&sim.quote(world.id,id,'value',100).canBuy?100:
                    target-d.value>=10&&sim.quote(world.id,id,'value',10).canBuy?10:1;
                offers.push({score,cost:sim.quote(world.id,id,'value',amount).cost,
                    buy:()=>sim.buyUpgrade(world.id,id,'value',amount),label:`target:${world.id}:${target}`});
            }
        }
        offers.sort((a,b)=>b.score-a.score);
        // Save briefly for the best investment, but avoid indefinitely banking
        // for a ship when affordable levels provide useful parallel progression.
        const best=offers[0];
        if(best&&best.cost<=sim.money){best.buy();return;}
        const wait=best?(best.cost-sim.money)/Math.max(.001,sim.deliveredRate()):Infinity;
        if(wait>30)offers.find(o=>o.cost<=sim.money)?.buy();
    };
    for(let second=0;second<=minutes*60;second++) {
        if(second%decisionSeconds===0){const before=sim.money;choose();if(sim.money<before)purchases.push({second,spent:before-sim.money});}
        for(const e of sim.drainEvents()) {
            if(e.kind==='product')discoveries.push({second,planet:e.planetId,product:e.product.name,firstTime:e.firstTime});
            if(e.kind==='planet') {
                expansion.push({second,planet:e.planetId});
                peakWorlds=Math.max(peakWorlds,Object.values(sim.planets).filter(p=>p.owned).length);
            }
            if(e.kind==='breakthrough')milestones.push({second,planet:e.planetId,multiplier:e.multiplier});
            if(e.kind==='prestige')prestiges.push({second,reward:e.reward});
            if(e.kind==='upgrade'&&e.upgrade==='transport')shipsBought.push({second,planet:e.planetId,count:e.count});
            if(e.kind==='quest'&&e.id.startsWith('return:'))returnQuests.push({second,id:e.id,title:e.title,reward:e.reward});
        }
        if(second%600===0) {
            const owned=planets.filter(p=>sim.planets[p.id].owned),potential=owned.reduce((n,p)=>n+sim.projected(p.id),0);
            const older=owned.slice(0,-1).reduce((n,p)=>n+sim.projected(p.id),0);
            const bottleneck=owned.filter(p=>sim.transport(p.id).throughput<sim.rate(p.id,p.department)*.95).length;
            peakWorlds=Math.max(peakWorlds,owned.length);
            contributions.push({minute:second/60,planets:owned.map(p=>({planet:p.id,income:sim.projected(p.id),
                level:sim.planets[p.id].departments[p.department].value,ships:sim.planets[p.id].transport}))});
            snapshots.push({minute:second/60,worlds:owned.length,discoveries:sim.discoveries.length,income:sim.deliveredRate(),
                olderIncomeShare:potential?older/potential:0,bottleneckedWorlds:bottleneck,quests:sim.questClaims.length,galaxy:sim.galaxy});
        }
        if(second<minutes*60)sim.advance(1);
    }
    validateCosmicSave(captureCosmicSave(sim));
    const gaps=rows=>rows.map((row,i)=>row.second-(rows[i-1]?.second??0));
    const purchaseGaps=gaps(purchases),discoveryGaps=gaps(discoveries);
    const tail=minutes*60-(purchases.at(-1)?.second??0),last=snapshots.at(-1);
    const warnings=[];
    if(Math.max(tail,...purchaseGaps)>120)warnings.push('Some stretches exceed two minutes without a purchase.');
    if(percentile(discoveryGaps,.9)>180)warnings.push('The slowest discovery intervals exceed three minutes.');
    if(purchases.length/Math.max(1,minutes)>5)warnings.push('More than five purchase decisions/minute: check for upgrade spam.');
    if(last.worlds>2&&last.olderIncomeShare<.15)warnings.push('Older planets contribute less than 15% of potential income.');
    if(last.worlds>3&&last.olderIncomeShare>.98)warnings.push('The newest planet contributes less than 2% of potential income; check its entry value.');
    if(last.bottleneckedWorlds/last.worlds>.5)warnings.push('Most planets are transport-limited.');
    return {strategy,minutes,decisionSeconds,decisions,purchases:purchases.length,peakWorlds,
        cadence:{longestPurchaseGap:Math.max(tail,0,...purchaseGaps),purchaseGapP90:percentile(purchaseGaps,.9),discoveryGapP90:percentile(discoveryGaps,.9)},
        discoveries,expansion,milestones,prestiges,shipsBought,contributions,returnQuests,snapshots,warnings};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
    const minutes=Number(process.argv[2]??120);
    const decisionSeconds=Number(process.argv.find(arg=>arg.startsWith('--decisions='))?.split('=')[1]??10);
    const prestige=!process.argv.includes('--no-prestige');
    const results=strategies.map(strategy=>runEconomyStrategy({strategy,minutes,decisionSeconds,prestige}));
    if(process.argv.includes('--json'))console.log(JSON.stringify(results,null,2));
    else for(const result of results){console.log(`\n${result.strategy}`,result.cadence);console.table(result.snapshots);console.log('Expansion',result.expansion,'Prestige',result.prestiges,'Warnings',result.warnings);}
}
