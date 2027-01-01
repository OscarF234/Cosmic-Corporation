import {PLANETARY_PROFILES} from './planetaryProfiles.js';
// Balance and presentation data for recurring planetary logistics.
export const LOGISTICS = {
    version: 1, demandCycle: 4 * 3600, reassignmentSeconds: 300,
    maxShips: 400, maxShipLevel: 50, loadingSeconds: 1,
    demandBase: 24, demandLimit: 100000, requestQuantityCap: 2400,
    bonusSeconds: [3600, 5400, 7200], bonusStrength: [.2, .3, .4],
    // Prices use fixed progression anchors, never current cash or production.
    shipPriceLevelStep: 50, shipPriceUnits: 2,
    shipUpgradeLevelStep: 100, shipUpgradeUnits: 1,
    manufactureCashFraction: .25, unsupportedCargo: .8, harshEnvironment: .9
};

const raw = (department, product) => `product:${department}:${product}`;
const made = slug => `crafted:${slug}`;
export const SUPPLIES = {
    water: raw('beverage', 'bottled-water'),
    fertilizer: made('hydroponic-nutrients'), cooling: made('coolant-cell'),
    insulation: made('thermal-panels'), circuits: made('navigation-circuit'),
    filters: made('atmosphere-filter'), frames: made('cargo-frame'),
    fuel: made('plasma-fuel'), alloy: made('reinforced-alloy'),
    drive: made('curvature-core'), refrigeration: made('refrigeration-unit'),
    hull: made('freighter-hull')
};

export const ENVIRONMENTS = {
    garden: {name: 'Hydroponic biosphere', condition: 'Mineral-poor growing beds', challenge: 'Nutrients sustain harvest surges', cargo: 'dry', supplies: [SUPPLIES.fertilizer, SUPPLIES.water, SUPPLIES.filters], bonus: 'production', color: '#79e8a5'},
    desert: {name: 'Arid frontier', condition: 'Scarce surface water', challenge: 'Water and filtration deliveries improve output', cargo: 'dry', supplies: [SUPPLIES.water, SUPPLIES.filters, SUPPLIES.insulation], bonus: 'production', color: '#ffc075'},
    volcanic: {name: 'Volcanic foundry', condition: 'Persistent geothermal heat', challenge: 'Cooling and heat shielding improve freight handling', cargo: 'cold', supplies: [SUPPLIES.cooling, SUPPLIES.insulation, SUPPLIES.water], bonus: 'capacity', color: '#ff8b85'},
    ice: {name: 'Cryogenic frontier', condition: 'Deep-freeze cargo bays', challenge: 'Thermal equipment improves loading efficiency', cargo: 'cold', supplies: [SUPPLIES.insulation, SUPPLIES.cooling, SUPPLIES.fuel], bonus: 'capacity', color: '#90d9ff'},
    industrial: {name: 'Industrial hub', condition: 'Abrasive particulate atmosphere', challenge: 'Filters and alloys keep production efficient', cargo: 'heavy', supplies: [SUPPLIES.filters, SUPPLIES.alloy, SUPPLIES.frames], bonus: 'production', color: '#b0b7ff'},
    boutique: {name: 'Precision district', condition: 'Delicate high-value exports', challenge: 'Protected cargo and navigation equipment improve delivery', cargo: 'fragile', supplies: [SUPPLIES.circuits, SUPPLIES.frames, SUPPLIES.filters], bonus: 'capacity', color: '#e5a2ff'}
};

const identityByDepartment = {
    fruit:'garden', vegetable:'garden', plant:'garden', meat:'volcanic', bakery:'volcanic',
    clothing:'boutique', footwear:'boutique', cosmetic:'boutique', jewelry:'boutique', media:'boutique',
    frost:'ice', beverage:'desert', snack:'desert', outdoor:'desert',
    mineral:'volcanic', alchemy:'volcanic', aerospace:'industrial', robotic:'industrial'
};
export function planetIdentity(config) {
    const key = identityByDepartment[config.department] ?? (config.order % 2 ? 'industrial' : 'boutique');
    const base = ENVIRONMENTS[key],profile=PLANETARY_PROFILES[config.department]??{};
    return {...base,...profile,supplies:(profile.supplies??[]).map(id=>SUPPLIES[id]),key,specialization:config.title,
        // Different request quantities and seeded durations distinguish worlds
        // sharing a broad environmental family without separate bespoke logic.
        demandScale: 1 + config.order * .12,
        distanceChallenge: config.order >= 15 ? 'Curvature equipment required for new assignments' : config.order >= 6 ? 'Long-haul turnaround' : 'Regional freight'};
}

