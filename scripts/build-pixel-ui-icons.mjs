import { writeFileSync } from 'node:fs';

// Small, deliberately hand-placed 16px interface symbols. No text in icon artwork.
const colors = { ink: '#20263e', cream: '#f4e4be', gold: '#e8b95f', light: '#ffe6a0', teal: '#76bda0', blue: '#8ecbdc', coral: '#e99799' };
const rect = (x, y, w, h, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colors[color] ?? color}"/>`;
const r = rect;
const frame = (x, y, w, h, color) => r(x, y, w, h, 'ink') + r(x + 1, y + 1, w - 2, h - 2, color);
const person = (x, y, color = 'teal') => frame(x + 2, y, 5, 5, '#ecc7a2') + frame(x, y + 5, 9, 6, color) + r(x + 1, y + 11, 3, 2, 'ink') + r(x + 5, y + 11, 3, 2, 'ink');
const icons = {
    coin: r(4, 1, 8, 14, 'ink') + r(2, 3, 12, 10, 'ink') + r(4, 2, 8, 12, 'gold') + r(3, 4, 10, 8, 'gold')
        + r(5, 3, 5, 2, 'light') + r(7, 5, 2, 6, '#a7713c') + r(6, 6, 1, 1, 'light') + r(6, 11, 4, 1, '#a7713c'),
    clock: r(4, 1, 8, 14, 'ink') + r(1, 4, 14, 8, 'ink') + r(3, 3, 10, 10, 'cream') + r(7, 4, 1, 5, 'ink') + r(7, 8, 4, 1, 'ink')
        + r(7, 2, 1, 1, '#8d99a7') + r(7, 12, 1, 1, '#8d99a7'),
    worker: person(3, 2, 'coral') + frame(4, 1, 8, 3, 'cream') + r(7, 8, 3, 5, 'cream'),
    customers: person(0, 3, 'teal') + person(7, 1, 'blue'),
    stock: frame(1, 3, 14, 11, '#ac7c50') + r(2, 4, 12, 2, 'gold') + r(4, 6, 1, 7, '#75533e') + r(11, 6, 1, 7, '#75533e') + r(7, 8, 3, 3, 'cream'),
    lock: frame(4, 1, 8, 8, 'gold') + r(6, 3, 4, 5, '#24374d') + frame(2, 7, 12, 8, 'gold') + r(7, 10, 2, 3, 'ink'),
    build: frame(2, 9, 3, 6, '#ac7c50') + frame(4, 6, 3, 5, '#ac7c50') + frame(6, 2, 8, 5, 'blue') + r(5, 2, 3, 7, 'cream') + r(11, 7, 3, 2, 'blue'),
    cashier: frame(1, 7, 14, 8, 'teal') + r(2, 8, 12, 2, 'cream') + frame(7, 1, 7, 6, 'blue') + r(9, 7, 3, 2, 'ink') + r(4, 11, 3, 1, 'gold'),
    advertising: frame(7, 8, 2, 7, 'blue') + frame(5, 14, 6, 2, 'teal') + r(7, 4, 2, 4, 'gold')
        + r(4, 5, 1, 5, 'teal') + r(11, 5, 1, 5, 'teal') + r(2, 3, 1, 9, 'blue') + r(13, 3, 1, 9, 'blue'),
    'fruit-stall': frame(1, 7, 14, 8, 'teal') + r(2, 8, 12, 2, 'cream') + frame(2, 3, 4, 5, 'coral') + frame(7, 3, 4, 5, 'gold')
        + frame(11, 4, 3, 4, 'coral') + r(4, 2, 2, 1, 'teal') + r(8, 2, 2, 1, 'teal') + r(6, 12, 4, 1, 'cream'),
    'clothing-stall': frame(1, 10, 14, 5, '#bc8daa') + frame(1, 1, 14, 3, 'blue') + frame(2, 3, 4, 6, 'coral') + frame(9, 3, 4, 6, '#b69cd4') + r(3, 3, 2, 2, 'cream') + r(10, 3, 2, 2, 'cream') + r(4, 12, 8, 1, 'cream'),
    'footwear-stall': frame(1, 9, 14, 6, '#b59acb') + frame(2, 3, 5, 6, 'blue') + frame(5, 6, 9, 3, 'blue') + r(3, 8, 10, 1, 'cream') + r(4, 4, 3, 1, 'cream') + r(4, 12, 8, 1, 'cream'),
    'snack-stall': frame(1, 7, 14, 8, '#d29b8e') + frame(2, 2, 5, 7, 'gold') + frame(9, 3, 5, 6, 'coral') + r(3, 3, 3, 1, 'cream') + r(10, 4, 3, 1, 'cream') + r(4, 5, 2, 2, '#bc824c') + r(10, 6, 2, 2, 'gold') + r(3, 11, 10, 2, 'cream'),
    'beverage-stall': frame(1, 7, 14, 8, 'blue') + frame(3, 3, 4, 6, 'teal') + frame(9, 2, 4, 7, '#b69cd4') + r(4, 1, 2, 2, 'cream') + r(10, 0, 2, 2, 'cream') + r(4, 5, 2, 2, 'cream') + r(10, 5, 2, 2, 'gold') + r(3, 11, 10, 2, 'cream'),
    'bakery-stall': frame(1, 6, 14, 9, 'gold') + frame(2, 2, 12, 7, 'blue') + frame(4, 3, 8, 5, '#c99252') + r(6, 4, 2, 3, 'cream') + r(10, 4, 1, 2, 'cream') + r(3, 10, 10, 2, '#b77b43'),
    'meat-stall': frame(1, 6, 14, 9, 'coral') + frame(2, 2, 12, 7, 'blue') + r(3, 7, 10, 1, 'cream')
        + frame(4, 4, 4, 3, 'coral') + frame(9, 4, 3, 3, 'coral') + r(6, 11, 4, 1, 'cream'),
};
for (const [name, art] of Object.entries(icons)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">${art}</svg>\n`;
    writeFileSync(new URL(`../public/icons/${name}.svg`, import.meta.url), svg);
}
console.log(`Built ${Object.keys(icons).length} pixel interface icons.`);
