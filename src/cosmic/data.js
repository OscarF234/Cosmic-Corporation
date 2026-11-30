import { departments as factoryDepartments } from "../game/data/departments.js";
import { frostDepartment } from "../game/data/frost.js";
import { toyDepartment } from "../game/data/toys.js";
import { PROGRESSION, progressionCatalog, previousProgressionCatalog } from "./progression.js";
import { newIndustries } from "./industryCatalogs.js";
import { ECONOMY } from "./economyConfig.js";
import {RESEARCH_LAYOUT} from './researchBalance.js';
import {researchExtensions} from './researchExtensions.js';

// Keep archived catalogs unchanged; only the active game uses the shorter curve.
export const legacyDepartmentById = Object.fromEntries(factoryDepartments.map(d => [d.type, d]));
export const previousDepartmentById = Object.fromEntries([...factoryDepartments, frostDepartment, toyDepartment].map(d => [d.type, { ...d, catalog: previousProgressionCatalog(d.catalog) }]));
export const departments = [...factoryDepartments, frostDepartment, toyDepartment, ...newIndustries].map(d => ({
    ...d, saleMultiplier: 1, catalog: progressionCatalog(d.catalog)
}));

export const departmentById = Object.fromEntries(departments.map((d => [ d.type, d ])));

export const RULES = {
    startingCash: 25,
    tick: 1,
    offlineSeconds: ECONOMY.offline.maximumSeconds,
    maxSpeed: ECONOMY.maxEfficiency,
    maxTransport: ECONOMY.maxFleet,
    maxEngine: 200
};

export const headquarters = {
    id: "earth",
    name: "Earth",
    x: 550,
    y: 390,
    radius: 86,
    palette: [ "#3d9dcb", "#0e3457", "#83dcda" ],
    kind: "earth"
};

export const systems = [ {
    id: "sol",
    name: "Home system",
    subtitle: "SOL / EARTH HEADQUARTERS"
}, {
    id: "asterion",
    name: "Asterion Reach",
    subtitle: "INTERSTELLAR / EARTH UPLINK",
    research: "curvature"
} ];

export const legacyPlanets = [ {
    id: "venus",
    name: "Venus",
    title: "Cloud gardens & couture",
    system: "sol",
    x: 240,
    y: 190,
    radius: 61,
    cost: PROGRESSION.worldCosts.venus,
    factor: PROGRESSION.worldValues.venus,
    trip: 6,
    kind: "garden",
    palette: [ "#65cda5", "#224c55", "#c2f0c6" ],
    accent: "#80e8b6",
    departments: [ "fruit", "bakery", "clothing" ],
    description: "Fresh produce, warm ovens and ambitious fashion above a sea of jade clouds."
}, {
    id: "mars",
    name: "Mars",
    title: "Frontier provisions",
    system: "sol",
    x: 860,
    y: 260,
    radius: 66,
    cost: PROGRESSION.worldCosts.mars,
    factor: PROGRESSION.worldValues.mars,
    trip: 8,
    kind: "desert",
    palette: [ "#e59066", "#6f3948", "#ffd497" ],
    accent: "#ffb47d",
    departments: [ "meat", "footwear", "snack" ],
    description: "Warm industrial outposts supplying the next frontier."
}, {
    id: "europa",
    name: "Europa",
    title: "Frozen fun frontier",
    system: "sol",
    x: 800,
    y: 660,
    radius: 57,
    cost: PROGRESSION.worldCosts.europa,
    factor: PROGRESSION.worldValues.europa,
    trip: 10,
    kind: "ice",
    palette: [ "#8abddc", "#3f477b", "#e0eafa" ],
    accent: "#abb9ff",
    departments: [ "beverage", "frost", "toy" ],
    description: "Cosmic drinks, frozen discoveries and imaginative toys beneath ribbons of blue ice."
}, {
    id: "aurora",
    name: "Aurora",
    title: "Prismatic orchards",
    system: "asterion",
    x: 240,
    y: 190,
    radius: 68,
    cost: PROGRESSION.worldCosts.aurora,
    factor: PROGRESSION.worldValues.aurora,
    trip: 10,
    kind: "garden",
    palette: [ "#9b8ae0", "#413c76", "#c9f3cf" ],
    accent: "#c4a9ff",
    departments: [ "fruit", "bakery", "snack" ],
    description: "Impossible skies. Exceptionally possible margins."
}, {
    id: "cinder",
    name: "Cinder",
    title: "Stellar refineries",
    system: "asterion",
    x: 860,
    y: 260,
    radius: 64,
    cost: PROGRESSION.worldCosts.cinder,
    factor: PROGRESSION.worldValues.cinder,
    trip: 12,
    kind: "desert",
    palette: [ "#cb788c", "#493253", "#ffbd89" ],
    accent: "#ff9bc4",
    departments: [ "meat", "beverage", "snack" ],
    description: "A distant world with an appetite for ambitious products."
}, {
    id: "elysium",
    name: "Elysium",
    title: "Celestial collection",
    system: "asterion",
    x: 800,
    y: 660,
    radius: 60,
    cost: PROGRESSION.worldCosts.elysium,
    factor: PROGRESSION.worldValues.elysium,
    trip: 14,
    kind: "ice",
    palette: [ "#7bbae0", "#344a76", "#bdf3e4" ],
    accent: "#8df1df",
    departments: [ "footwear", "clothing", "fruit" ],
    description: "Craftsmanship at the edge of the known corporate universe."
} ];

