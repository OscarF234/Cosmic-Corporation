import { clothingDrawing } from './clothingPixels.js';
import { footwearDrawing } from './footwearPixels.js';
import { snackDrawing } from './snackPixels.js';
import { beverageDrawing } from './beveragePixels.js';
import { bakeryDrawing } from './bakeryPixels.js';

// One 32x32 pixel illustration supplies both Phaser shelves and HTML portraits.
// Edit silhouettes in fruitDrawing/meatDrawing; fantasy finishes are below them.
export const PRODUCT_PIXEL_SIZE = 32;
const INK = '#20263e', BONE = '#fff0cd', LEAF = '#72bf66', LEAF_DARK = '#398760';
const mix = (a, b, amount) => {
    const channels = hex => hex.slice(1).match(/../g).map(value => parseInt(value, 16));
    const right = channels(b);
    return '#' + channels(a).map((value, i) => Math.round(value + (right[i] - value) * amount).toString(16).padStart(2, '0')).join('');
};
function paints(hex) {
    return { base: hex, light: mix(hex, '#fff1cf', 0.42), dark: mix(hex, '#272344', 0.36) };
}

function canvas() {
    const pixels = Array(32 * 32).fill(null);
    const put = (x, y, color) => { if (x >= 0 && x < 32 && y >= 0 && y < 32) pixels[y * 32 + x] = color; };
    const rect = (x, y, width, height, color) => {
        for (let py = y; py < y + height; py++) for (let px = x; px < x + width; px++) put(px, py, color);
    };
    const line = (x, y, endX, endY, color, size = 1) => {
        const steps = Math.max(Math.abs(endX - x), Math.abs(endY - y));
        for (let i = 0; i <= steps; i++) rect(Math.round(x + (endX - x) * i / (steps || 1)),
            Math.round(y + (endY - y) * i / (steps || 1)), size, size, color);
    };
    const fillMask = (mask, color, shaded = true) => {
        const palette = paints(color);
        const points = [...mask].map(index => [index % 32, Math.floor(index / 32)]);
        const minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
        const minY = Math.min(...points.map(p => p[1])), maxY = Math.max(...points.map(p => p[1]));
        for (const [x, y] of points) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            if (!mask.has((y + dy) * 32 + x + dx)) put(x + dx, y + dy, INK);
        }
        for (const [x, y] of points) {
            const across = (x - minX) / Math.max(1, maxX - minX), down = (y - minY) / Math.max(1, maxY - minY);
            put(x, y, shaded ? across + down > 1.25 ? palette.dark : across + down < 0.48 ? palette.light : palette.base : color);
        }
    };
    const poly = (vertices, color, shaded = true) => {
        const mask = new Set();
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
            let inside = false;
            for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
                const [a, b] = vertices[i], [c, d] = vertices[j];
                if ((b > y + 0.5) !== (d > y + 0.5) && x + 0.5 < (c - a) * (y + 0.5 - b) / (d - b) + a) inside = !inside;
            }
            if (inside) mask.add(y * 32 + x);
        }
        fillMask(mask, color, shaded);
    };
    const oval = (cx, cy, rx, ry, color, shaded = true) => {
        const mask = new Set();
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
            if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) mask.add(y * 32 + x);
        }
        fillMask(mask, color, shaded);
    };
    const leaf = (x = 17, y = 5) => poly([[x, y + 3], [x + 3, y], [x + 9, y], [x + 7, y + 4], [x + 2, y + 5]], LEAF);
    const stem = () => { rect(15, 3, 2, 7, '#87603e'); leaf(); };
    const shine = (x, y) => { rect(x, y, 3, 2, '#fff3df'); rect(x, y + 2, 2, 3, '#fff3df'); };
    const star = (x, y, color = BONE) => { rect(x, y - 2, 1, 5, color); rect(x - 2, y, 5, 1, color); };
    return { pixels, put, rect, line, poly, oval, leaf, stem, shine, star };
}

