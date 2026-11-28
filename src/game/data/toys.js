import { productUnlockLevel, FRUIT_SALE_MULTIPLIER } from './products.js';

// Toy Galaxy on Europa. Placeholder silhouettes remain separate from final art.
export const toys = [
    ['Rubber Duck', 'A small splash in the toy business.', 'duck', '#f0d16d'],
    ['Teddy Bear', 'Our softest opening investment.', 'bear', '#c69d7c'],
    ['Toy Car', 'Big ambitions on very small wheels.', 'car', '#e58787'],
    ['Building Blocks', 'Every great idea starts with a few blocks.', 'blocks', '#91b9dd'],
    ['Yo-Yo', 'Business has its ups and downs.', 'yoyo', '#b59bdc'],
    ["Rubik's Cube", 'A colorful challenge for the strategy department.', 'cube', '#a7ce91'],
    ['Toy Train', 'All aboard the next big idea.', 'train', '#dc9b88'],
    ['Action Figure', 'Always ready for a dramatic product launch.', 'figure', '#a2a9dc'],
    ['Plush Bunny', 'A very soft approach to hopping ahead.', 'bunny', '#ebc0d6'],
    ['Remote Control Car', 'Management now comes with a steering wheel.', 'car', '#80c9d5'],
    ['LEGO Castle', 'Build a tiny kingdom, one brick at a time.', 'castle', '#c5bdab'],
    ['Model Airplane', 'A small-scale plan with room to soar.', 'airplane', '#a9c8e4'],
    ['Robot Toy', 'Beep. Boop. Excellent choice.', 'robot', '#a7d2cb'],
    ['Dinosaur Figurine', 'A prehistoric addition to a modern collection.', 'dinosaur', '#a5c782'],
    ['RC Helicopter', 'Taking the toy department to new heights.', 'helicopter', '#e5b67f'],
    ['Marble Run', 'A rolling success with plenty of twists.', 'marbles', '#b4c1eb'],
    ['Mechanical Dragon', 'Wind up a little legendary adventure.', 'dragon', '#b79ed5'],
    ['Miniature Race Track', 'Every lap is a small victory.', 'track', '#a2b4c9'],
    ['Transforming Robot', 'An excellent idea in more than one form.', 'robot', '#d69da5'],
    ['Remote Control Tank', 'A tiny convoy for the playroom.', 'tank', '#b1c18a'],
    ['Holographic Puzzle', 'The missing piece might be made of light.', 'puzzle', '#acdfef'],
    ['Magnetic Levitation Train', 'The wheels have taken a well-earned break.', 'train', '#b0cbe4'],
    ['Programmable Robot Dog', 'Fetch has received a software update.', 'dog', '#bdc7db'],
    ['Hoverboard Toy', 'A little lift for the next adventure.', 'hoverboard', '#9cdbce'],
    ['Laser Tag Blaster', 'Light up the next friendly match.', 'blaster', '#c4a7e4'],
    ['Hologram Projector', 'Imagination now has a display setting.', 'projector', '#a7dbeb'],
    ['Miniature Space Shuttle', 'One small launch for the toy shelf.', 'shuttle', '#d7dfea'],
    ['Plasma Globe', 'A very bright idea under glass.', 'globe', '#c8a3e8'],
    ['Anti-Gravity Drone', 'Gravity has been removed from the instructions.', 'drone', '#a5d4e1'],
    ['Self-Building LEGO City', 'The construction crew is included in the bricks.', 'city', '#b9c9e1'],
    ['Clockwork Griffin', 'Precision gears meet legendary wings.', 'griffin', '#dac38c'],
    ['Enchanted Music Box', 'A little melody with a touch of magic.', 'music-box', '#d7b0d8'],
    ['Phoenix Plushie', 'A warm hug from a very soft legend.', 'phoenix', '#e7ae91'],
    ['Floating Crystal Puzzle', 'Every piece is a little above the table.', 'puzzle', '#b4dfeb'],
    ['Mechanical Unicorn', 'A perfectly timed gallop into fantasy.', 'unicorn', '#e2c8e9'],
    ['Dragon Egg Hatchery', 'The next adventure begins with a tiny crack.', 'egg', '#abcdb4'],
    ['Living Chess Set', 'The pieces have their own opening strategies.', 'chess', '#d5c7e0'],
    ['Pocket Dimension Dollhouse', 'Much more room than the box suggests.', 'dollhouse', '#dcb9d6'],
    ['Miniature Floating Island', 'A small world with a lighter outlook.', 'island', '#a6d4b7'],
    ['Celestial Dragon Automaton', 'Clockwork craftsmanship on a cosmic scale.', 'dragon', '#b1b6e4'],
    ['Stardust Kaleidoscope', 'A new constellation with every turn.', 'kaleidoscope', '#bcb1e9'],
    ['Nebula Snow Globe', 'A whole cloud of stars, gently shaken.', 'globe', '#c9ace4'],
    ['Comet Racing Drone', 'A spectacular streak across the playroom.', 'drone', '#9ddfe6'],
    ['Quantum Puzzle Cube', 'Every turn opens another possibility.', 'cube', '#a6d9d5'],
    ['Black Hole Marble Run', 'All tracks lead to a very curious finish.', 'marbles', '#9b90bd'],
    ['Galaxy-in-a-Bottle', 'A spiral of possibilities with the lid included.', 'bottle', '#b5ace1'],
    ['Time-Traveling Toy Train', 'Arriving yesterday. Departing tomorrow.', 'train', '#bfcde7'],
    ['Singularity Spinning Top', 'One tiny point. An astonishing amount of spin.', 'top', '#a6a4dd'],
    ['Universe Creation Kit', 'Some imagination and a little assembly required.', 'kit', '#c0b8ed'],
    ['Omniverse Playset', 'There is always another world to imagine.', 'playset', '#d3bce9']
].map(([name, description, shape, color], index) => ({
    id: name.toLowerCase().replaceAll("'", '').replaceAll(' ', '-'),
    name, description, shape, color, category: 'toy', sparkle: index >= 20,
    unlockLevel: productUnlockLevel(index), multiplier: FRUIT_SALE_MULTIPLIER ** index
}));

export const toyDepartment = {
    type: 'toy', id: 'toy', name: 'Toy Galaxy', catalog: toys,
    cost: 12000, saleMultiplier: 32, icon: 'toy-stall', accent: 0xc4b0ee
};
