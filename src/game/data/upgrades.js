import { MAX_PRODUCT_LEVEL } from './products.js';

export const upgrades = [
    { id: 'product', name: 'Product level', description: 'Increase sale value and discover the next product.', cost: 8, startLevel: 1, maxLevel: MAX_PRODUCT_LEVEL },
    { id: 'servers', name: 'Processing speed', description: 'Collection takes 15% less time per level in every line.', cost: 40, maxLevel: 3 },
    { id: 'workers', name: 'New worker', description: 'Hire a second server to open another line at this stand.', cost: 120, maxLevel: 1 },
    { id: 'cashiers', name: 'Speedy scanners', description: 'Checkout takes 15% less time per level.', cost: 50, maxLevel: 3 }
];

// Gentle opening prices, gradually approaching the normal curve after level 20.
export function upgradeCost(upgrade, level) {
    if (upgrade.id === 'product') return 8 * level + 12 * Math.max(0, level - 20);
    return upgrade.cost * (level - (upgrade.startLevel ?? 0) + 1);
}
