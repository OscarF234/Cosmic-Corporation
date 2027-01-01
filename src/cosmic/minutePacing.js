import {ECONOMY,efficiencyRate,levelProduction,milestoneMultiplier,milestoneThresholds} from './economyConfig.js';
import {progressionCatalog,unitValueAtLevel} from './progression.js';
import {PACKAGING,packagingBenefits} from './packaging.js';
import {levelInvestmentSeconds} from './progressionPressure.js';

// Fixed earning-time budgets, never timers or prices based on the player's cash.
// Ordinary levels are small steps; discoveries and revenue milestones get a
// full investment interval. Rendering and offline ticks use the same prices.
export const MINUTE_PACING=Object.freeze({
    investmentSeconds:70, researchSeconds:80, expansionSeconds:80, packingSeconds:80,
    firstLevelCost:3, startingBudget:25, boundaryGrowth:1.015,
    referenceLegSeconds:6, postCollectionGrowth:1.001
});
const catalog=progressionCatalog(Array.from({length:50},(_,i)=>({id:String(i)})));
const curves=new Map();

export const expectedPacking=level=>PACKAGING.investmentLevels.filter(anchor=>anchor<level).length;
export function referenceRevenue(level,offset=0,packing=0,baseLegSeconds=MINUTE_PACING.referenceLegSeconds){
    const product=unitValueAtLevel(level,catalog),tier=catalog.indexOf(catalog.find(p=>p.id===product.id));
    const benefits=packagingBenefits(packing);
    const capacity=ECONOMY.fleet.capacity*(1+tier*ECONOMY.fleet.capacityPerProduct)*benefits.capacity;
    const leg=Math.max(1,Math.ceil(baseLegSeconds/benefits.speed));
    const throughput=capacity/(2*leg+ECONOMY.fleet.loadingSeconds);
    return product.price*product.discoveryProfitMultiplier*milestoneMultiplier(level,offset)
        *Math.min(efficiencyRate(PACKAGING.efficiencyTargets[packing])*levelProduction(level)*benefits.production,throughput);
}

export function investmentCurve({offset=0,revenue,firstCost=MINUTE_PACING.firstLevelCost,startingBudget=MINUTE_PACING.startingBudget}){
    const goals=[...new Set([...catalog.map(p=>p.unlockLevel),...milestoneThresholds(offset).map(m=>m.level),ECONOMY.maxProductLevel])]
        .filter(level=>level>1&&level<=ECONOMY.maxProductLevel).sort((a,b)=>a-b);
    const anchors=[];let start=1,last=firstCost;
    for(const goal of goals){
        const count=goal-start,first=start===1?last:last*MINUTE_PACING.boundaryGrowth;
        const budget=revenue(start)*levelInvestmentSeconds(start)+(start===1?startingBudget:0);
        // Sum of a geometric price segment. Solve its endpoint once, not per tick.
        const total=ratio=>Math.abs(ratio-1)<1e-10?first*count:first*Math.expm1(count*Math.log(ratio))/(ratio-1);
        let low=1,high=Math.max(1.01,(budget/first+1)**(1/Math.max(1,count-1)));
        while(total(high)<budget)high*=1.1;
        if(budget>first*count)for(let i=0;i<48;i++){const mid=(low+high)/2;if(total(mid)<budget)low=mid;else high=mid;}
        const ratio=budget<=first*count?1:(low+high)/2;
        last=first*ratio**(count-1);anchors.push([start,first]);
        if(goal-start>1)anchors.push([goal-1,last]);
        start=goal;
    }
    anchors.push([ECONOMY.maxProductLevel,last*MINUTE_PACING.boundaryGrowth]);
    return anchors;
}

export function investmentCurveCost(anchors,level){
    const value=Math.max(1,level);let low=0,high=anchors.length-1;
    if(value>=anchors[high][0])return anchors[high][1]*MINUTE_PACING.postCollectionGrowth**(value-anchors[high][0]);
    while(low+1<high){const middle=(low+high)>>1;if(anchors[middle][0]<=value)low=middle;else high=middle;}
    const [a,x]=anchors[low],[b,y]=anchors[high];return x*(y/x)**((value-a)/(b-a));
}

export function pacedLevelCost(level,offset=0){
    if(!curves.has(offset))curves.set(offset,investmentCurve({offset,revenue:l=>referenceRevenue(l,offset,expectedPacking(l))}));
    return investmentCurveCost(curves.get(offset),level);
}