function fruitDrawing(a, product) {
    const { rect, line, poly, oval, leaf, stem, shine } = a;
    const color = product.color, shadow = paints(color).dark;
    const id = product.id;
    const shape = /raspberry/.test(id) ? 'raspberry' : id === 'midnight-plum' ? 'plum'
        : id === 'enchanted-fig' ? 'fig' : id === 'cloudberry' ? 'cloud' : product.shape;
    switch (shape) {
        case 'apple':
            poly([[16, 10], [11, 7], [7, 8], [4, 12], [4, 19], [7, 25], [11, 28], [16, 27], [21, 28], [26, 23], [28, 15], [26, 10], [21, 7]], color);
            line(14, 10, 18, 10, shadow); stem(); shine(7, 12); break;
        case 'banana':
            poly([[5, 5], [8, 7], [7, 13], [10, 19], [15, 22], [21, 21], [26, 16], [28, 11], [29, 16], [27, 23], [22, 28], [15, 29], [8, 26], [4, 21], [2, 14], [3, 8]], color);
            line(6, 17, 11, 24, shadow); line(11, 24, 20, 26, shadow);
            rect(4, 5, 3, 3, '#806244'); rect(27, 10, 2, 3, '#806244'); line(8, 19, 14, 23, BONE); break;
        case 'orange':
            oval(13, 16, 11, 11, color); stem(); shine(6, 11);
            oval(21, 22, 9, 9, '#ffda80'); oval(21, 22, 7, 7, '#fff1bf', false);
            for (let i = 0; i < 6; i++) {
                const angle = i * Math.PI / 3;
                poly([[21 + Math.round(Math.cos(angle) * 2), 22 + Math.round(Math.sin(angle) * 2)],
                    [21 + Math.round(Math.cos(angle + 0.1) * 6), 22 + Math.round(Math.sin(angle + 0.1) * 6)],
                    [21 + Math.round(Math.cos(angle + 0.85) * 6), 22 + Math.round(Math.sin(angle + 0.85) * 6)]], color, false);
            } break;
        case 'strawberry':
            poly([[6, 9], [12, 7], [16, 9], [21, 7], [27, 10], [28, 15], [24, 22], [17, 29], [13, 28], [6, 21], [3, 15]], color);
            poly([[5, 7], [11, 7], [12, 3], [16, 7], [21, 3], [22, 8], [28, 8], [23, 12], [18, 11], [15, 15], [12, 11], [7, 12]], LEAF);
            for (const [x, y] of [[8, 15], [15, 16], [23, 14], [11, 21], [19, 22], [15, 26]]) rect(x, y, 1, 2, '#ffe4a2'); shine(6, 12); break;
        case 'berry':
            oval(12, 19, 9, 10, color); oval(23, 21, 7, 8, mix(color, '#9db9ff', 0.2)); oval(18, 10, 7, 7, color);
            for (const [x, y] of [[10, 15], [21, 18], [16, 6]]) {
                poly([[x, y], [x + 2, y + 1], [x + 4, y], [x + 3, y + 3], [x + 4, y + 4], [x + 1, y + 3], [x, y + 4]], shadow, false);
            } shine(5, 18); break;
        case 'melon':
            oval(12, 14, 10, 11, /Rainbow|Cotton/.test(product.name) ? color : '#58a664');
            for (const x of [6, 11, 16]) line(x, 7, x + 1, 21, '#2d6952', 2);
            poly([[5, 20], [28, 12], [29, 23], [25, 28], [17, 30], [9, 26]], '#72b96a');
            poly([[6, 20], [27, 13], [27, 23], [23, 27], [17, 28]], '#f4dfa3', false);
            poly([[8, 20], [25, 15], [25, 22], [22, 25], [17, 26]], color);
            for (const [x, y] of [[14, 21], [20, 19], [22, 23]]) rect(x, y, 1, 2, INK); break;
        case 'pineapple':
            poly([[12, 10], [20, 10], [25, 14], [27, 22], [23, 28], [16, 30], [9, 27], [6, 21], [8, 14]], color);
            for (let y = 15; y < 28; y += 5) for (let x = 10 + (y % 2) * 2; x < 25; x += 6) {
                line(x, y, x + 2, y + 2, shadow); line(x + 2, y + 2, x + 4, y, shadow);
            }
            poly([[12, 12], [6, 4], [13, 7], [14, 1], [18, 6], [25, 2], [22, 10], [28, 7], [23, 14], [17, 12]], LEAF); break;
        case 'mango':
            poly([[20, 6], [26, 8], [29, 14], [27, 21], [21, 27], [13, 29], [6, 27], [3, 22], [4, 17], [10, 14], [12, 9]], color);
            leaf(16, 2); shine(7, 18); line(22, 23, 26, 17, shadow); break;
        case 'cherry':
            line(9, 18, 17, 4, LEAF_DARK, 2); line(24, 20, 17, 4, LEAF_DARK, 2); leaf(15, 2);
            oval(9, 22, 7, 7, color); oval(24, 23, 7, 7, color); shine(5, 18); shine(20, 19); break;
        case 'peach':
            poly([[16, 10], [10, 7], [5, 10], [3, 16], [6, 23], [12, 28], [17, 30], [24, 26], [28, 19], [28, 12], [22, 8]], color);
            line(17, 12, 15, 20, shadow); line(15, 20, 18, 27, shadow); stem(); shine(7, 12); break;
        case 'kiwi':
            oval(12, 15, 10, 12, '#9d7650'); oval(20, 22, 10, 9, '#bd9761'); oval(20, 22, 8, 7, color);
            oval(20, 22, 3, 4, BONE, false);
            for (const [x, y] of [[15, 19], [20, 17], [25, 19], [26, 23], [22, 27], [16, 25], [14, 22]]) rect(x, y, 1, 2, INK);
            shine(5, 10); break;
        case 'grape':
            for (const [x, y, r] of [[10, 10, 5], [20, 10, 5], [6, 17, 5], [15, 17, 5], [25, 17, 5], [11, 24, 5], [20, 24, 5], [16, 29, 3]]) oval(x, y, r, r, color);
            poly([[12, 6], [9, 2], [16, 3], [20, 1], [26, 3], [22, 6], [24, 8], [17, 8]], LEAF); rect(15, 1, 2, 4, '#8f6743'); break;
        case 'dragon':
            poly([[15, 3], [19, 7], [24, 5], [24, 10], [29, 12], [27, 18], [29, 23], [24, 25], [20, 30], [13, 28], [7, 29], [7, 24], [2, 20], [4, 15], [2, 10], [9, 9], [10, 4]], color);
            oval(16, 18, 9, 11, '#f1e8dc');
            for (const [x, y] of [[12, 11], [19, 11], [15, 16], [21, 19], [10, 20], [16, 24]]) rect(x, y, 1, 2, INK);
            for (const [x, y] of [[5, 13], [23, 8], [24, 23]]) line(x, y, x + 2, y + 2, LEAF, 2); break;
        case 'pomegranate':
            oval(13, 18, 11, 12, color); poly([[9, 7], [7, 2], [12, 4], [15, 1], [18, 5], [22, 3], [21, 8]], color);
            oval(22, 23, 8, 8, '#ffe0ad');
            for (let y = 18; y < 29; y += 4) for (let x = 17 + (y % 3); x < 28; x += 4) rect(x, y, 2, 3, color); shine(5, 12); break;
        case 'star':
            poly([[16, 2], [20, 11], [30, 12], [23, 19], [25, 30], [16, 25], [6, 30], [8, 19], [1, 12], [12, 10]], color);
            line(16, 8, 17, 19, paints(color).light); line(17, 19, 22, 26, shadow); line(17, 19, 8, 24, shadow); break;
        case 'passion':
            oval(12, 14, 10, 11, color); oval(21, 23, 9, 8, '#f6d989'); oval(21, 23, 7, 6, '#eab452');
            for (const [x, y] of [[17, 20], [21, 19], [25, 21], [18, 24], [23, 24], [21, 27]]) rect(x, y, 1, 2, INK); shine(5, 8); break;
        case 'lychee':
            poly([[12, 4], [18, 5], [23, 10], [25, 17], [21, 24], [13, 27], [6, 24], [3, 17], [5, 9]], color);
            for (const [x, y] of [[8, 9], [14, 8], [6, 15], [12, 15], [8, 21]]) line(x, y, x + 2, y, shadow);
            oval(22, 23, 8, 8, '#f8e7dd'); shine(18, 18); leaf(12, 1); break;
        case 'durian':
            poly([[14, 3], [18, 6], [23, 5], [23, 10], [28, 12], [26, 17], [29, 22], [24, 25], [22, 30], [16, 27], [11, 30], [8, 26], [3, 24], [6, 18], [3, 13], [8, 11], [9, 5]], color);
            for (const [x, y] of [[11, 10], [18, 11], [9, 17], [17, 19], [21, 24]]) poly([[x, y + 3], [x + 2, y], [x + 4, y + 3]], paints(color).light);
            line(15, 8, 14, 25, shadow); break;
        case 'pear': case 'fig':
            poly([[14, 5], [19, 5], [22, 11], [22, 15], [27, 20], [28, 25], [24, 29], [8, 29], [4, 25], [5, 20], [11, 14], [11, 9]], color);
            if (shape === 'fig') {
                poly([[17, 10], [19, 16], [24, 23], [23, 26], [10, 26], [9, 23], [15, 16]], '#f4b898');
                for (const [x, y] of [[16, 17], [13, 23], [19, 22], [17, 25]]) rect(x, y, 1, 1, BONE);
            }
            stem(); shine(8, 21); break;
        case 'lemon':
            poly([[7, 6], [12, 6], [19, 5], [25, 9], [28, 16], [27, 21], [29, 25], [24, 27], [18, 28], [10, 26], [5, 20], [3, 12]], color);
            shine(7, 10); leaf(15, 1); break;
        case 'plum':
            oval(16, 19, 12, 11, color); line(17, 11, 14, 21, shadow); line(14, 21, 17, 28, shadow); stem(); shine(7, 13); break;
        case 'raspberry': case 'cloud':
            for (const [x, y] of [[10, 11], [20, 11], [7, 18], [16, 18], [25, 18], [11, 25], [21, 25], [16, 28]]) oval(x, y, 5, 5, color);
            leaf(13, 2); break;
        default: throw new Error(`Missing pixel fruit silhouette: ${shape}`);
    }
}