// IDs remain stable save keys; display names and industry identity are configurable.
export const industryWorlds = [
    { id: 'venus', name: 'Verdara', department: 'fruit', template: 0 },
    { id: 'aurora', name: 'Hearthwyn', department: 'bakery', template: 3 },
    { id: 'cinder', name: 'Silkora', department: 'clothing', template: 4 },
    { id: 'mars', name: 'Emberfall', department: 'meat', template: 1 },
    { id: 'solara', name: 'Stridion', department: 'footwear', template: 3 },
    { id: 'elysium', name: 'Crispora', department: 'snack', template: 5 },
    { id: 'europa', name: 'Siporia', department: 'beverage', template: 2 },
    { id: 'glacia', name: 'Glacielle', department: 'frost', template: 2 },
    { id: 'ludara', name: 'Ludara', department: 'toy', template: 3 },
    ...newIndustries.map((department,index) => ({ id: department.type, name: department.planet, department: department.type, template: index % 6 }))
];

for (const [id,name] of [
    ['lyrion','Lyrion Vale'],['viridian','Viridian Reach'],['hearth','Hearthlight'],
    ['nexus','Nexus Expanse'],['auric','Auric Crown'],['wayfarer','Wayfarer Fields'],
    ['arcana','Arcana Drift'],['infinity','Infinity Verge']
]) systems.push({id,name,subtitle:'DEEP SPACE / EARTH UPLINK',research:'curvature'});

export const planets = industryWorlds.map((world, index) => ({
    ...legacyPlanets[world.template], ...world,
    order: index, system: world.system ?? systems[Math.floor(index / ECONOMY.expansion.worldsPerSystem)].id,
    title: departmentById[world.department].name,
    description: `${world.name} specializes in ${departmentById[world.department].name}.`,
    departments: [world.department],
    cost: world.cost ?? ECONOMY.earlyGame.unlockCosts[world.id] ?? (index === 0 ? 0 : index===1?ECONOMY.expansion.firstPlanetCost:Math.round(ECONOMY.expansion.baseCost * ECONOMY.expansion.costGrowth ** (index - 1)
        * ECONOMY.expansion.systemCostGrowth ** Math.floor(index/ECONOMY.expansion.worldsPerSystem))),
    factor: world.factor ?? ECONOMY.expansion.valueGrowth ** index,
    milestoneOffset: world.milestoneOffset ?? ECONOMY.milestoneOffsets[index % ECONOMY.milestoneOffsets.length],
    // The orbit's distance from Earth determines both legs of the freight route.
    routeDistance: 220 + index * 185
}));

