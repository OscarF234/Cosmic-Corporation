import { fruits } from './products.js';
import { meats } from './meats.js';
import { bakery } from './bakery.js';
import { beverages } from './beverages.js';
import { snacks } from './snacks.js';
import { footwear } from './footwear.js';
import { clothing } from './clothing.js';
import { meatStallBuild } from './builds.js';

// Build order and identity; simulation, shop consoles and rendering reuse this list.
export const departments = [
    { type: 'fruit', id: 'apple', name: 'Fresh Picks', catalog: fruits, cost: 0, saleMultiplier: 1, icon: 'fruit-stall', accent: 0x8dd17a },
    { type: 'meat', id: 'meat', catalog: meats, ...meatStallBuild, name: 'Primal Cuts', icon: 'meat-stall', accent: 0xec8990 },
    { type: 'bakery', id: 'bakery', name: 'Golden Crust', catalog: bakery, cost: 500, saleMultiplier: 4, icon: 'bakery-stall', accent: 0xeabd70 },
    { type: 'beverage', id: 'beverage', name: 'Cosmic Sips', catalog: beverages, cost: 2000, saleMultiplier: 8, icon: 'beverage-stall', accent: 0x83cce5 },
    { type: 'snack', id: 'snack', name: 'Crunch Central', catalog: snacks, cost: 8000, saleMultiplier: 16, icon: 'snack-stall', accent: 0xeeb07c },
    { type: 'footwear', id: 'footwear', name: 'Sole Society', catalog: footwear, cost: 32000, saleMultiplier: 32, icon: 'footwear-stall', accent: 0xbba6e8 },
    { type: 'clothing', id: 'clothing', name: 'Aesthetic Attires', catalog: clothing, cost: 128000, saleMultiplier: 64, icon: 'clothing-stall', accent: 0xe7a8ce }
];
