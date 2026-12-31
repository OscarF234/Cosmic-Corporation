// Ten deliberate logistics purchases; the base operation is milestone zero.
// Targets reuse existing paid efficiency/fleet levels instead of adding copies.
export const PACKAGING = Object.freeze({
    efficiencyTargets: [1,4,7,11,16,22,29,36,43,50,50],
    fleetTargets: [1,2,3,4,5,6,8,10,13,17,24],
    baseCost: 150, costGrowth: 4,
    // Fixed investment anchors: costs do not rise with the player's current
    // product or active boosts. Cash can be saved toward each later milestone.
    investmentLevels: [75,300,675,1050,1550,2050,2550,3150,3900,4650],
    investmentUnits: [80,200,500,1000,1800,3000,4500,6500,9000,12000],
    capacityPerMilestone: .12, speedPerMilestone: .12, productionPerMilestone:.18,
    hold: {delay:300,interval:160,minInterval:70,rampDuration:1800}
});
export const packagingMax=PACKAGING.fleetTargets.length-1;
// Fixed pre-v12 price reference. Discovery income tuning must not quietly
// increase the price of already established packing milestones.
export const packagingInvestmentProfit=tier=>1+tier*(tier+1)/2;
export const packagingBenefits=level=>({
    production:1+level*PACKAGING.productionPerMilestone,
    capacity:1+level*PACKAGING.capacityPerMilestone,
    speed:1+level*PACKAGING.speedPerMilestone
});