function meatDrawing(a, product) {
    const { rect, line, oval, poly, shine } = a;
    const color = product.color, light = paints(color).light, dark = paints(color).dark, id = product.id;
    const bone = (x, y, endX, endY) => {
        // Leave room for the squared bone tip inside the transparent canvas margin.
        endX = Math.min(26, endX); endY = Math.min(26, endY);
        line(x, y, endX, endY, INK, 4); line(x + 1, y + 1, endX + 1, endY + 1, BONE, 2);
        rect(endX - 1, endY, 2, 2, BONE); rect(endX + 2, endY + 2, 2, 2, BONE);
    };
    let shape = product.shape;
    if (id === 'bigfoot-bites') shape = 'foot';
    if (id === 'giant-scorpion') shape = 'scorpion';
    if (['wyvern-wings', 'pterodactyl-wings'].includes(id)) shape = 'bat';
    if (['phoenix-wings', 'thunderbird-wings'].includes(id)) shape = 'feathers';
    if (id === 'chimera-chops') shape = 'triple';
    switch (shape) {
        case 'fillet':
            poly([[6, 22], [4, 15], [8, 8], [14, 5], [22, 7], [27, 12], [28, 21], [23, 26], [13, 28]], color);
            line(9, 11, 19, 9, light, 2); line(7, 18, 18, 15, light, 2); line(12, 24, 24, 20, dark); shine(9, 8); break;
        case 'steak': case 'chop':
            poly([[5, 10], [12, 5], [22, 5], [28, 10], [29, 18], [25, 25], [16, 29], [7, 27], [3, 21]], '#f0cbb1');
            poly([[7, 12], [13, 8], [21, 8], [26, 12], [26, 18], [22, 23], [16, 26], [8, 24], [6, 20]], color);
            if (shape === 'chop') {
                bone(18, 14, 27, 4); oval(17, 17, 3, 4, BONE, false);
            } else {
                line(10, 12, 15, 16, light); line(15, 16, 12, 21, light);
                line(21, 11, 18, 17, light); line(18, 17, 23, 20, light);
            } shine(8, 11); break;
        case 'ground':
            for (const [x, y] of [[10, 20], [21, 20], [16, 13], [16, 25]]) oval(x, y, 8, 6, color);
            for (const [x, y] of [[9, 17], [16, 11], [21, 19], [11, 24]]) {
                line(x - 3, y, x + 3, y, light); line(x + 3, y, x + 3, y + 3, light); line(x - 1, y + 3, x + 3, y + 3, light);
            } break;
        case 'bacon':
            for (let i = 0; i < 3; i++) {
                const x = 3 + i * 9;
                poly([[x + 1, 5], [x + 6, 3], [x + 8, 8], [x + 5, 15], [x + 7, 22], [x + 5, 28], [x, 29], [x - 1, 23], [x + 1, 15], [x - 1, 9]], color);
                line(x + 3, 7, x + 2, 15, BONE); line(x + 2, 15, x + 4, 23, BONE);
            } break;
        case 'roast':
            oval(16, 15, 11, 11, color); bone(7, 22, 3, 28); bone(23, 22, 28, 28);
            oval(8, 22, 5, 6, dark); oval(23, 22, 5, 6, color); line(14, 7, 19, 10, light, 2); shine(8, 10); break;
        case 'ham':
            bone(20, 11, 27, 3); poly([[9, 8], [20, 10], [27, 20], [24, 27], [14, 30], [5, 27], [3, 18]], color);
            oval(13, 22, 9, 7, light); oval(13, 22, 3, 3, BONE); break;
        case 'drumstick':
            bone(17, 18, 27, 27); poly([[6, 5], [14, 3], [22, 7], [24, 13], [20, 21], [14, 24], [7, 21], [3, 14]], color); shine(7, 7); break;
        case 'nuggets':
            for (const [x, y, rx] of [[9, 9, 6], [23, 10, 5], [12, 24, 7], [25, 24, 5]]) {
                oval(x, y, rx, 5, color); rect(x - 2, y - 2, 2, 2, '#ffe1a1');
            } break;
        case 'foot':
            poly([[9, 14], [15, 11], [22, 14], [22, 20], [17, 22], [19, 28], [13, 30], [9, 26], [7, 20]], color);
            for (const [x, y, r] of [[7, 11, 2], [12, 7, 3], [19, 6, 3], [26, 9, 3]]) oval(x, y, r, r, color);
            shine(11, 16); break;
        case 'ribs':
            poly([[4, 11], [11, 7], [21, 7], [29, 10], [28, 24], [20, 28], [10, 28], [4, 24]], color);
            for (const x of [7, 13, 19, 25]) bone(x, 9, x, 29);
            line(5, 15, 27, 15, dark, 2); line(5, 22, 26, 22, color, 2); break;
        case 'wings': case 'feathers':
            for (const flip of [false, true]) {
                const points = [[15, 27], [6, 24], [2, 17], [3, 8], [8, 3], [8, 12], [12, 8], [11, 17], [16, 22]];
                poly(points.map(([x, y]) => [flip ? 31 - x : x, y]), color);
                line(flip ? 25 : 6, 11, flip ? 18 : 13, 23, light, 2);
            } break;
        case 'bat':
            poly([[15, 26], [3, 24], [5, 18], [1, 15], [5, 10], [9, 2], [12, 16], [16, 20], [20, 15], [24, 2], [27, 11], [31, 15], [27, 19], [29, 25]], color);
            line(9, 7, 15, 24, light); line(24, 7, 17, 24, light); line(5, 15, 14, 23, dark); line(27, 15, 18, 23, dark); break;
        case 'rings':
            for (const [x, y, rx, ry] of [[9, 9, 7, 6], [24, 15, 6, 7], [11, 25, 8, 5]]) {
                oval(x, y, rx, ry, color); oval(x, y, rx - 3, ry - 3, INK, false);
                // The middle is genuinely transparent, including on dark panels.
                for (let py = y - ry + 3; py < y + ry - 3; py++) for (let px = x - rx + 3; px < x + rx - 3; px++) {
                    if (((px + 0.5 - x) / (rx - 3)) ** 2 + ((py + 0.5 - y) / (ry - 3)) ** 2 < 0.5) a.put(px, py, null);
                }
            } break;
        case 'tail':
            for (const [x, y, rx, ry] of [[9, 22, 6, 6], [7, 13, 5, 6], [12, 6, 5, 4], [21, 6, 5, 4], [26, 13, 4, 5], [23, 21, 5, 4], [17, 23, 4, 3]]) oval(x, y, rx, ry, color);
            line(7, 22, 4, 28, light, 2); break;
        case 'scorpion':
            oval(16, 20, 6, 7, color);
            for (const [x, y] of [[24, 23], [27, 17], [26, 10], [22, 5]]) oval(x, y, 3, 3, color);
            poly([[20, 4], [15, 4], [18, 8], [22, 8]], dark);
            poly([[10, 19], [4, 19], [1, 14], [4, 9], [5, 14], [9, 12]], color);
            for (const y of [20, 24, 28]) { line(12, y, 7, y + 1, dark); line(19, y, 23, y + 1, dark); } break;
        case 'triple':
            for (const [x, y, paint] of [[9, 10, color], [24, 13, '#c69167'], [14, 25, '#9bbb86']]) {
                oval(x, y, 7, 5, paint); rect(x - 1, y - 2, 3, 4, BONE);
            } break;
        default: throw new Error(`Missing pixel meat silhouette: ${shape}`);
    }
    // Specific cuts keep the later catalog more than a row of recolored steaks.
    if (/wagyu/.test(id)) for (const x of [9, 15, 21]) { line(x, 10, x + 3, 15, BONE); line(x + 3, 15, x, 21, BONE); }
    if (/mammoth|brontosaurus|behemoth/.test(id)) { bone(8, 23, 3, 28); bone(24, 23, 28, 28); rect(11, 25, 10, 2, BONE); }
    if (/sabertooth|fenrir/.test(id)) { poly([[9, 6], [8, 1], [13, 4], [13, 12]], BONE); poly([[20, 5], [25, 1], [24, 10], [20, 12]], BONE); }
    if (/triceratops|t-rex-ribs/.test(id)) for (const x of [8, 16, 24]) poly([[x - 2, 10], [x, 2], [x + 3, 10]], BONE);
    if (/basilisk|leviathan|alligator/.test(id)) for (const [x, y] of [[10, 11], [18, 12], [8, 18], [17, 20], [24, 18]]) line(x, y, x + 3, y + 2, light);
    if (/dragon|t-rex-steak/.test(id)) { poly([[9, 20], [12, 13], [16, 18], [20, 10], [24, 20]], BONE); line(10, 23, 22, 23, dark, 2); }
    if (/minotaur|primordial/.test(id)) { poly([[4, 12], [1, 4], [7, 7], [10, 12]], BONE); poly([[22, 10], [29, 3], [29, 11], [25, 16]], BONE); }
    if (/pegasus|griffin/.test(id)) { poly([[8, 11], [2, 4], [3, 14], [7, 19], [12, 15]], '#e6d8bc'); line(3, 9, 8, 15, '#bba695'); }
    if (/unicorn/.test(id)) { poly([[15, 10], [19, 1], [21, 11]], BONE); line(17, 7, 20, 7, '#e5ba79'); }
    if (/hydra|cerberus/.test(id)) for (const x of [8, 16, 24]) oval(x, 18, 2, 3, BONE, false);
    if (/phoenix/.test(id)) poly([[14, 24], [12, 15], [16, 18], [19, 11], [22, 22], [18, 27]], '#ffe193');
    if (/thunderbird/.test(id)) poly([[17, 9], [12, 18], [17, 18], [14, 26], [23, 15], [18, 15], [21, 9]], '#fff0a1');
}

