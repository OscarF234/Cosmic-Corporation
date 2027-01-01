import {planets,departmentById} from './data.js';
import {planetPreparations} from './campaign.js';
import {levelInvestmentCost} from './discoveryPacing.js';
import {referenceRevenue,expectedPacking,investmentCurve,investmentCurveCost} from './minutePacing.js';
import {ECONOMY,industryInvestmentFactor} from './economyConfig.js';

// Fixed references, not live wealth/income. Prices cannot increase because the
// player saves money, activates a boost, assigns ships or visits another menu.
export const PLANET_PACING=Object.freeze({firstLevelSeconds:1,discoveriesPerReturn:2});
const curves=new Map();
const income=(world,level)=>referenceRevenue(level,world.milestoneOffset,expectedPacking(level),world.routeDistance/ECONOMY.fleet.distancePerSecond)*world.factor;

export function planetFundingReference(order,level=1){
    const world=planets[order],local=income(world,level);
    if(!order)return local;
    const previous=planets[order-1],catalog=departmentById[previous.department].catalog;
    const gate=planetPreparations[world.id].find(r=>r.planet===previous.id&&!r.return)?.level??1;
    const baseline=catalog.findLastIndex(p=>p.unlockLevel<=gate);
    const tier=departmentById[world.department].catalog.findLastIndex(p=>p.unlockLevel<=level);
    // Match the existing woven comeback cadence: one older-world discovery for
    // every two frontier discoveries. The reference stops at the final product.
    const returnTier=Math.min(catalog.length-1,baseline+Math.ceil(tier/PLANET_PACING.discoveriesPerReturn));
    const referenceLevel=Math.max(gate,catalog[returnTier].unlockLevel);
    const established=income(previous,referenceLevel);
    return local+established;
}

export function planetLevelInvestment(order,level){
    const world=planets[order],ordinary=levelInvestmentCost(level,world.milestoneOffset)*world.factor;
    if(!order)return ordinary;
    if(!curves.has(order))curves.set(order,investmentCurve({
        offset:world.milestoneOffset,startingBudget:0,
        firstCost:Math.max(levelInvestmentCost(1,world.milestoneOffset)*world.factor,planetFundingReference(order)*PLANET_PACING.firstLevelSeconds),
        revenue:l=>planetFundingReference(order,l)
    }));
    // The caller applies the legacy industry premium to ordinary prices. The
    // corporate funding floor is already a complete world-currency investment.
    return Math.max(ordinary,investmentCurveCost(curves.get(order),level)/industryInvestmentFactor(order));
}
