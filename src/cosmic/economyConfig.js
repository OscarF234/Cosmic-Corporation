// Candidate tuning, not a final balance claim. All gameplay knobs live here;
// scripts/idle-economy.mjs exercises these same rules without rendering.
export const ECONOMY = Object.freeze({
    version: 14,
    maxProductLevel: 10000,
    maxEfficiency: 50,
    maxFleet: 24,
    level: { costFloor: 1, costScale: 1,planetCostGrowth:1.12,
        openingIndustryCostGrowth:1.08,openingIndustryCount:8,
        baseValue: .75, valuePerLevel: .0075, productGrowth: 1.7 },
    discoveryValue: { firstFactor: 1.55, factorStep: .02 },
    // Extra revenue reward, independent of regular product value growth.
    // Real whole-number boosts: x3 for the first ten discoveries, then x4,
    // x5, etc. Tiered steps avoid increasing the factor on every single item.
    discoveryProfit: { factor: 3, growthPerTier: 1, tiersPerIncrease:10, stacking: 'multiplicative' },
    discoveries: { openingLevels: [1,10,25,50,75,100,150,200,250,300], middleGap:75, advancedGap:100, cosmicGap:150 },
    efficiency: { baseRate: .8, gain: .055, cost: 60, costGrowth: 1.65 },
    production: { levelGain: .12, levelScale: 25 },
    earlyGame: { planets:['venus','aurora'],packagingCostFactors:[.65,.8], unlockCosts:{} },
    fleet: { startingShips: 1, cost: 300, costGrowth: 3, capacity: 16, capacityPerProduct: .045,
        departureDelay: 4, minimumLegSeconds: 1, distancePerSecond: 40, loadingSeconds: 1 },
    expansion: { baseCost: 1e14, costGrowth: 1e3, systemCostGrowth:2, valueGrowth: 1e3,
        firstPlanetCost: 1.5e7, firstPlanetLevel: 300,
        previousLevel: 1050, levelStepPerSystem: 75, worldsPerSystem: 3 },
    returns: { recentLookback: 2, recentProduct: 21, productStepPerSystem: 1,
        anchorEvery: 3, firstAnchorFrontier: 5, anchorProduct: 25, anchorProductStep: 2 },
    // Each reached milestone multiplies the previous bonuses (not additive).
    // Staggered industry offsets put older planets near a comeback at different times.
    milestoneOffsets: [0,10,20],
    milestones: [
        { level: 50, revenue: 2 }, { level: 100, revenue: 2.5 },
        { level: 200, revenue: 2 }, { level: 500, revenue: 2.5 },
        { level: 1000, revenue: 4 }, { level: 2000, revenue: 3 },
        { level: 3500, revenue: 3 }, { level: 5000, revenue: 3 }, { level: 7500, revenue: 3 }
    ],
    prestige: { minimumWorlds: 9, minimumEarned: 1e12, rewardUnit: 1e12, rewardPower:.25, maxReward: 30, incomePerCharter: .12 },
    offline: { maximumSeconds:24*3600, futureToleranceSeconds:60, maximumTimestamp:1e13 },
    numeric: { maximumStoredAmount:1e290 },
    quests: { researchPointValue: 25, researchDiscountCap: .25, permanentIncomePerReward: .01 },
    researchCosts: {
        production:150, capacity:250, drives:1500, charter:500, materials:2e4,
        catalog:1e4, infrastructure:5e5, curvature:1e7, commerce:2e10, exotic:5e5
    }
});

export const milestoneThresholds = offset => ECONOMY.milestones.map(m => ({ ...m, level: m.level + (offset ?? 0) }));
export const milestoneMultiplier = (level, offset = 0) => milestoneThresholds(offset)
    .filter(m => level >= m.level).reduce((value, m) => value * m.revenue, 1);

export const efficiencyRate = level => ECONOMY.efficiency.baseRate * (1 + ECONOMY.efficiency.gain * (level - 1));
export const levelProduction = level => 1 + ECONOMY.production.levelGain * Math.log2(1 + (level - 1) / ECONOMY.production.levelScale);

export const industryInvestmentFactor=order=>ECONOMY.level.openingIndustryCostGrowth**Math.min(order,ECONOMY.level.openingIndustryCount)
    *ECONOMY.level.planetCostGrowth**Math.max(0,order-ECONOMY.level.openingIndustryCount);

// Index zero is the starting product, not a discovery reward. No hard cap.
export const discoveryProfitFactor=index=>index<=0?1:ECONOMY.discoveryProfit.factor
    +ECONOMY.discoveryProfit.growthPerTier*Math.floor((index-1)/ECONOMY.discoveryProfit.tiersPerIncrease);