function fantasyFinish(a, product) {
    const { rect, line, poly, star, pixels } = a;
    const id = product.id;
    if (/rainbow|aurora|prism|cotton-candy/.test(id)) {
        const colors = ['#ee858d', '#f1c977', '#8ed1a1', '#83cbdc', '#b69bde'];
        for (let y = 10; y < 29; y++) for (let x = 3; x < 30; x++) {
            const index = y * 32 + x;
            if (pixels[index] && pixels[index] !== INK && (x + y) % 7 < 3) pixels[index] = colors[Math.floor((x + y) / 6) % colors.length];
        }
    }
    if (/crystal|ruby|emerald|prism/.test(id)) {
        poly([[13, 13], [18, 10], [23, 15], [18, 24], [12, 19]], mix(product.color, '#ffffff', 0.3));
        line(18, 11, 17, 22, '#effaff'); line(13, 15, 22, 15, '#effaff');
    }
    if (/golden|royal/.test(id)) {
        poly([[9, 8], [7, 2], [12, 5], [16, 1], [20, 5], [25, 2], [23, 8]], '#edbe59');
        rect(12, 6, 2, 2, '#bc698b'); rect(19, 6, 2, 2, '#71beca');
    }
    if (/moon|lunar|midnight/.test(id)) {
        for (let y = 14; y < 24; y++) for (let x = 12; x < 22; x++) {
            if ((x - 17) ** 2 + (y - 19) ** 2 < 24 && (x - 20) ** 2 + (y - 17) ** 2 > 19) a.put(x, y, '#fff0bc');
        }
    }
    if (/frost/.test(id)) { line(16, 13, 16, 25, '#f2fbff'); line(11, 15, 21, 23, '#f2fbff'); line(11, 23, 21, 15, '#f2fbff'); }
    if (/electric/.test(id)) poly([[17, 11], [11, 20], [16, 20], [13, 27], [23, 16], [18, 16], [21, 11]], '#fff4bc');
    if (/honey|jelly/.test(id)) {
        line(9, 15, 22, 15, '#ffe39b', 2); rect(10, 16, 2, 5, '#ffe39b'); rect(19, 16, 2, 8, '#ffe39b');
    }
    if (/floating/.test(id)) { line(4, 3, 9, 3, '#b9e7e6'); line(22, 3, 27, 3, '#b9e7e6'); }
    if (/mystery/.test(id)) { line(14, 14, 19, 14, BONE); line(19, 14, 19, 17, BONE); line(16, 17, 19, 17, BONE); rect(16, 18, 1, 2, BONE); rect(16, 22, 1, 1, BONE); }
    if (/sunfruit|glowing|phoenix-peach/.test(id)) poly([[16, 25], [11, 20], [14, 14], [17, 19], [20, 12], [23, 21], [20, 25]], '#fff1b2');
    if (/starlight|celestial|dreamfruit|sparkling|enchanted|primordial/.test(id)) { star(16, 17); star(25, 6, '#dcf4ff'); }
    if (/bubblegum/.test(id)) { a.oval(24, 9, 5, 5, '#f8c4e4'); rect(21, 6, 2, 2, '#fff1ef'); }
    if (/giant-strawberry/.test(id)) { rect(10, 16, 2, 3, BONE); rect(20, 19, 2, 3, BONE); }
    if (/silver/.test(id)) { line(9, 21, 12, 17, '#f8ffff', 2); rect(21, 24, 3, 2, '#6c92a9'); }
}

