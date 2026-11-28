import { productUnlockLevel, FRUIT_SALE_MULTIPLIER } from './products.js';

// Frost & Freeze on Europa. The active game applies its discovery curve separately.
// Simple colored silhouettes are placeholders until the art agent supplies assets.
export const frost = [
    ['Ice Cubes', 'Europa supplies the chill. We supply the tray.', 'cubes', '#b9e9fa'],
    ['Vanilla Ice Cream', 'A scoop of very cool beginnings.', 'scoop', '#fff0c9'],
    ['Strawberry Popsicle', 'Summer flavor. Europa temperature.', 'popsicle', '#ee8cab'],
    ['Frozen Peas', 'Tiny green assets, perfectly preserved.', 'peas', '#9fcf83'],
    ['Ice Cream Sandwich', 'The coolest meeting between two cookies.', 'sandwich', '#af8973'],
    ['Frozen French Fries', 'A golden opportunity waiting for an oven.', 'fries', '#ebcc85'],
    ['Chocolate Sundae', 'An excellent reason to order another spoon.', 'sundae', '#ae806c'],
    ['Frozen Pizza', 'Round-the-clock comfort in a round package.', 'pizza', '#dfad78'],
    ['Rainbow Slushie', 'A whole spectrum of brain-freeze potential.', 'slushie', '#c4a0e8'],
    ['Neapolitan Ice Cream', 'Three departments of flavor. One carton.', 'scoop', '#eab6bd'],
    ['Mochi Ice Cream', 'Small, soft and extremely well chilled.', 'mochi', '#e1c8e9'],
    ['Mango Sorbet', 'A tropical holiday beneath the ice.', 'sorbet', '#f4c36f'],
    ['Frozen Yogurt Parfait', 'Layers of carefully planned deliciousness.', 'parfait', '#efd6e7'],
    ['Chocolate-Dipped Ice Cream Bar', 'An excellent investment in a chocolate shell.', 'bar', '#a97c72'],
    ['Frozen Dumplings', 'Little parcels with delicious potential.', 'dumplings', '#e9d6b8'],
    ['Rolled Ice Cream', 'A sweet idea with a smooth rollout.', 'rolls', '#eec4d6'],
    ['Gelato Trio', 'Three scoops make a convincing proposal.', 'scoop', '#cbd8b0'],
    ['Frozen Cheesecake', 'Rich returns from the cold-storage division.', 'cake', '#efdbb1'],
    ['Baked Alaska', 'Warm introductions. An ice-cold centre.', 'cake', '#efc891'],
    ['Ice Cream Cake', 'The celebration has entered cold storage.', 'cake', '#e9b6cd'],
    ['Crystal Snow Cone', 'Clearly a refreshing discovery.', 'cone', '#b2e3ef'],
    ['Dragon Fruit Sorbet', 'Bright pink. Impressively frost resistant.', 'sorbet', '#eb99cd'],
    ['Golden Gelato', 'The freezer has discovered precious scoops.', 'scoop', '#efd081'],
    ['Midnight Berry Parfait', 'A late-night meeting of excellent berries.', 'parfait', '#a79bd3'],
    ['Frostfire Popsicle', 'A little spark in a very cool package.', 'popsicle', '#e8a2b8'],
    ['Sapphire Ice Cream', 'A jewel of the frozen aisle.', 'scoop', '#8caeea'],
    ['Arctic Blossom Mochi', 'A tiny flower from a very long winter.', 'mochi', '#e3c4e9'],
    ['Enchanted Snowflake Cookie', 'Six points for magical presentation.', 'cookie', '#d1e7f4'],
    ['Glacial Honeycomb Sundae', 'Sweetness moves faster than the glacier.', 'sundae', '#e6cc89'],
    ['Frozen Dragon Egg', 'Keep refrigerated. Especially before hatching.', 'egg', '#9acdc9'],
    ["Yeti's Ice Cream", 'An enormous scoop from a mysterious customer.', 'scoop', '#d4e6f1'],
    ['Frost Phoenix Sorbet', 'A fresh start with a frosty finish.', 'sorbet', '#c3b0ec'],
    ['Aurora Snow Globe', 'The northern lights, served under glass.', 'globe', '#9edfd4'],
    ['Glacier Dragon Popsicle', 'The dragon approved the extra-large stick.', 'popsicle', '#9ebce3'],
    ['Frozen Mooncake', 'A small slice of a very cool moon.', 'cake', '#e7cfaa'],
    ['Leviathan Ice Pearl', 'A rare find from beneath the frozen ocean.', 'pearl', '#bedfee'],
    ['Eternal Winter Parfait', 'Seasonal availability: always.', 'parfait', '#c2cbe9'],
    ['Cryogenic Crystal Sundae', 'Cold storage has become an art form.', 'sundae', '#a8dce7'],
    ['Celestial Frost Lotus', 'A frozen blossom with astronomical appeal.', 'lotus', '#d0bbea'],
    ["Titan's Frozen Feast", 'Please bring a considerably larger spoon.', 'feast', '#b8d6e5'],
    ['Stardust Gelato', 'Every scoop contains a little night sky.', 'scoop', '#cac4ed'],
    ['Nebula Ice Cream', 'A colorful cloud with excellent consistency.', 'scoop', '#c1a4e5'],
    ['Comet Core Popsicle', 'A frozen centre with a spectacular entrance.', 'popsicle', '#9adfe6'],
    ['Black Hole Sorbet', 'All spoons eventually lead here.', 'sorbet', '#9589bd'],
    ['Supernova Ice Cake', 'A celebration on a stellar scale.', 'cake', '#edb4d3'],
    ['Antimatter Snow Cone', 'The cone is carefully labelled.', 'cone', '#baace8'],
    ['Quantum Frost Crystal', 'Both frozen and delicious when observed.', 'crystal', '#a7e0df'],
    ['Absolute Zero Sundae', 'The coldest item on a very competitive menu.', 'sundae', '#c3eafa'],
    ['Frozen Singularity', 'An entire dessert universe in one small scoop.', 'globe', '#9b98d5'],
    ['Eternal Cosmos Parfait', 'The universe saved something sweet for last.', 'parfait', '#c1b2ed']
].map(([name, description, shape, color], index) => ({
    id: name.toLowerCase().replaceAll("'", '').replaceAll(' ', '-'),
    name, description, shape, color, category: 'frost', sparkle: index >= 20,
    unlockLevel: productUnlockLevel(index), multiplier: FRUIT_SALE_MULTIPLIER ** index
}));

export const frostDepartment = {
    type: 'frost', id: 'frost', name: 'Frost & Freeze', catalog: frost,
    cost: 3600, saleMultiplier: 16, icon: 'frost-stall', accent: 0x9edff1
};
