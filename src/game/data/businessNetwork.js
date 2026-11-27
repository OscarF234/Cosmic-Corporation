// Fictional game parameters, not real-world shipping prices. Tune here.
export const networkLocations = [
    { id: 'canada-hq', name: 'Canada HQ', short: 'Canada', kind: 'factory', region: 'canada', continent: 'north-america', planet: 'earth', system: 'sol', lat: 43.65, lon: -79.38, x: 445, y: 330, owned: true, port: false },
    { id: 'montreal', name: 'Montréal', short: 'Home market', kind: 'market', region: 'canada', continent: 'north-america', planet: 'earth', system: 'sol', lat: 45.5, lon: -73.57, x: 540, y: 275, demand: .65, prices: 1, port: false },
    { id: 'halifax', name: 'Halifax', short: 'Atlantic hub', kind: 'hub', region: 'canada', continent: 'north-america', planet: 'earth', system: 'sol', lat: 44.65, lon: -63.57, x: 665, y: 335, cost: 180, port: true },
    { id: 'united-states', name: 'United States', short: 'New York market', kind: 'market', region: 'usa', continent: 'north-america', planet: 'earth', system: 'sol', lat: 40.71, lon: -74.01, x: 510, y: 445, demand: .8, prices: 1.15, port: true },
    { id: 'europe', name: 'Europe', short: 'Rotterdam market', kind: 'market', region: 'europe', continent: 'europe', planet: 'earth', system: 'sol', lat: 51.92, lon: 4.48, x: 1110, y: 300, demand: 1.1, prices: 1.5, port: true },
    { id: 'africa', name: 'Africa', short: 'Lagos market', kind: 'market', region: 'africa', continent: 'africa', planet: 'earth', system: 'sol', lat: 6.52, lon: 3.38, x: 1080, y: 630, demand: 1.3, prices: 1.65, port: true },
];
export const networkRegions = [
    { id: 'canada', name: 'Canada', x: 515, y: 300, planet: 'earth', system: 'sol' },
    { id: 'usa', name: 'United States', x: 510, y: 445, planet: 'earth', system: 'sol' },
    { id: 'europe', name: 'Europe', x: 1110, y: 300, planet: 'earth', system: 'sol' },
    { id: 'africa', name: 'Africa', x: 1080, y: 630, planet: 'earth', system: 'sol' },
];
export const transportTechnologies = {
    road: { name: 'Road freight', color: '#e9b95f', baseCost: 45, costPerKm: .065, unitKmCost: .000055, capacity: .8, kmPerSecond: 40, maxDistance: 5500 },
    sea: { name: 'Coastal freighter', color: '#59b8d1', baseCost: 170, costPerKm: .025, unitKmCost: .000025, capacity: 1.8, kmPerSecond: 130, portRequired: true },
    air: { name: 'Air cargo', color: '#be9be6', baseCost: 270, costPerKm: .045, unitKmCost: .00019, capacity: .7, kmPerSecond: 700 },
};
export const cargoProfiles = {
    fruit: { mass: .7, refrigerated: false, handling: 1.05 },
    meat: { mass: 1, refrigerated: true, handling: 1.2 },
    bakery: { mass: .6, refrigerated: false, handling: 1.1 },
    beverage: { mass: 1.6, refrigerated: false, handling: 1.05 },
    snack: { mass: .4, refrigerated: false, handling: 1 },
    footwear: { mass: .5, refrigerated: false, handling: 1 },
    clothing: { mass: .3, refrigerated: false, handling: 1 },
};
export const NETWORK_RULES = {
    tickSeconds: 1, productionPerLine: .24, storagePerLine: 70, demandBuffer: 18,
    startingFreightBudget: 30, recoveryFraction: 1, deliveryBucketSeconds: 5,
    baseServiceSeconds: 1.2, dispatchSpeedBonus: .1, extraScannerBonus: .08,
    cargoSpeedBonus: .04, liftSpeedBonus: .03, cargoStoragePerLevel: 10, liftStoragePerLevel: 5,
};
export const CURVATURE_PROPULSION = 'CURVATURE PROPULSION';
export function distanceKm(a, b) {
    const rad = v => v * Math.PI / 180, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h))));
}