const cache = new Map();
export function productPixels(product) {
    const key = `${product.id}:${product.color}:${product.shape}:${product.category ?? 'fruit'}`;
    if (!cache.has(key)) {
        const art = canvas();
        if (product.category === 'clothing') clothingDrawing(art, product);
        else if (product.category === 'footwear') footwearDrawing(art, product);
        else if (product.category === 'snack') snackDrawing(art, product);
        else if (product.category === 'beverage') beverageDrawing(art, product);
        else if (product.category === 'bakery') bakeryDrawing(art, product);
        else if (product.category === 'meat') meatDrawing(art, product); else fruitDrawing(art, product);
        fantasyFinish(art, product);
        cache.set(key, Object.freeze(art.pixels));
    }
    return cache.get(key);
}

// Adjacent equal-colored pixels become runs, keeping SVG and Phaser drawing small.
export function productPixelRuns(product) {
    const pixels = productPixels(product), runs = [];
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32;) {
        const color = pixels[y * 32 + x];
        let end = x + 1;
        while (end < 32 && pixels[y * 32 + end] === color) end++;
        if (color) runs.push({ x, y, width: end - x, color });
        x = end;
    }
    return runs;
}
const iconCache = new Map();
export function pixelProductIcon(product) {
    const pixels = productPixels(product);
    if (!iconCache.has(pixels)) {
        const body = productPixelRuns(product).map(run => `<rect x="${run.x}" y="${run.y}" width="${run.width}" height="1" fill="${run.color}"/>`).join('');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">${body}</svg>`;
        iconCache.set(pixels, `data:image/svg+xml,${encodeURIComponent(svg)}`);
    }
    return iconCache.get(pixels);
}
