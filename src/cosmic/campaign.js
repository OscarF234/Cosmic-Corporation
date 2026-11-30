// A short sequence of product-led goals. These are capability gates, not timers.
import { planets, departmentById } from './data.js';
import { ECONOMY } from './economyConfig.js';

// Rotating short returns plus a less frequent visit to the founding industries.
// Targets are product thresholds, so each return ends in a meaningful discovery.
export const returnPreparations = Object.fromEntries(planets.slice(2).map(world => {
    const index=world.order,tuning=ECONOMY.returns;
    const target=(planet,product,anchor=false)=>{
        const catalog=departmentById[planet.department].catalog;
        const entry=catalog[Math.min(catalog.length-2,product)];
        return {planet:planet.id,department:planet.department,level:entry.unlockLevel,
            product:entry.id,return:true,anchor,afterPlanet:planets[index-1].id,
            questId:`return:${world.id}:${planet.id}`};
    };
    const recent=planets[index-tuning.recentLookback];
    const requirements=[target(recent,tuning.recentProduct
        +Math.floor(index/ECONOMY.expansion.worldsPerSystem)*tuning.productStepPerSystem)];
    if(index>=tuning.firstAnchorFrontier&&(index-tuning.firstAnchorFrontier)%tuning.anchorEvery===0) {
        const anchor=planets[Math.floor((index-tuning.firstAnchorFrontier)/tuning.anchorEvery)];
        requirements.push(target(anchor,tuning.anchorProduct
            +Math.floor(index/ECONOMY.expansion.worldsPerSystem)*tuning.anchorProductStep,true));
    }
    return [world.id,requirements];
}));

export const planetPreparations = Object.fromEntries(planets.slice(1).map((world, index) => {
    const previous = planets[index];
    const level=index===0?ECONOMY.expansion.firstPlanetLevel:ECONOMY.expansion.previousLevel
        + Math.floor((index+1)/ECONOMY.expansion.worldsPerSystem)*ECONOMY.expansion.levelStepPerSystem;
    return [world.id, [...(returnPreparations[world.id]??[]),
        { planet: previous.id, department: previous.department, level }]];
}));
// A planet opens its only department. There are no department purchase gates.
export const departmentPreparations = {};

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
