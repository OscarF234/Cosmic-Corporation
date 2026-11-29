// Active-game tuning only. Historical curves stay available for save migration.
export const PROGRESSION = Object.freeze({
    openingLevels: Object.freeze([1, 10, 25, 50, 75, 100, 150, 200, 250, 300]),
    middleGap: 75,
    advancedGap: 100,
    cosmicGap: 150,
    baseValue: .75,
    valuePerLevel: .035,
    productGrowth: 1.7,
    valueCostFloor: 3,
    valueUpgradeCostScale: .5,
    valueCostPressure: 1.5,
    baseProduction: .7,
    earlySpeedGrowth: 1.14,
    lateSpeedGrowth: 1.045,
    speedSoftCap: 21,
    discoveryEffort: .04,
    breakthroughMultiplier: 4,
    laterBreakthroughMultiplier: 2,
    breakthroughCostUnits: 30,
    productionCost: 20,
    productionCostGrowth: 1.55,
    fleetCost: 40,
    fleetCostGrowth: 1.65,
    engineCost: 35,
    engineCostGrowth: 1.28,
    departmentValues: Object.freeze({ fruit: 1, bakery: 3.2, clothing: 6, meat: 4, footwear: 6.5, snack: 8, beverage: 7, frost: 10, toy: 14 }),
    worldValues: Object.freeze({ venus: 1, mars: 4, europa: 12, aurora: 32, cinder: 64, elysium: 128 }),
    departmentCosts: Object.freeze([80, 140, 400, 900]),
    departmentOpeningCosts: Object.freeze({
        venus: Object.freeze({ bakery: 50, clothing: 10000 }),
        mars: Object.freeze({ footwear: 4000 }),
        europa: Object.freeze({ frost: 3600, toy: 12000 })
    }),
    worldCosts: Object.freeze({ venus: 0, mars: 12000, europa: 100000, aurora: 2.5e7, cinder: 2.5e8, elysium: 2.5e9 }),
    researchCosts: Object.freeze({
        production: 150, capacity: 250, drives: 1500, charter: 500,
        materials: 2e4, catalog: 1e4, infrastructure: 5e5,
        curvature: 1e7, commerce: 2e10, exotic: 5e5
    }),
    prestigeMinEarned: 1e11,
    prestigeRewardUnit: 1e10,
    maxChartersPerPrestige: 25
});

export function discoveryLevel(index) {
    const opening = PROGRESSION.openingLevels;
    if (index < opening.length) return opening[index];
    if (index < 20) return opening.at(-1) + (index - 9) * PROGRESSION.middleGap;
    if (index < 35) return discoveryLevel(19) + (index - 19) * PROGRESSION.advancedGap;
    return discoveryLevel(34) + (index - 34) * PROGRESSION.cosmicGap;
}

export function progressionCatalog(catalog) {
    return catalog.map((product, index) => ({ ...product, unlockLevel: discoveryLevel(index), multiplier: PROGRESSION.productGrowth ** index }));
}

export function previousDiscoveryLevel(index) {
    const opening = [1, 5, 10, 20, 30, 50, 70, 90, 110, 130];
    if (index < opening.length) return opening[index];
    if (index < 20) return 130 + (index - 9) * 25;
    if (index < 35) return 380 + (index - 19) * 30;
    return 830 + (index - 34) * 40;
}

export const previousProgressionCatalog = catalog => catalog.map((p, i) => ({ ...p, unlockLevel: previousDiscoveryLevel(i) }));

export function unitValueAtLevel(level, catalog) {
    const safe = Math.max(1, Math.min(catalog.at(-1).unlockLevel, Math.floor(level)));
    const index = catalog.findLastIndex(p => p.unlockLevel <= safe);
    return { ...catalog[index], price: (PROGRESSION.baseValue + Math.max(0, safe - 1 - index) * PROGRESSION.valuePerLevel) * catalog[index].multiplier };
}

export function valueCostPressure(level, catalog) {
    const index = Math.max(0, catalog.findLastIndex(p => p.unlockLevel <= level));
    const next = catalog[index + 1];
    const fraction = next ? (level - catalog[index].unlockLevel) / (next.unlockLevel - catalog[index].unlockLevel) : 0;
    return 1 + PROGRESSION.valueCostPressure * fraction ** 2;
}

export const breakthroughGain = tier => tier === 0 ? PROGRESSION.breakthroughMultiplier : PROGRESSION.laterBreakthroughMultiplier;
export const breakthroughValue = tiers => tiers === 0 ? 1 : PROGRESSION.breakthroughMultiplier * PROGRESSION.laterBreakthroughMultiplier ** (tiers - 1);

export function productionRate(level) {
    const early = Math.min(level, PROGRESSION.speedSoftCap) - 1;
    const late = Math.max(0, level - PROGRESSION.speedSoftCap);
    return PROGRESSION.baseProduction * PROGRESSION.earlySpeedGrowth ** early * PROGRESSION.lateSpeedGrowth ** late;
}

export function discoveryEffort(level, catalog) {
    const index = Math.max(0, catalog.findLastIndex(product => product.unlockLevel <= level));
    return 1 + index * PROGRESSION.discoveryEffort;
}

// Preserve the current product and the fraction toward its next discovery.
// This translates old value levels without granting or removing discoveries.
export function migrateProductLevel(level, oldCatalog, newCatalog) {
    const index = Math.max(0, oldCatalog.findLastIndex(product => product.unlockLevel <= level));
    const next = oldCatalog[index + 1];
    if (!next) return newCatalog[index].unlockLevel;
    const fraction = (level - oldCatalog[index].unlockLevel) / (next.unlockLevel - oldCatalog[index].unlockLevel);
    const current = newCatalog[index].unlockLevel;
    const gap = newCatalog[index + 1].unlockLevel - current;
    return current + Math.min(gap - 1, Math.floor(Math.max(0, fraction) * gap));
}
