// A short sequence of product-led goals. These are capability gates, not timers.
export const planetPreparations = {
    mars: [
        { planet: 'venus', department: 'fruit', level: 100 },
        { planet: 'venus', department: 'bakery', level: 75 },
        { planet: 'venus', fleet: 5 }
    ],
    europa: [
        { planet: 'mars', department: 'meat', level: 300 },
        { planet: 'mars', department: 'snack', level: 150 },
        { planet: 'venus', department: 'bakery', level: 675 },
        { planet: 'venus', department: 'bakery', mastery: 3 },
        { planet: 'venus', department: 'clothing', level: 75 },
        { planet: 'mars', fleet: 10 }
    ],
    aurora: [
        { planet: 'europa', department: 'beverage', level: 150 },
        { planet: 'europa', department: 'frost', level: 150 },
        { planet: 'europa', department: 'toy', level: 250 },
        { planet: 'europa', fleet: 15 }
    ],
    cinder: [
        { planet: 'aurora', department: 'fruit', level: 300 },
        { planet: 'aurora', department: 'bakery', level: 300 },
        { planet: 'aurora', department: 'snack', level: 150 },
        { planet: 'aurora', fleet: 18 }
    ],
    elysium: [
        { planet: 'cinder', department: 'meat', level: 675 },
        { planet: 'cinder', department: 'beverage', level: 300 },
        { planet: 'cinder', department: 'snack', level: 300 },
        { planet: 'cinder', fleet: 22 }
    ]
};

export const departmentPreparations = {
    'venus:bakery': [{ planet: 'venus', department: 'fruit', level: 25 }],
    'venus:clothing': [{ planet: 'venus', department: 'bakery', level: 100 }, { planet: 'venus', department: 'fruit', level: 150 }],
    'mars:footwear': [{ planet: 'mars', department: 'meat', level: 50 }],
    'mars:snack': [{ planet: 'mars', department: 'meat', level: 75 }, { planet: 'mars', department: 'footwear', level: 25 }],
    'europa:frost': [{ planet: 'europa', department: 'beverage', level: 50 }],
    'europa:toy': [{ planet: 'europa', department: 'frost', level: 75 }, { planet: 'europa', department: 'beverage', level: 100 }]
};

// Staggered first breakthroughs give different departments their time to shine.
export const breakthroughTracks = {
    fruit: { first: 6, names: ['Orchard renewal', 'Exotic cultivation', 'Crystal grafting', 'Lunar harvest'] },
    bakery: { first: 4, names: ['Artisan ovens', 'Pastry workshop', 'Celebration kitchen', 'Enchanted recipes'] },
    clothing: { first: 3, names: ['Tailoring studio', 'Designer collection', 'Runway revival', 'Celestial fabrics'] },
    meat: { first: 4, names: ['Prime selection', 'Smokehouse craft', 'Legendary cuts', 'Stellar provisions'] },
    footwear: { first: 6, names: ['Precision soles', 'Performance workshop', 'Signature footwear', 'Cosmic craftsmanship'] },
    snack: { first: 3, names: ['Crunch lab', 'Signature seasoning', 'Gourmet snacks', 'Quantum crunchworks'] },
    beverage: { first: 4, names: ['Blending studio', 'Signature brews', 'Reserve collection', 'Stellar infusions'] },
    frost: { first: 6, names: ['Sundae workshop', 'Artisan freezing', 'Glacial kitchen', 'Aurora recipes'] },
    toy: { first: 8, names: ['Imagination workshop', 'Robotics lab', 'Enchanted playroom', 'Cosmic inventors'] }
};

export const breakthroughIndex = (department, tier) => breakthroughTracks[department].first + tier * 5;
export const maxBreakthroughs = (department, length = 50) => Math.max(0, Math.ceil((length - breakthroughTracks[department].first) / 5));
