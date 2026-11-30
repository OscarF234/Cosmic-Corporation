// Candidate tuning, not a final balance claim. All gameplay knobs live here;
// scripts/idle-economy.mjs exercises these same rules without rendering.
export const ECONOMY = Object.freeze({
    version: 14,
    maxProductLevel: 10000,
    maxEfficiency: 50,
    maxFleet: 24,
    level: { costFloor: 1, costScale: 1,planetCostGrowth:1.12,
        openingIndustryCostGrowth:1.75,openingIndustryCount:8,
        baseValue: .75, valuePerLevel: .035, productGrowth: 1.7 },
    discoveryValue: { firstFactor: 1.55, factorStep: .02 },
    // Extra revenue reward, independent of regular product value growth.
    // Each discovery adds (factor - 1) to one shared multiplier. For example,
    // rewards 2 and 3 give 1 + 1 + 2 = x4, never 2 * 3 = x6.
    discoveryProfit: { factor: 2, growthPerTier: 1, stacking: 'additive' },
    discoveries: { openingLevels: [1,10,25,50,75,100,150,200,250,300], middleGap:75, advancedGap:100, cosmicGap:150 },
    efficiency: { baseRate: .8, gain: .055, cost: 60, costGrowth: 1.65 },
    production: { levelGain: .22, levelScale: 25 },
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
    quests: { researchDiscountPerPoint:.01, researchDiscountCap: .25, permanentIncomePerReward: .01 },
    // Fixed research investments: reference world, Product Level and number of
    // level prices. They follow balance changes, never the player's current bank.
    researchCosts: {
        production:{world:0,level:25,levels:24}, capacity:{world:0,level:25,levels:40},
        charter:{world:0,level:25,levels:60}, materials:{world:0,level:100,levels:16},
        drives:{world:0,level:150,levels:10}, catalog:{world:0,level:100,levels:6},
        infrastructure:{world:1,level:675,levels:100}, curvature:{world:1,level:1050,levels:300},
        commerce:{world:4,level:1050,levels:60}, exotic:{world:0,level:975,levels:2000},
        quality:{world:0,level:375,levels:20}, manifests:{world:0,level:375,levels:30},
        marketing:{world:0,level:375,levels:40}, workflows:{world:0,level:600,levels:60},
        routing:{world:0,level:600,levels:80}, procurement:{world:0,level:600,levels:100},
        automation:{world:0,level:900,levels:300}, containers:{world:0,level:900,levels:360},
        licensing:{world:0,level:900,levels:400}, cultivation:{world:2,level:750,levels:150},
        navigation:{world:2,level:750,levels:180}, forecasting:{world:2,level:750,levels:200},
        fabrication:{world:3,level:750,levels:100}, docking:{world:3,level:750,levels:120},
        exchange:{world:3,level:750,levels:150}, synthesis:{world:7,level:900,levels:80},
        slipstream:{world:7,level:900,levels:100}, contracts:{world:7,level:900,levels:120}
    },
    researchWorldRequirements:{infrastructure:2,curvature:3,commerce:6,
        workflows:2,routing:2,procurement:2,automation:2,containers:2,licensing:2,
        cultivation:3,navigation:3,forecasting:3,fabrication:4,docking:4,exchange:4,
        synthesis:9,slipstream:9,contracts:9}
});

export const milestoneThresholds = offset => ECONOMY.milestones.map(m => ({ ...m, level: m.level + (offset ?? 0) }));
export const milestoneMultiplier = (level, offset = 0) => milestoneThresholds(offset)
    .filter(m => level >= m.level).reduce((value, m) => value * m.revenue, 1);

export const efficiencyRate = level => ECONOMY.efficiency.baseRate * (1 + ECONOMY.efficiency.gain * (level - 1));
export const levelProduction = level => 1 + ECONOMY.production.levelGain * Math.log2(1 + (level - 1) / ECONOMY.production.levelScale);

export const industryInvestmentFactor=order=>ECONOMY.level.openingIndustryCostGrowth**Math.min(order,ECONOMY.level.openingIndustryCount)
    *ECONOMY.level.planetCostGrowth**Math.max(0,order-ECONOMY.level.openingIndustryCount);

// Each new product contributes a larger whole-number bonus to the shared pool.
// Index zero is the starting product, not a discovery reward. No hard cap.
export const discoveryProfitFactor=index=>index<=0?1:ECONOMY.discoveryProfit.factor
    +ECONOMY.discoveryProfit.growthPerTier*(index-1);