export const planetById = Object.fromEntries(planets.map(p => [p.id, p]));
export const homePlanetByDepartment = Object.fromEntries(planets.map(p => [p.department, p]));

export const research = [ {
    id: "production",
    name: "Precision Assembly",
    branch: "Manufacturing",
    icon: "gear",
    cost: PROGRESSION.researchCosts.production,
    requires: [],
    effects: {
        production: 1.3
    },
    description: "All departments produce 30% faster."
}, {
    id: "materials",
    name: "Advanced Materials",
    branch: "Manufacturing",
    icon: "crystal",
    cost: PROGRESSION.researchCosts.materials,
    requires: [ "production" ],
    effects: {
        value: 1.6
    },
    description: "Every new unit is worth 60% more."
}, {
    id: "capacity",
    name: "Expanded Cargo Bays",
    branch: "Logistics",
    icon: "cargo",
    cost: PROGRESSION.researchCosts.capacity,
    requires: [],
    effects: {
        capacity: 1.8
    },
    description: "Ships carry 80% more. Stock clears faster."
}, {
    id: "drives",
    name: "Ion Drives",
    branch: "Logistics",
    icon: "ship",
    cost: PROGRESSION.researchCosts.drives,
    requires: [ "capacity" ],
    effects: {
        speed: 1.5
    },
    description: "Faster arrivals on every automatic export lane."
}, {
    id: "charter",
    name: "Corporate Charter",
    branch: "Business",
    icon: "chart",
    cost: PROGRESSION.researchCosts.charter,
    requires: [],
    effects: {
        value: 1.2
    },
    description: "A permanent 20% product-value advantage."
}, {
    id: "catalog",
    name: "Catalog Intelligence",
    branch: "Business",
    icon: "catalog",
    cost: PROGRESSION.researchCosts.catalog,
    requires: [ "charter" ],
    effects: {
        cost: .8
    },
    description: "Product value upgrades cost 20% less."
}, {
    id: "infrastructure",
    name: "Orbital Infrastructure",
    branch: "Space Technology",
    icon: "orbit",
    cost: PROGRESSION.researchCosts.infrastructure,
    requires: [ "materials", "drives" ],
    effects: {
        capacity: 2
    },
    description: "Double cargo capacity. Prepare interstellar freight."
}, {
    id: "curvature",
    name: "CURVATURE PROPULSION",
    branch: "Space Technology",
    icon: "warp",
    cost: PROGRESSION.researchCosts.curvature,
    requires: [ "infrastructure", "catalog" ],
    planets: 3,
    effects: {
        speed: 1.5
    },
    description: "Open the interstellar systems and their specialized industries. Keep your entire corporation."
}, {
    id: "commerce",
    name: "Interstellar Commerce",
    branch: "Space Technology",
    icon: "galaxy",
    cost: PROGRESSION.researchCosts.commerce,
    requires: [ "curvature" ],
    effects: {
        value: 2
    },
    description: "Double product value. Establish the galaxy-prestige charter."
}, {
    id: "exotic",
    name: "Exotic Matter",
    branch: "Manufacturing",
    icon: "crystal",
    cost: PROGRESSION.researchCosts.exotic,
    requires: [ "materials" ],
    galaxy: 1,
    effects: {
        production: 2
    },
    description: "A new-galaxy breakthrough: double production."
} ].concat(researchExtensions).map(tech=>({...tech,cost:PROGRESSION.researchCosts[tech.id],...RESEARCH_LAYOUT[tech.id],
    planets:ECONOMY.researchWorldRequirements[tech.id]??tech.planets}));

// Stable ordering for saves/tooling; only explicit prerequisite edges gate buys.
research.sort((a,b)=>a.row-b.row||a.column-b.column);
export const researchById = Object.fromEntries(research.map((r => [ r.id, r ])));

export const galaxyThemes = [ {
    name: "Orion Spur",
    color: "#4e8ea1",
    secondary: "#59549d"
}, {
    name: "The Violet Expanse",
    color: "#8c5da6",
    secondary: "#3559a2"
} ];
