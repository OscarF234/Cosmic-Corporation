import { departments } from "../game/data/departments.js";

export { departments };

export const departmentById = Object.fromEntries(departments.map((d => [ d.type, d ])));

export const RULES = {
    startingCash: 25,
    tick: 1,
    offlineSeconds: 8 * 3600,
    maxSpeed: 50,
    maxTransport: 50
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

export const planets = [ {
    id: "venus",
    name: "Venus",
    title: "Cloud gardens",
    system: "sol",
    x: 240,
    y: 190,
    radius: 61,
    cost: 0,
    factor: 1,
    trip: 6,
    kind: "garden",
    palette: [ "#65cda5", "#224c55", "#c2f0c6" ],
    accent: "#80e8b6",
    departments: [ "fruit", "bakery", "beverage" ],
    description: "Sunlit growing platforms above a sea of jade clouds."
}, {
    id: "mars",
    name: "Mars",
    title: "Frontier provisions",
    system: "sol",
    x: 860,
    y: 260,
    radius: 66,
    cost: 800,
    factor: 2,
    trip: 8,
    kind: "desert",
    palette: [ "#e59066", "#6f3948", "#ffd497" ],
    accent: "#ffb47d",
    departments: [ "meat", "snack", "beverage" ],
    description: "Warm industrial outposts supplying the next frontier."
}, {
    id: "europa",
    name: "Europa",
    title: "The orbital atelier",
    system: "sol",
    x: 800,
    y: 660,
    radius: 57,
    cost: 12e3,
    factor: 4,
    trip: 10,
    kind: "ice",
    palette: [ "#8abddc", "#3f477b", "#e0eafa" ],
    accent: "#abb9ff",
    departments: [ "footwear", "clothing", "bakery" ],
    description: "Precision workshops beneath ribbons of blue ice."
}, {
    id: "aurora",
    name: "Aurora",
    title: "Prismatic orchards",
    system: "asterion",
    x: 240,
    y: 190,
    radius: 68,
    cost: 3e5,
    factor: 12,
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
    cost: 9e5,
    factor: 18,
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
    cost: 25e5,
    factor: 25,
    trip: 14,
    kind: "ice",
    palette: [ "#7bbae0", "#344a76", "#bdf3e4" ],
    accent: "#8df1df",
    departments: [ "footwear", "clothing", "fruit" ],
    description: "Craftsmanship at the edge of the known corporate universe."
} ];

export const planetById = Object.fromEntries(planets.map((p => [ p.id, p ])));

export const research = [ {
    id: "production",
    name: "Precision Assembly",
    branch: "Manufacturing",
    icon: "gear",
    cost: 150,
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
    cost: 8e3,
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
    cost: 250,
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
    cost: 1500,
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
    cost: 500,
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
    cost: 4e3,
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
    cost: 3e4,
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
    cost: 25e4,
    requires: [ "infrastructure", "catalog" ],
    planets: 3,
    effects: {
        speed: 1.5
    },
    description: "Open Asterion Reach and three new worlds. Keep your entire corporation."
}, {
    id: "commerce",
    name: "Interstellar Commerce",
    branch: "Space Technology",
    icon: "galaxy",
    cost: 2e6,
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
    cost: 5e4,
    requires: [ "materials" ],
    galaxy: 1,
    effects: {
        production: 2
    },
    description: "A new-galaxy breakthrough: double production."
} ];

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