// Put the planet's usual supplies first, then expose the complete logistics
// crafting catalog. The same list governs controls, shipping and saved stock.
export function planetSupplyMaterials(config){
    return [...new Set([...planetIdentity(config).supplies,...Object.values(SUPPLIES)])];
}

export const SHIP_TYPES = {
    courier: {name:'Courier', cost:40, investmentLevel:25, capacity:1, speed:1, cargo:['dry','fragile'], equipment:[], materials:[]},
    tanker: {name:'Water tanker', cost:500, investmentLevel:700, capacity:2.8, speed:.85, cargo:['dry','liquid'], equipment:['water'], materials:[{id:SUPPLIES.frames,quantity:8},{id:SUPPLIES.filters,quantity:4}]},
    reefer: {name:'Cold-chain freighter', cost:900, investmentLevel:900, capacity:2.2, speed:1, cargo:['dry','cold'], equipment:['refrigeration'], materials:[{id:SUPPLIES.hull,quantity:4},{id:SUPPLIES.refrigeration,quantity:8}]},
    hauler: {name:'Heavy hauler', cost:1500, investmentLevel:1000, capacity:3.2, speed:.7, cargo:['dry','heavy','fragile'], equipment:['resistance'], materials:[{id:SUPPLIES.hull,quantity:8},{id:SUPPLIES.alloy,quantity:12}]},
    curvature: {name:'Curvature freighter', cost:5000, investmentLevel:1500, capacity:2.8, speed:2, cargo:['dry','cold','heavy','liquid','fragile'], equipment:['curvature','resistance','water','refrigeration'], research:'network-curvature', materials:[{id:SUPPLIES.hull,quantity:12},{id:SUPPLIES.drive,quantity:4},{id:SUPPLIES.fuel,quantity:12}]}
};
// Roles describe the existing hulls; prices, base holds and travel speeds stay
// on SHIP_TYPES. Supply cargo is classified by the actual material being moved.
export const SHIP_ROLES = {
    courier: {title:'Everyday deliveries', cargo:'Fruit, bakery goods, clothing and other dry or delicate products.', ability:'Small, versatile hold for ordinary export routes.'},
    tanker: {title:'Bulk liquids', cargo:'Water, coolant, fuel and bottled beverages.', ability:'Sealed tanks carry water supplies and give liquids a full-size hold.'},
    reefer: {title:'Cold-chain deliveries', cargo:'Meat, seafood, ice cream and frozen products.', ability:'Built-in refrigeration protects chilled and frozen cargo.'},
    hauler: {title:'Heavy industry', cargo:'Ore, furniture, vehicles, structural frames and alloys.', ability:'The largest base hold, with shielding for harsh loading environments.'},
    curvature: {title:'Interstellar freight', cargo:'All cargo categories, including distant star systems.', ability:'Built-in curvature drive, sealed tanks, refrigeration and shielding.'}
};
export const CARGO_NAMES = {dry:'Dry goods',fragile:'Delicate goods',liquid:'Liquids',cold:'Chilled / frozen goods',heavy:'Heavy cargo'};
export const SUPPLY_CARGO = {
    [SUPPLIES.water]:'liquid',[SUPPLIES.cooling]:'liquid',[SUPPLIES.fuel]:'liquid',
    [SUPPLIES.fertilizer]:'dry',[SUPPLIES.filters]:'dry',
    [SUPPLIES.insulation]:'heavy',[SUPPLIES.frames]:'heavy',[SUPPLIES.alloy]:'heavy',
    [SUPPLIES.hull]:'heavy',[SUPPLIES.refrigeration]:'heavy',
    [SUPPLIES.circuits]:'fragile',[SUPPLIES.drive]:'fragile'
};
export function shipCargoTypes(ship){
    const def=SHIP_TYPES[ship.type],cargo=new Set(def.cargo),equipment=new Set([...def.equipment,...(ship.equipment??[])]);
    if(equipment.has('water'))cargo.add('liquid');
    if(equipment.has('refrigeration'))cargo.add('cold');
    return [...cargo];
}
export const shipmentCargoType=(planet,mode,materialId)=>mode==='supply'
    ?SUPPLY_CARGO[materialId]??planetIdentity(planet).cargo:planetIdentity(planet).cargo;
export const SHIP_EQUIPMENT = {
    water: {name:'Sealed water tanks', investmentLevel:650, material:SUPPLIES.filters, quantity:4},
    refrigeration: {name:'Refrigerated hold', investmentLevel:850, material:SUPPLIES.refrigeration, quantity:4},
    resistance: {name:'Environmental shielding', investmentLevel:600, material:SUPPLIES.insulation, quantity:4},
    curvature: {name:'Curvature propulsion', investmentLevel:1250, material:SUPPLIES.drive, quantity:2, research:'network-curvature'}
};
