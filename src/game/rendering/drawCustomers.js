import { palette as p } from './palette.js';
import { drawFruit } from './drawFruit.js';

const shirts = [0x75b9e2, 0xf29a85, 0xb5a0df, 0xf2cc76, 0x7acdb5, 0xe89fbe, 0x7e9cc4, 0xc5ce8a, 0xd89972];
const skin = [0xf3c39d, 0xc58d68, 0xffd6b1, 0x936448, 0x725147, 0xdba380];
const hair = [0x524d49, 0x916a4e, 0xd2a85e, 0x554c55, 0xc3c4c0, 0xb66d54, 0x383b43];
const trousers = [0x49677d, 0x5e596c, 0x7b7269, 0x526b65];
const uniforms = { cashier: p.mint, server: p.coral, stocker: 0x75a9d6 };

export function drawCustomers(g, customers, employees = [], productId = 'apple') {
    g.clear();
    const round = (x, y, w, h, r, color, alpha = 1) => g.fillStyle(color, alpha).fillRoundedRect(x, y, w, h, r);
    const ellipse = (x, y, w, h, color, alpha = 1) => g.fillStyle(color, alpha).fillEllipse(x, y, w, h);
    const rect = (x, y, w, h, color) => g.fillStyle(color).fillRect(x, y, w, h);
    const outlined = (x, y, w, h, r, color) => {
        round(x, y, w, h, r, color);
        g.lineStyle(0.8, p.ink, 0.75).strokeRoundedRect(x, y, w, h, r);
    };
    for (const person of [...customers, ...employees].sort((a, b) => a.y - b.y)) {
        const { x, y } = person;
        // Enlarge the illustration about its feet; routes and collision positions stay exact.
        g.save().translateCanvas(x, y).scaleCanvas(1.12, 1.12).translateCanvas(-x, -y);
        const step = person.walking ? Math.sin(person.walkTime * 15) : 0;
        const bob = Math.abs(step) * 0.8;
        const gesture = person.working ? Math.sin(person.workTime * 9) : 0;
        // Appearance depends only on ID, so it stays stable while a shopper moves.
        const seed = Math.imul(person.id + 1, 2654435761) >>> 0;
        const tone = skin[(seed >>> 3) % skin.length];
        const shirt = uniforms[person.role] ?? shirts[(seed >>> 16) % shirts.length];
        const hairColor = hair[(seed >>> 7) % hair.length];
        const hairStyle = (seed >>> 11) % 6;
        const outfit = (seed >>> 20) % 4;
        const pants = person.role ? p.ink : trousers[(seed >>> 13) % trousers.length];
        const faceY = y - bob;
        ellipse(x + 1, y + 1, 13, 5, p.shadow, 0.16);
        round(x - 4, y - 5, 3, 5 + Math.max(0, step) * 2, 1.5, pants);
        round(x + 1, y - 5, 3, 5 + Math.max(0, -step) * 2, 1.5, pants);
        round(x - 4.5, y - 1 + Math.max(0, step) * 2, 4, 2, 1, p.white);
        round(x + 0.5, y - 1 + Math.max(0, -step) * 2, 4, 2, 1, p.white);
        outlined(x - 5.5, y - 12 - bob, 11, 9, 3.5, shirt);
        round(x - 4, y - 11 - bob, 2, 6, 1, p.white, 0.2);
        round(x - 7, y - 10 + step + gesture - bob, 3, 6, 1.5, tone);
        round(x + 4, y - 10 - step - gesture - bob, 3, 6, 1.5, tone);
        if (!person.role && outfit === 1) {
            rect(x - 4, faceY - 10, 8, 1.5, p.white);
            rect(x - 4, faceY - 7, 8, 1, p.white);
        } else if (!person.role && outfit === 2) {
            round(x - 2, faceY - 12, 4, 8, 1, p.white);
            rect(x - 3, faceY - 12, 1, 8, p.ink);
            rect(x + 2, faceY - 12, 1, 8, p.ink);
        } else if (!person.role && outfit === 3) {
            round(x - 3, faceY - 9, 6, 6, 1, 0x577c96);
            rect(x - 3, faceY - 12, 1, 4, 0x577c96);
            rect(x + 2, faceY - 12, 1, 4, 0x577c96);
            ellipse(x, faceY - 7, 1.2, 1.2, p.gold);
        }
        // Slightly oversized heads and tiny feet give everyone friendly proportions.
        const headCenterY = faceY - 16;
        g.save().translateCanvas(x, headCenterY).scaleCanvas(1.35, 1.35).translateCanvas(-x, -headCenterY);
        if (hairStyle === 2) round(x - 5.5, faceY - 21, 11, 13, 4, hairColor);
        if (hairStyle === 3) ellipse(x + 5, faceY - 18, 5, 9, hairColor);
        outlined(x - 4.5, faceY - 20, 9, 10, 4, tone);
        ellipse(x - 3, faceY - 13, 2, 1.2, p.coralLight, 0.5);
        ellipse(x + 3, faceY - 13, 2, 1.2, p.coralLight, 0.5);
        if (hairStyle === 1) {
            for (const dx of [-4, 0, 4]) ellipse(x + dx, faceY - 20, 5, 6, hairColor);
        } else if (hairStyle === 4) {
            round(x - 5, faceY - 21, 10, 4, 2, hairColor);
            ellipse(x + 1, faceY - 23, 6, 5, hairColor);
        } else if (hairStyle === 5) {
            round(x - 5, faceY - 18, 2, 4, 1, hairColor);
            round(x + 3, faceY - 18, 2, 4, 1, hairColor);
        } else round(x - 5, faceY - 21, 10, 5, 2.5, hairColor);
        if (person.headingY < -0.4 && hairStyle !== 5) round(x - 4, faceY - 18, 8, 6, 3, hairColor);
        if (person.headingX > 0.4) rect(x + 2, y - 15 - bob, 1, 1.5, p.ink);
        else if (person.headingX < -0.4) rect(x - 3, y - 15 - bob, 1, 1.5, p.ink);
        else if (person.headingY >= 0) {
            rect(x - 2.5, y - 15 - bob, 1, 1.5, p.ink);
            rect(x + 1.5, y - 15 - bob, 1, 1.5, p.ink);
        }
        if (!person.role && seed % 5 === 0 && person.headingY >= 0 && Math.abs(person.headingX) < 0.4) {
            round(x - 4, faceY - 16.5, 3.5, 3, 1, p.ink);
            round(x + 0.5, faceY - 16.5, 3.5, 3, 1, p.ink);
            rect(x - 0.5, faceY - 15.5, 1, 0.7, p.ink);
            rect(x - 3, faceY - 15.8, 1.5, 1, p.glass);
            rect(x + 1.5, faceY - 15.8, 1.5, 1, p.glass);
        }
        if (!person.role && (seed >>> 18) % 9 === 0) {
            round(x - 5, faceY - 23, 10, 6, 3, shirt);
            round(x - 6, faceY - 19, 12, 2, 1, p.white);
            ellipse(x, faceY - 24, 3, 3, p.white);
        }
        if (person.role) {
            const cap = person.role === 'stocker' ? p.gold : p.white;
            round(x - 5, y - 23 - bob, 10, 5, 2, cap);
            round(x - 6, y - 19 - bob, 12, 2, 1, cap);
        }
        g.restore();
        if (person.role) {
            if (person.role !== 'stocker') round(x - 3, y - 10 - bob, 6, 6, 1, p.white);
            rect(x + 1, y - 11 - bob, 2, 2, p.gold);
        }
        if (person.role === 'stocker' && person.carriedApples > 0) {
            round(x - 6, y - 8 - bob, 12, 9, 2, p.woodDark);
            round(x - 5, y - 8 - bob, 10, 7, 1, p.woodLight);
            drawFruit(g, x - 2, y - 6 - bob, person.productId ?? productId, 0.45);
            drawFruit(g, x + 2, y - 6 - bob, person.productId ?? productId, 0.45);
        }
        if (person.hasPaid) {
            round(x + 5, y - 9, 5, 4, 2, p.woodDark);
            round(x + 4, y - 7, 7, 8, 2, p.woodLight);
            ellipse(x + 7.5, y - 3, 3, 3, p.mint);
        } else if (person.hasApple) {
            drawFruit(g, x + 6, y - 5, person.product?.id ?? productId, 0.6);
        }
        g.restore();
    }
    for (const customer of customers) {
        if (!customer.service) continue;
        const progress = Math.max(0, Math.min(1, customer.serviceProgress));
        const x = customer.x - 11;
        const y = customer.y - 39;
        round(x, y, 22, 6, 3, p.white);
        round(x + 1, y + 1, 20, 4, 2, p.storageAlt);
        if (progress > 0) {
            const color = customer.service === 'apples' ? p.gold : p.mint;
            const width = Math.max(1, 20 * progress);
            round(x + 1, y + 1, width, 4, Math.min(2, width / 2), color);
        }
    }
}
