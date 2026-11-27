import { productPixels } from '../art/productPixels.js';

// Integer rectangles and a small shared palette keep all world art on one pixel grid.
export const shipColors = {
    space: 0x101527, ink: 0x172338, hull: 0x405776, edge: 0x7d96ac, light: 0xc6d6d8,
    cream: 0xf3dfb8, teal: 0x50bda0, green: 0x8dd17a, coral: 0xec8990,
    gold: 0xeabd70, cyan: 0x8cdded, purple: 0xa997d8,
};
export function pixel(g, x, y, w, h, color, alpha = 1) {
    const grid = g.pixelGrid ?? 1;
    const snap = value => Math.round(value / grid) * grid;
    g.fillStyle(color, alpha).fillRect(snap(x), snap(y), snap(w), snap(h));
}
export function frame(g, x, y, w, h, color, border = shipColors.ink, thickness = 2) {
    pixel(g, x, y, w, h, border);
    pixel(g, x + thickness, y + thickness, w - thickness * 2, h - thickness * 2, color);
}
export function crate(g, x, y) {
    frame(g, x, y, 20, 18, 0xad7852);
    pixel(g, x + 2, y + 2, 16, 3, 0xe4bd83);
    pixel(g, x + 4, y + 5, 2, 11, 0x795342);
    pixel(g, x + 14, y + 5, 2, 11, 0x795342);
    pixel(g, x + 8, y + 8, 4, 4, shipColors.cream);
}

// Nearest sampling of the same 32px art used by portraits; no separate placeholders.
export function pixelProduct(g, x, y, product, size = 16, grid = 1) {
    const pixels = productPixels(product);
    for (let row = 0; row < size; row += grid) for (let column = 0; column < size; column += grid) {
        const color = pixels[Math.min(31, Math.floor((row + 0.5) * 32 / size)) * 32 + Math.min(31, Math.floor((column + 0.5) * 32 / size))];
        if (color) pixel(g, Math.round((x + column) / grid) * grid, Math.round((y + row) / grid) * grid, grid, grid, parseInt(color.slice(1), 16));
    }
}

const shirts = [0xe5b66b, 0x71b3d3, 0xae8fca, 0xe48785, 0x70b89a, 0xc6c4a3];
const skins = [0xe7b18a, 0x995f50, 0xf2cfab, 0xc88d70];
export function pixelPerson(g, person, time) {
    g.clear();
    const step = person.walking ? Math.floor(person.walkTime * 8) % 2 : 0;
    const bob = person.walking ? step : 0;
    const skin = skins[person.id % skins.length];
    const shirt = person.role === 'stocker' ? shipColors.purple : person.role
        ? (person.department === 'clothing' ? 0xe7a8ce : person.department === 'footwear' ? 0xbba6e8 : person.department === 'snack' ? 0xeeb07c : person.department === 'beverage' ? shipColors.cyan : person.department === 'bakery' ? shipColors.gold : person.department === 'meat' ? shipColors.coral : shipColors.teal) : shirts[person.id % shirts.length];
    pixel(g, -10, -2, 20, 3, 0x121c30, 0.4);
    pixel(g, -6, -9, 5, 9 - step * 2, 0x29354e);
    pixel(g, 1, -9, 5, 7 + step * 2, 0x29354e);
    pixel(g, -7, -2 - step * 2, 6, 2, 0xe4ddc7);
    pixel(g, 1, -4 + step * 2, 6, 2, 0xe4ddc7);
    frame(g, -8, -22 - bob, 16, 15, shirt);
    pixel(g, -5, -20 - bob, 3, 10, 0xffffff, 0.18);
    pixel(g, -6, -9 - bob, 12, 2, person.role ? 0x31495c : 0x415169);
    pixel(g, person.facing === -1 ? -1 : 1, -19 - bob, 1, 9, 0x20364b, 0.5);
    if (!person.role && person.id % 3 === 0) {
        pixel(g, -7, -21 - bob, 4, 10, 0x41546d);
        pixel(g, 3, -21 - bob, 4, 10, 0x41546d);
        pixel(g, -4, -21 - bob, 8, 3, 0xe6d8b8);
    }
    const gesture = person.working ? Math.floor(time * 4) % 2 * 2 : 0;
    pixel(g, -10, -20 - bob + step, 4, 11 - gesture, skin);
    pixel(g, 6, -20 - bob - step, 4, 9 + gesture, skin);
    frame(g, -7, -34 - bob, 14, 14, skin);
    const hair = [0x514557, 0x9a6852, 0x323d53, 0xc7a272][person.id % 4];
    pixel(g, -5, -34 - bob, 10, 4, person.role ? 0xcddfdc : hair);
    if (person.role) {
        pixel(g, -8, -31 - bob, 16, 3, 0xf0e9d7);
        pixel(g, -3, -34 - bob, 6, 2, person.role === 'stocker' ? shipColors.purple : shipColors.teal);
    } else {
        pixel(g, person.facing === -1 ? 3 : -7, -30 - bob, 3, person.id % 2 ? 7 : 5, hair);
        if (person.id % 4 === 0) pixel(g, -7, -36 - bob, 14, 4, 0x698da1);
        if (person.id % 4 === 1) pixel(g, -5, -35 - bob, 8, 2, hair);
    }
    pixel(g, person.facing === -1 ? -5 : 3, -26 - bob, 2, 2, shipColors.ink);
    pixel(g, person.facing === -1 ? -6 : 4, -23 - bob, 3, 1, 0xbf806a);
    if (person.role) pixel(g, -4, -18 - bob, 8, 10, 0xe6e3d0);
    if (person.carriedApples > 0 || person.hasApple) {
        const bagX = person.facing === -1 ? -20 : 5;
        frame(g, bagX, -16 - bob, 14, 13, person.hasPaid ? shipColors.gold : 0xa28660);
        pixel(g, bagX + 2, -13 - bob, 3, 7, 0xe6d5ab);
        if (person.product) pixelProduct(g, bagX, -23 - bob, person.product);
    }
    if (person.service) {
        frame(g, -12, -43, 24, 5, shipColors.ink);
        pixel(g, -10, -41, Math.floor(20 * person.serviceProgress), 2, person.service === 'checkout' ? shipColors.cyan : shipColors.gold);
    }
}
