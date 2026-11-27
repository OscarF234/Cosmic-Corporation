// Tuning: early discoveries are quick; later fruit takes 100-200 more levels.
export const FRUIT_SALE_MULTIPLIER = 2;
export function productUnlockLevel(index) {
    const opening = [1, 5, 10, 20, 30, 50, 100, 150, 200, 250];
    if (index < opening.length) return opening[index];
    if (index < 20) return 250 + (index - 9) * 100;
    if (index < 35) return 1250 + (index - 19) * 150;
    return 3500 + (index - 34) * 200;
}
export function levelsToNextFruit(index) {
    return productUnlockLevel(index + 1) - productUnlockLevel(index);
}

// Edit each description here. Reordering this list changes the unlock order.
// shape/color control the simple placeholder art in the shop and fruit collection.
export const fruits = [
    { name: 'Apple', description: 'Small beginnings. Big crunch.', shape: 'apple', color: '#ed7168' },
    { name: 'Banana', description: 'Naturally packaged for a busy business.', shape: 'banana', color: '#f5ce61' },
    { name: 'Orange', description: 'A little sunshine in every sale.', shape: 'orange', color: '#f6a052' },
    { name: 'Strawberry', description: 'Tiny seeds. Very big ambitions.', shape: 'strawberry', color: '#ef7184' },
    { name: 'Blueberry', description: 'Small enough to underestimate. Tasty enough to regret it.', shape: 'berry', color: '#7897d6' },
    { name: 'Watermelon', description: 'A refreshing addition to the balance sheet.', shape: 'melon', color: '#ef7b88' },
    { name: 'Pineapple', description: 'Dressed for business. Slightly prickly in meetings.', shape: 'pineapple', color: '#edc76b' },
    { name: 'Mango', description: 'A tropical vacation with a price tag.', shape: 'mango', color: '#f5b65c' },
    { name: 'Cherry', description: 'Good things arrive in pairs.', shape: 'cherry', color: '#d8667e' },
    { name: 'Peach', description: 'Soft, sweet, and surprisingly good for business.', shape: 'peach', color: '#f4a28d' },
    { name: 'Kiwi', description: 'A tiny green surprise inside a fuzzy coat.', shape: 'kiwi', color: '#a4cb74' },
    { name: 'Grape', description: 'A bunch of excellent little investments.', shape: 'grape', color: '#a48bd0' },
    { name: 'Dragon Fruit', description: 'No dragons were consulted during production.', shape: 'dragon', color: '#ed8cba' },
    { name: 'Pomegranate', description: 'Hundreds of tiny reasons to come back.', shape: 'pomegranate', color: '#d66c81' },
    { name: 'Starfruit', description: 'Five points for presentation.', shape: 'star', color: '#e6ce68' },
    { name: 'Passion Fruit', description: 'Extremely enthusiastic about being delicious.', shape: 'passion', color: '#b68bc8' },
    { name: 'Lychee', description: 'A sweet secret in a bumpy little jacket.', shape: 'lychee', color: '#ecb1b8' },
    { name: 'Durian', description: 'Bold flavor. Even bolder first impression.', shape: 'durian', color: '#b6c879' },
    { name: 'Golden Apple', description: 'The accountant says it counts as produce.', shape: 'apple', color: '#edc76b', sparkle: true },
    { name: 'Ruby Cherry', description: 'Precious little gems from the produce aisle.', shape: 'cherry', color: '#d9577a', sparkle: true },
    { name: 'Crystal Grape', description: 'Clear evidence of excellent taste.', shape: 'grape', color: '#9ed5dd', sparkle: true },
    { name: 'Rainbow Melon', description: 'Every slice has a brighter outlook.', shape: 'melon', color: '#c7a0e2', sparkle: true },
    { name: 'Frostberry', description: 'Always cool, even during inventory checks.', shape: 'berry', color: '#9dd9eb', sparkle: true },
    { name: 'Honey Peach', description: 'Sweet enough to improve any meeting.', shape: 'peach', color: '#edc476', sparkle: true },
    { name: 'Moonberry', description: 'Best enjoyed under very ambitious lighting.', shape: 'berry', color: '#b6b3e7', sparkle: true },
    { name: 'Sunfruit', description: 'Grown on the bright side of business.', shape: 'orange', color: '#f4cd6a', sparkle: true },
    { name: 'Silver Pear', description: 'An elegant addition to your fruit portfolio.', shape: 'pear', color: '#b9d0d5', sparkle: true },
    { name: 'Giant Strawberry', description: 'The same little seeds. A much larger problem for baskets.', shape: 'strawberry', color: '#ef7985', sparkle: true },
    { name: 'Emerald Kiwi', description: 'Green on the inside. Profitable on paper.', shape: 'kiwi', color: '#6cc7a2', sparkle: true },
    { name: 'Royal Pineapple', description: 'A crown comes included.', shape: 'pineapple', color: '#d7aeeb', sparkle: true },
    { name: 'Electric Lemon', description: 'A very zesty source of energy.', shape: 'lemon', color: '#f5df69', sparkle: true },
    { name: 'Bubblegum Grape', description: 'Please resist sticking it under the counter.', shape: 'grape', color: '#e9a4d2', sparkle: true },
    { name: 'Glowing Raspberry', description: 'Find your midnight snack without a lamp.', shape: 'berry', color: '#eb80b3', sparkle: true },
    { name: 'Cotton Candy Melon', description: 'Fluffy dreams. Surprisingly firm rind.', shape: 'melon', color: '#ecb3dd', sparkle: true },
    { name: 'Jelly Orange', description: 'Wobbles confidently into the premium range.', shape: 'orange', color: '#f5ae76', sparkle: true },
    { name: 'Cloudberry', description: 'Light, sweet, and occasionally above the shelf.', shape: 'berry', color: '#c5dce9', sparkle: true },
    { name: 'Mystery Mango', description: 'The flavor department is still investigating.', shape: 'mango', color: '#bb9cdc', sparkle: true },
    { name: 'Prism Apple', description: 'A different angle on the original crunch.', shape: 'apple', color: '#9dcfc6', sparkle: true },
    { name: 'Sparkling Peach', description: 'A little celebration in every bite.', shape: 'peach', color: '#f4b6b0', sparkle: true },
    { name: 'Midnight Plum', description: 'Late-night luxury from the orchard.', shape: 'peach', color: '#8f83bc', sparkle: true },
    { name: 'Floating Banana', description: 'Gravity is an optional business expense.', shape: 'banana', color: '#e9d68d', sparkle: true },
    { name: 'Starlight Strawberry', description: 'Picked fresh from the night sky.', shape: 'strawberry', color: '#c2a6e4', sparkle: true },
    { name: 'Phoenix Peach', description: 'A fresh start with an excellent aftertaste.', shape: 'peach', color: '#f39c70', sparkle: true },
    { name: 'Aurora Berry', description: 'Northern lights. Pocket-sized portions.', shape: 'berry', color: '#91d4c0', sparkle: true },
    { name: 'Crystal Dragon Fruit', description: 'Handle with care. Admire with enthusiasm.', shape: 'dragon', color: '#b3c8ec', sparkle: true },
    { name: 'Lunar Lychee', description: 'One small bite for a customer.', shape: 'lychee', color: '#d8d5ed', sparkle: true },
    { name: 'Meteor Melon', description: 'Arrives fresh. Occasionally at high speed.', shape: 'melon', color: '#edaa86', sparkle: true },
    { name: 'Enchanted Fig', description: 'The magic is included in the listed price.', shape: 'pear', color: '#bb91c8', sparkle: true },
    { name: 'Dreamfruit', description: 'The snack you have been daydreaming about.', shape: 'star', color: '#c8b5ed', sparkle: true },
    { name: 'Celestial Cherry', description: 'The universe has excellent taste.', shape: 'cherry', color: '#a2b6eb', sparkle: true }
].map((fruit, index) => {
    const unlockLevel = productUnlockLevel(index);
    return {
        ...fruit,
        id: fruit.name.toLowerCase().replaceAll(' ', '-'),
        unlockLevel,
        multiplier: FRUIT_SALE_MULTIPLIER ** index
    };
});

export const MAX_PRODUCT_LEVEL = fruits.at(-1).unlockLevel;

export function productAtLevel(level, catalog = fruits) {
    const safeLevel = Math.max(1, Math.min(catalog.at(-1).unlockLevel, Math.floor(level)));
    const index = catalog.findLastIndex(product => product.unlockLevel <= safeLevel);
    // Discoveries multiply the previous sale value exactly; other levels add value.
    // Subtracting the discovery levels keeps their ordinary +2 from being applied twice.
    return { ...catalog[index], price: (5 + (safeLevel - 1 - index) * 2) * catalog[index].multiplier };
}

export function fruitProgress(level, catalog = fruits) {
    const current = productAtLevel(level, catalog);
    const index = catalog.findIndex(product => product.id === current.id);
    const next = catalog[index + 1] ?? null;
    return {
        current, next,
        fraction: next ? Math.max(0, Math.min(1, (level - current.unlockLevel) / (next.unlockLevel - current.unlockLevel))) : 1
    };
}
