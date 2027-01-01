import {ECONOMY,industryInvestmentFactor} from './economyConfig.js';
import {levelInvestmentCost} from './discoveryPacing.js';
import {MINUTE_PACING,referenceRevenue,expectedPacking} from './minutePacing.js';
import {planetFundingReference,planetLevelInvestment} from './planetPacing.js';

// Round fixed prices up to readable investment amounts. Discounts are applied
// later by the one authoritative research quote in the simulation.
export function researchInvestment(reference) {
    if(typeof reference==='number')return reference; // Archived fixed corporate research prices.
    const {world,level,levels}=reference;
    const raw=world?Math.max(planetLevelInvestment(world,level)*levels*industryInvestmentFactor(world),
        planetFundingReference(world,level)*MINUTE_PACING.researchSeconds)
        :Math.max(levelInvestmentCost(level)*levels,
            referenceRevenue(level,0,expectedPacking(level))*MINUTE_PACING.researchSeconds);
    const scale=10**Math.floor(Math.log10(raw));
    return Number(([1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*scale>=raw)*scale).toPrecision(2));
}
export const researchCosts=Object.fromEntries(Object.entries(ECONOMY.researchCosts)
    .map(([id,reference])=>[id,researchInvestment(reference)]));

export const RESEARCH_BRANCHES=['Manufacturing','Logistics','Business'];
// Coordinates express relationships, not a compulsory purchase sequence.
export const RESEARCH_LAYOUT={
    production:{row:1,column:1},capacity:{row:1,column:2},charter:{row:1,column:3},
    materials:{row:2,column:1},drives:{row:2,column:2},catalog:{row:2,column:3},
    quality:{row:3,column:1},manifests:{row:3,column:2},marketing:{row:3,column:3},
    workflows:{row:4,column:1},routing:{row:4,column:2},procurement:{row:4,column:3},
    automation:{row:5,column:1},containers:{row:5,column:2},licensing:{row:5,column:3},
    cultivation:{row:6,column:1},navigation:{row:6,column:2},forecasting:{row:6,column:3},
    fabrication:{row:7,column:1},docking:{row:7,column:2},exchange:{row:7,column:3},
    synthesis:{row:8,column:1},slipstream:{row:8,column:2},contracts:{row:8,column:3},
    exotic:{row:9,column:1},infrastructure:{row:9,column:2},curvature:{row:10,column:2},
    commerce:{row:11,column:2}
};
