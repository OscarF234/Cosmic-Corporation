import { palette as p } from './palette.js';
import { fruits } from '../data/products.js';
import { meats } from '../data/meats.js';

const products = new Map([...fruits, ...meats].map(product => [product.id, product]));

// Tiny product silhouettes are shared by shelves, delivery crates, and shoppers.
export function drawFruit(g, x, y, productId = 'apple', size = 1) {
    const product = products.get(productId) ?? fruits[0];
    const color = Number.parseInt(product.color.slice(1), 16);
    const ellipse = (dx, dy, w, h, fill) => g.fillStyle(fill).fillEllipse(x + dx * size, y + dy * size, w * size, h * size);
    const round = (dx, dy, w, h, radius, fill) => g.fillStyle(fill).fillRoundedRect(x + dx * size, y + dy * size, w * size, h * size, radius * size);
    const triangle = (ax, ay, bx, by, cx, cy, fill) => g.fillStyle(fill).fillTriangle(
        x + ax * size, y + ay * size, x + bx * size, y + by * size, x + cx * size, y + cy * size);
    const cream = 0xffefda;
    const dark = 0x85615c;

    if (product.category === 'meat') {
        // A little cream tray ties the chilled display together, while the cuts vary.
        round(-6, -4.5, 12, 9, 2, 0xfaf5eb);
        switch (product.shape) {
            case 'bacon':
                for (const dx of [-3, 0, 3]) {
                    round(dx - 1, -3.5, 2.5, 7, 1, color);
                    round(dx, -2.5, 0.7, 5, 0.3, cream);
                }
                break;
            case 'ribs':
                round(-5, -3, 10, 6, 2, color);
                for (const dx of [-3, 0, 3]) round(dx, -4, 1, 8, 0.4, cream);
                break;
            case 'chop':
            case 'drumstick':
                round(0, -1, 5, 2, 0.8, cream);
                ellipse(4, -1, 2, 2, cream);
                ellipse(4, 1, 2, 2, cream);
                ellipse(-2, 0, 7, 6, color);
                ellipse(-3, -1, 2.5, 2, 0xffd7bf);
                break;
            case 'ham':
                round(0, -2, 5, 2, 0.8, cream);
                ellipse(-1, 0, 8, 7, color);
                ellipse(-2, 0, 5, 5, 0xf9c8c2);
                ellipse(-2, 0, 2, 2, cream);
                break;
            case 'roast':
                ellipse(0, 0, 8, 7, color);
                ellipse(-4, 1, 3, 4, color);
                ellipse(4, 1, 3, 4, color);
                ellipse(-1, -2, 3, 2, cream);
                break;
            case 'ground':
                for (let row = 0; row < 3; row++) {
                    for (let column = 0; column < 4; column++) ellipse(-3.5 + column * 2.3, -2 + row * 2, 3, 1.5, color);
                }
                break;
            case 'nuggets':
                for (const [dx, dy] of [[-3, -2], [2, -2], [-1, 2], [4, 2]]) {
                    ellipse(dx, dy, 4, 3.5, color);
                    ellipse(dx - 0.5, dy - 0.5, 1, 1, cream);
                }
                if (productId === 'bigfoot-bites') for (const dx of [-3, 2]) ellipse(dx, -3, 2, 1, dark);
                break;
            case 'wings':
                triangle(-5, 2, -1, -4, 0, 2, color);
                triangle(0, 2, 2, -4, 5, 2, color);
                ellipse(0, 1, 6, 4, color);
                round(-2, -1, 1, 4, 0.4, cream);
                round(2, -1, 1, 4, 0.4, cream);
                break;
            case 'rings':
                for (const [dx, dy] of [[-3, -1], [2, -1], [0, 2]]) {
                    ellipse(dx, dy, 5, 4, color);
                    ellipse(dx, dy, 2.5, 2, cream);
                }
                break;
            case 'tail':
                ellipse(0, 0, 10, 7, color);
                ellipse(0, 0, 6, 4, cream);
                ellipse(3, 2, 4, 3, color);
                break;
            case 'fillet':
                ellipse(-1, 0, 9, 5, color);
                triangle(1, -2, 6, 2, -1, 2, color);
                for (const dx of [-3, 0, 3]) round(dx, -1.5, 0.7, 3, 0.3, cream);
                break;
            default:
                ellipse(0, 0, 10, 6, color);
                ellipse(-2, -1, 4, 2, cream);
                ellipse(2, 1, 2.5, 2.5, cream);
                if (/Dragon|Beast|Rex/.test(product.name)) {
                    for (const dx of [-3, 0, 3]) triangle(dx, -2, dx + 1, -5, dx + 2, -2, color);
                }
        }
        if (product.sparkle) triangle(4, -4, 5, -6, 6, -4, p.gold);
        return;
    }

    let stem = false;
    switch (product.shape) {
        case 'banana':
            ellipse(-3, -1, 4, 7, color);
            ellipse(-1, 2, 6, 4, color);
            ellipse(3, 1, 5, 4, color);
            round(-4.5, -5, 1.5, 2, 0.4, p.woodDark);
            break;
        case 'strawberry':
            ellipse(0, -1, 9, 7, color);
            triangle(-4, 0, 4, 0, 0, 6, color);
            for (const [dx, dy] of [[-2, -1], [2, -1], [0, 2]]) ellipse(dx, dy, 1, 1.5, cream);
            triangle(-4, -5, 0, -2, 4, -5, p.leaves);
            break;
        case 'pear':
            ellipse(0, 2, 9, 8, color);
            ellipse(0, -2, 5, 7, color);
            stem = true;
            break;
        case 'grape':
            for (const [dx, dy] of [[-3, -3], [2, -3], [-4, 1], [1, 1], [-1, 5]]) ellipse(dx, dy, 5, 5, color);
            stem = true;
            break;
        case 'berry':
            if (/Raspberry|Frostberry|Moonberry|Cloudberry/.test(product.name)) {
                for (const [dx, dy] of [[0, -3], [-3, 0], [3, 0], [-2, 3], [2, 3]]) ellipse(dx, dy, 4, 4, color);
            } else {
                ellipse(0, 0, 9, 8, color);
                ellipse(0, -3, 3, 2, p.ink);
            }
            ellipse(-2, -1, 2, 2, cream);
            break;
        case 'cherry':
            ellipse(-3, 2, 5, 6, color);
            ellipse(3, 2, 5, 6, color);
            triangle(-3, -1, 0, -6, 1, -5, p.leavesDark);
            triangle(3, -1, 0, -6, 1, -5, p.leavesDark);
            break;
        case 'melon':
            ellipse(0, 0, 11, 10, p.leavesDark);
            ellipse(0, -1, 9, 8, cream);
            ellipse(0, -2, 7, 6, color);
            round(-6, -5, 12, 3, 1, p.floor);
            for (const dx of [-2, 1, 3]) ellipse(dx, -1, 1, 1.5, p.ink);
            break;
        case 'kiwi':
            ellipse(0, 0, 10, 9, p.wood);
            ellipse(0, 0, 8, 7, color);
            ellipse(0, 0, 3, 4, cream);
            for (const dx of [-2.5, 2.5]) for (const dy of [-1.5, 1.5]) ellipse(dx, dy, 0.8, 1, p.ink);
            break;
        case 'pineapple':
            ellipse(0, 1, 8, 10, color);
            for (const dx of [-2, 1]) for (const dy of [-1, 2, 4]) ellipse(dx, dy, 1.2, 1.2, p.woodDark);
            for (const dx of [-3, 0, 3]) triangle(-2, -2, dx, -8, 2, -2, p.leaves);
            break;
        case 'star':
            triangle(0, -6, -3, 3, 3, 3, color);
            triangle(-6, -2, 4, -2, 3, 6, color);
            triangle(6, -2, -4, -2, -3, 6, color);
            ellipse(-1, -1, 2, 2, cream);
            break;
        case 'dragon':
            ellipse(0, 0, 10, 10, color);
            for (const dx of [-4, 4]) triangle(dx, -1, dx * 1.5, -5, 0, -2, p.leavesLight);
            ellipse(0, 1, 6, 7, 0xfff6ec);
            for (const [dx, dy] of [[-1, -1], [1, 1], [-1, 3]]) ellipse(dx, dy, 0.8, 1, p.ink);
            break;
        case 'durian':
            ellipse(0, 1, 9, 9, color);
            for (const dx of [-4, 0, 4]) triangle(dx - 2, -1, dx, -6, dx + 2, -1, p.leavesDark);
            for (const dx of [-2, 2]) triangle(dx - 2, 3, dx, -1, dx + 2, 3, p.leaves);
            break;
        case 'passion':
        case 'pomegranate':
        case 'lychee':
            ellipse(0, 0, 10, 9, color);
            ellipse(1, 1, 7, 7, cream);
            for (const [dx, dy] of [[0, -1], [2, 1], [0, 3]]) ellipse(dx, dy, 1.5, 1.5, product.shape === 'lychee' ? 0xf8e0d1 : color);
            break;
        case 'lemon':
            ellipse(0, 0, 10, 7, color);
            triangle(-7, 0, -3, -2, -3, 2, color);
            triangle(7, 0, 3, -2, 3, 2, color);
            break;
        default:
            if (product.shape === 'mango') ellipse(1, 0, 9, 11, color);
            else if (product.shape === 'peach') {
                ellipse(-2, 0, 7, 9, color);
                ellipse(2, 0, 7, 9, color);
                round(0, -2, 0.6, 5, 0.3, p.coralDark);
            } else ellipse(0, 0, 9, 9, color);
            ellipse(-2, -2, 2.5, 2.5, 0xffefd2);
            stem = product.shape !== 'orange';
    }
    if (stem) {
        round(0, -7, 1, 3, 0.4, p.woodDark);
        ellipse(3, -5, 4, 2, p.leaves);
    }
    if (product.sparkle) {
        ellipse(4, -3, 1.5, 4, 0xfff4c6);
        ellipse(4, -3, 4, 1.5, 0xfff4c6);
    }
}
