// Money is spendable only after real shipping arrivals. Policies never use
// projected income as currency or schedule discoveries by elapsed time.
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,departmentById,research} from '../src/cosmic/data.js';
import {captureCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {DISCOVERY_PACING} from '../src/cosmic/discoveryPacing.js';
import {PACKAGING} from '../src/cosmic/packaging.js';
import {BOOST_CONFIG} from '../src/cosmic/boosts.js';

export const pacingProfiles=['levels','shipping','balanced','casual'];
const median=xs=>xs.length?[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)]:0;
export function discoveryProbe({profile='balanced',seconds=86400,campaign=false,researchEnabled=true,boosts=false,stopAtProduct=50,captureEnd=false,finishCollection=false}={}) {
    if(!pacingProfiles.includes(profile)||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid pacing scenario');
    // This historical probe measures the unchanged money-only Build 5 curve.
    const s=new CosmicSimulation({materialUpgrades:false}),products=[],milestones=[],expansions=[],packaging=[],technologies=[],purchases=[],snapshots=[],boostUses=[],levelBursts=[];
    let decisions=0,nextSnapshot=0,nextVisit=120,visitEnds=120,blocked=0,levelPurchases=0,discoveryPurchases=0;
    const investments=new Map();
    const cheapestResearch=()=>research.map(r=>s.researchOffer(r.id)).filter(r=>r.available).sort((a,b)=>a.cost-b.cost)[0];
    const opening=planets[0],catalog=departmentById[opening.department].catalog;
    const targets={shipping:PACKAGING.investmentLevels.map(level=>catalog.findLastIndex(product=>product.unlockLevel<=level)),
        balanced:[4,7,10,14,19,25,31,37,43,49]};
    const collect=()=>{
        for(const event of s.drainEvents()) {
            if(event.kind==='product') {
                for(const product of event.newProducts??[event.product]) {
                    const entries=departmentById[planets.find(p=>p.id===event.planetId).department].catalog;
                    products.push({second:s.elapsed,planet:event.planetId,number:entries.findIndex(p=>p.id===product.id)+1,
                        name:entries.find(p=>p.id===product.id).name});
                }
                discoveryPurchases++;
            }
            if(event.kind==='breakthrough')milestones.push({second:s.elapsed,planet:event.planetId,name:event.name,multiplier:event.multiplier});
            if(event.kind==='planet')expansions.push({second:s.elapsed,planet:event.planetId});
        }
    };
    const buyLevels=world=>{
        let count=0;
        while(count<14) {
            if((!campaign||finishCollection)&&world.id===opening.id
                &&s.planets[world.id].departments[world.department].value>=catalog[stopAtProduct-1].unlockLevel)break;
            if(!s.buyUpgrade(world.id,world.department,'level'))break;
            count++;levelPurchases++;collect();
        }
        if(count) {
            const last=levelBursts.at(-1);
            if(last&&s.elapsed-last.to<=1){last.to=s.elapsed;last.levels+=count;}
            else levelBursts.push({from:s.elapsed,to:s.elapsed,levels:count});
        }
        return count>0;
    };
    const buyPackaging=world=>{
        const before=s.report(world.id).deliveredRate,offer=s.packagingOffer(world.id);
        if(!s.buyPackaging(world.id))return false;
        packaging.push({second:s.elapsed,planet:world.id,level:offer.nextLevel,cost:offer.cost,
            deliveredBefore:before,projectedBefore:offer.projectedBefore,projectedAfter:offer.projectedAfter});collect();return true;
    };
    function choose() {
        decisions++;
        const worlds=planets.filter(p=>s.planets[p.id].owned),frontier=planets.find(p=>!s.planets[p.id].owned);
        if(boosts) {
            const strongest=worlds.reduce((a,b)=>s.projected(a.id)>s.projected(b.id)?a:b);
            for(const type of ['market','overdrive','freight','rush'])if(!s.boosts.active.some(b=>b.type===type)&&s.activateBoost(type,strongest.id))boostUses.push({second:s.elapsed,type,planet:strongest.id});
        }
        if(campaign&&frontier&&s.buyPlanet(frontier.id)){collect();return true;}
        const tech=cheapestResearch();
        if(researchEnabled&&tech&&s.researchVisible()&&s.researchOffer(tech.id).cost<=s.money*.15&&s.buyResearch(tech.id)) {
            technologies.push({second:s.elapsed,id:tech.id});collect();return true;
        }
        // During expansion, support the actual capability gates with earned cash.
        if(campaign&&frontier&&decisions%3===0) {
            const need=s.planetOffer(frontier.id).needs[0],world=need&&planets.find(p=>p.id===need.planet);
            if(need?.kind==='value'&&world&&buyLevels(world))return true;
        }
        // The global-fleet milestone no longer grants ships on packaging.
        // This probe explicitly pays for and allocates the old target fleet.
        for(const world of worlds){
            if(s.network.assigned(world.id).length<PACKAGING.fleetTargets[s.planets[world.id].packaging??0]&&s.network.purchase('courier')){
                const ship=s.logistics.ships.at(-1);
                if(s.network.assign(ship.id,{source:world.id,destination:'earth'}).ok)return true;
            }
        }
        const candidates=[];
        for(const world of worlds) {
            const p=s.planets[world.id],d=p.departments[world.department],current=s.product(world.id,world.department);
            const index=departmentById[world.department].catalog.findIndex(x=>x.id===current.id),offer=s.packagingOffer(world.id);
            const preference=profile==='casual'?'balanced':profile;
            const due=preference!=='levels'&&!offer.max&&index>=(targets[preference][p.packaging??0]??Infinity);
            if(due) {
                if(offer.canBuy)return buyPackaging(world);
                if(preference==='shipping')continue; // deliberately save for logistics
            }
            const next=s.progress(world.id,world.department).next;
            if(!next)continue;
            if(!s.quote(world.id,world.department,'level').canBuy)continue;
            // With a single industry there is no allocation decision to rank.
            if(worlds.length===1){candidates.push({world,score:1,due,offer});continue;}
            const gain=s.projected(world.id,{kind:'value',level:next.unlockLevel})-s.projected(world.id);
            // Quote the complete investment using the actual per-level costs.
            const key=`${world.id}:${d.value}:${next.unlockLevel}:${s.bonuses().cost}`;
            let investment=investments.get(key);
            if(investment===undefined) {
                investment=0;for(let n=d.value;n<next.unlockLevel;n++)investment+=s.upgradeCost(world.id,world.department,'level',n);
                investments.set(key,investment);
            }
            candidates.push({world,score:gain/Math.max(1,investment),due,offer});
        }
        candidates.sort((a,b)=>b.score-a.score);
        for(const candidate of candidates)if(buyLevels(candidate.world))return true;
        // A level-first player still fixes an affordable blocked supply route.
        for(const world of worlds)if(s.packagingOffer(world.id).canBuy&&s.transport(world.id).throughput<s.rate(world.id,world.department))return buyPackaging(world);
        return false;
    }
    while(s.elapsed<seconds) {
        const firstNumber=catalog.findIndex(p=>p.id===s.product(opening.id,opening.department).id)+1;
        if((!campaign||finishCollection)&&firstNumber>=stopAtProduct)break;
        const casual=profile==='casual'&&s.elapsed>=120;
        if(casual&&s.elapsed>=nextVisit){visitEnds=s.elapsed+24;nextVisit=s.elapsed+300;}
        const playing=!casual||s.elapsed<visitEnds;
        if(playing){const spentBefore=s.money;if(!choose())blocked++;else if(s.money<spentBefore)purchases.push(s.elapsed);collect();}
        if(s.elapsed>=nextSnapshot) {
            const worlds=planets.filter(p=>s.planets[p.id].owned),rate=s.deliveredRate();
            snapshots.push({second:s.elapsed,worlds:worlds.length,cash:s.money,deliveredRate:rate,
                olderIncomeShare:rate?worlds.slice(0,-1).reduce((n,p)=>n+s.report(p.id).deliveredRate,0)/rate:0,
                bottlenecks:worlds.filter(p=>s.transport(p.id).throughput<s.rate(p.id,p.department)*.95).length});nextSnapshot+=300;
        }
        const affordable=planets.some(p=>s.planets[p.id].owned&&s.quote(p.id,p.department,'level').canBuy);
        if(!affordable&&profile!=='casual'&&!boosts&&!campaign&&s.fraction===0) {
            // Until the next possible purchase the economic plan is unchanged.
            // Replay actual one-second delivery ticks, stopping on the first
            // earned receipt that can afford any relevant offer. No theoretical
            // production is credited, and observations still stop at snapshots.
            const prices=[s.quote(opening.id,opening.department,'level').cost,s.packagingOffer(opening.id).cost];
            const tech=cheapestResearch();
            if(researchEnabled&&tech&&s.researchVisible())prices.push(s.researchOffer(tech.id).cost/.15);
            const threshold=Math.min(...prices.filter(cost=>cost>s.money));
            const until=Math.min(seconds,nextSnapshot),plan=s.productionPlan();
            if(until>s.elapsed&&Number.isFinite(threshold)) {
                while(s.elapsed<until&&s.money<threshold)s.tick(plan,false);
                continue;
            }
        }
        const arrivals=s.cargo.map(ship=>ship.arrivesAt-s.elapsed).filter(n=>n>0);
        let jump=!playing?Math.min(nextVisit-s.elapsed,300):!affordable&&arrivals.length?Math.min(...arrivals):1;
        if(casual&&playing)jump=Math.min(jump,visitEnds-s.elapsed);
        s.advance(Math.min(Math.max(1,jump),seconds-s.elapsed),{emitEvents:false});
    }
    collect();validateCosmicSave(captureCosmicSave(s));
    const first=products.filter(p=>p.planet===opening.id),gaps=first.map((p,i)=>({...p,gap:p.second-(first[i-1]?.second??0)}));
    const purchaseGaps=purchases.slice(1).map((t,i)=>t-purchases[i]);
    const waitingPeriods=purchaseGaps.map((gap,i)=>({from:purchases[i],to:purchases[i+1],seconds:gap})).filter(p=>p.seconds>=120).sort((a,b)=>b.seconds-a.seconds).slice(0,10);
    let busiestMinute=0,start=0;
    for(let end=0;end<products.length;end++){while(products[end].second-products[start].second>=60)start++;busiestMinute=Math.max(busiestMinute,end-start+1);}
    const corporateGaps=products.slice(1).map((p,i)=>p.second-products[i].second);
    const productsPerHour={};for(const product of products){const hour=Math.floor(product.second/3600);productsPerHour[hour]=(productsPerHour[hour]??0)+1;}
    return {profile,seconds:s.elapsed,campaign,researchEnabled,boosts,
        ...(captureEnd?{endSave:captureCosmicSave(s,1000000)}:{}),
        configuration:JSON.parse(JSON.stringify({economy:ECONOMY,pacing:DISCOVERY_PACING,packaging:PACKAGING,boosts:BOOST_CONFIG})),
        products:gaps,corporateProducts:products,milestones,expansions,
        packaging,technologies,snapshots,boostUses,levelPurchases,discoveryPurchases,blockedDecisions:blocked,
        purchaseGapMedian:median(purchaseGaps),purchaseGapMean:purchaseGaps.length?purchaseGaps.reduce((a,b)=>a+b,0)/purchaseGaps.length:0,
        longestPurchaseGap:Math.max(0,...purchaseGaps),waitingPeriods,
        largestLevelBurst:levelBursts.reduce((best,b)=>b.levels>(best?.levels??0)?b:best,null),
        corporateCadence:{gapMedian:median(corporateGaps),gapsUnderTenSeconds:corporateGaps.filter(g=>g<10).length,busiestMinute,productsPerHour},
        final:{money:s.money,delivered:s.stats.earned,income:s.deliveredRate(),planets:Object.values(s.planets).filter(p=>p.owned).length,
            firstLevel:s.planets[opening.id].departments[opening.department].value,lifetimeDiscoveries:s.discoveries.length}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
    const hours=Number(process.argv[2]??24),profile=process.argv.find(a=>a.startsWith('--profile='))?.slice(10);
    const results=[];for(const policy of (profile?[profile]:pacingProfiles)) {
        results.push(discoveryProbe({profile:policy,seconds:hours*3600,campaign:process.argv.includes('--campaign'),
            researchEnabled:!process.argv.includes('--no-research'),boosts:process.argv.includes('--boosts')}));
        process.stderr.write(`Finished ${policy}: ${results.at(-1).products.length+1} products\n`);
    }
    const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6);if(out)writeFileSync(out,JSON.stringify(results,null,2));
    console.log(JSON.stringify(results.map(r=>({profile:r.profile,seconds:r.seconds,products:r.products.slice(0,20),expansions:r.expansions,final:r.final})),null,2));
}
