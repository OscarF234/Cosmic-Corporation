// Fictional, forgiving tuning. Categories match the existing department IDs.
export const MARKET_RULES = {
    cycleSeconds: 4 * 60 * 60,
    trendAmplitude: .14,
    fluctuationAmplitude: .16,
    priceResponse: .12,
    eventChance: .36,
    forecastThreshold: .06,
};
export const marketProfiles = {
    montreal: { capacityPerSecond: 2, importRate: 0, categories: { fruit:1.2, meat:1.1, bakery:1.15, beverage:1, snack:1.1, footwear:.8, clothing:.85 } },
    'united-states': { capacityPerSecond: 3, importRate: .015, categories: { fruit:1.1, meat:1.2, bakery:1, beverage:1.15, snack:1.25, footwear:1, clothing:1.1 } },
    europe: { capacityPerSecond: 4, importRate: .025, categories: { fruit:1.5, meat:1.25, bakery:1.6, beverage:1.2, snack:1.3, footwear:1.1, clothing:1.2 } },
    africa: { capacityPerSecond: 4.8, importRate: .02, categories: { fruit:1.05, meat:1.1, bakery:1.2, beverage:1.4, snack:1.1, footwear:1.6, clothing:1.5 } },
};
export const marketEvents = [
    { id:'food-festival', name:'Food Festival', categories:['bakery','snack'], demand:1.3, price:1.06, duration:90*60, color:'#ffbe68' },
    { id:'fashion-boom', name:'Fashion Boom', categories:['clothing','footwear'], demand:1.3, price:1.08, duration:100*60, color:'#dca0ff' },
    { id:'supply-shortage', name:'Supply Shortage', categories:['fruit','meat'], demand:1.1, price:1.12, duration:75*60, color:'#ff977e' },
    { id:'economic-slowdown', name:'Economic Slowdown', categories:['fruit','meat','bakery','beverage','snack','footwear','clothing'], demand:.85, price:.98, duration:60*60, color:'#83b3f9' },
];
export const factoryProfiles = {
    'canada-hq': { name:'Canada HQ', theme:'Food & everyday goods', productionBonus:{ fruit:.1, meat:.1, bakery:.1, beverage:.1, snack:.1 }, operatingRate:.025 },
};
