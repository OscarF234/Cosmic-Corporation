import { fixtures, mall, project as p } from './layout.js';

export const ink = 0x293348;
const c = {
    cream: 0xfff1d3, tile: 0xf4e6cd, grout: 0xe2cfaf, teal: 0x237e78,
    tealLight: 0x41b3a0, tealDark: 0x195d60, wood: 0xe5a247, woodLight: 0xffd375,
    woodDark: 0xac6237, coral: 0xf1787e, coralLight: 0xffb5a0, coralDark: 0xad455f,
};

function polygon(g, points, fill, outline = true, alpha = 1) {
    g.fillStyle(fill, alpha).fillPoints(points, true);
    if (outline) g.lineStyle(1.8, ink, 0.9).strokePoints(points, true);
}

function plane(g, x, y, w, d, z, color, outline = true) {
    polygon(g, [p(x, y, z), p(x + w, y, z), p(x + w, y + d, z), p(x, y + d, z)], color, outline);
}

// Every fixture shares this projection and the same three lighting planes.
function box(g, x, y, w, d, h, top, front, side, base = 0) {
    const a = p(x, y, base + h), b = p(x + w, y, base + h);
    const f = p(x + w, y + d, base + h), e = p(x, y + d, base + h);
    polygon(g, [b, p(x + w, y, base), p(x + w, y + d, base), f], side);
    polygon(g, [e, f, p(x + w, y + d, base), p(x, y + d, base)], front);
    polygon(g, [a, b, f, e], top);
}

function line(g, a, b, color, width = 1, alpha = 1) {
    g.lineStyle(width, color, alpha).lineBetween(a.x, a.y, b.x, b.y);
}

function shadow(g, x, y, w, d) {
    plane(g, x + 6, y + 6, w + 2, d + 2, 0, 0x344254, false);
    // A broad flat shadow, with no texture or expensive post-processing.
    g.setAlpha(0.13);
}

function surface(scene, depth) {
    return scene.add.graphics().setDepth(depth);
}

function floor(scene) {
    const g = surface(scene, -10000);
    box(g, 0, 0, mall.width, mall.depth, 14, c.cream, 0xc6b89c, 0xa99983, -14);
    // The shared arcade has its own continuous floor, not two disconnected rooms.
    plane(g, 6, 246, 648, 208, 0.5, 0xe5ece5, false);
    for (let x = 6; x < 650; x += 44) {
        for (let y = 246; y < 450; y += 44) {
            if ((Math.round((x - 6) / 44) + Math.round((y - 246) / 44)) % 2 === 0) {
                plane(g, x, y, Math.min(44, 654 - x), Math.min(44, 454 - y), 0.6, 0xdbe7df, false);
            }
        }
    }
    plane(g, 12, 18, 304, 214, 1, 0xffe9bd, false);
    plane(g, 344, 18, 304, 214, 1, 0xffdcd6, false);
    for (let x = 12; x <= 648; x += 44) line(g, p(x, 18, 1.1), p(x, 232, 1.1), c.grout, 0.7, 0.65);
    for (let y = 18; y < 232; y += 44) line(g, p(12, y, 1.1), p(648, y, 1.1), c.grout, 0.7, 0.65);
    plane(g, 6, 239, 648, 7, 1, c.teal, false);
    plane(g, 6, 448, 648, 6, 1, c.teal, false);
    plane(g, 12, 232, 304, 7, 1, c.wood, false);
    plane(g, 344, 232, 304, 7, 1, c.coral, false);
}

function sign(scene, x, title, color, product) {
    const g = surface(scene, 8);
    const y = 12, w = 193, bottom = 46, height = 33;
    box(g, x, y, w, 5, height, 0xffe2a1, color, ink, bottom);
    const center = p(x + w / 2 + 9, y + 5, bottom + height / 2);
    scene.add.text(center.x, center.y, title, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif', fontSize: '23px',
        fontStyle: 'bold', color: '#fff8df', stroke: '#293348', strokeThickness: 1.3,
    }).setOrigin(0.5).setAngle(28).setDepth(9);
    const icon = p(x + 24, y + 6, bottom + height / 2);
    scene.add.image(icon.x, icon.y - 1, `mall-${product}`).setDisplaySize(29, 29).setDepth(10);
}

function architecture(scene) {
    const g = surface(scene, -100);
    box(g, 0, 0, 660, 10, mall.wallHeight, 0x6bceba, c.teal, c.tealDark);
    // Wall panelling and a deep top cornice make height apparent without a roof.
    for (let x = 18; x < 655; x += 44) line(g, p(x, 10, 9), p(x, 10, 82), 0x195e63, 1.5);
    box(g, 0, 0, 660, 13, 6, 0x95e2c4, c.tealLight, c.tealDark, 86);
    box(g, 0, 5, 10, 228, 23, 0x7ed5bb, c.teal, c.tealDark);
    box(g, 650, 5, 10, 228, 23, 0x7ed5bb, c.teal, c.tealDark);
    box(g, 322, 10, 14, 118, 68, c.cream, 0xe0cda6, 0xb5a686);
    box(g, 319, 8, 20, 122, 5, 0xffe2a1, c.wood, c.woodDark, 66);
    // Two matching sconces share the mall's architectural language.
    for (const x of [23, 306, 351, 635]) {
        const a = p(x, 13, 63);
        g.fillStyle(ink).fillRoundedRect(a.x - 3, a.y - 6, 6, 19, 2);
        g.fillStyle(0xffdc82).fillRoundedRect(a.x - 6, a.y - 9, 12, 10, 3);
        g.lineStyle(1.5, ink).strokeRoundedRect(a.x - 6, a.y - 9, 12, 10, 3);
        g.fillStyle(0xfff6ce).fillRoundedRect(a.x - 4, a.y - 8, 7, 3, 1);
    }
    sign(scene, 66, 'FRUIT', 0x238f68, 'apple');
    sign(scene, 404, 'MEAT', 0xba4d67, 'beef-steak');
}

function addProducts(scene, container, x, y, width, depth, height, keys, rows = 3) {
    // Reuse the game's actual cartoon product illustrations, not emoji stand-ins.
    const columns = keys.length * 3;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
            const at = p(x + 12 + col * (width - 24) / (columns - 1), y + 10 + row * (depth - 18) / (rows - 1), height);
            const image = scene.add.image(at.x, at.y - 5, `mall-${keys[Math.floor(col / 3)]}`);
            image.setDisplaySize(24, 25);
            container.add(image);
        }
    }
}

function produce(scene, item) {
    const { x, y, width: w, depth: d, height: h } = item;
    const group = scene.add.container().setDepth(p(x + w / 2, y + d).y);
    const g = scene.add.graphics();
    group.add(g);
    box(g, x, y, w, d, h - 5, c.wood, c.woodDark, 0x8d5238);
    // A thick rim and separate inset trays give the display a recognizable silhouette.
    box(g, x - 2, y - 2, w + 4, d + 4, 6, c.woodLight, c.wood, c.woodDark, h - 5);
    plane(g, x + 3, y + 3, w - 6, d - 6, h + 1.1, 0x76503a);
    const keys = item.kind === 'island' ? ['orange', 'grape'] : ['apple', 'banana', 'orange'];
    for (let i = 1; i < keys.length; i++) {
        box(g, x + w * i / keys.length - 2, y + 2, 4, d - 4, 4, c.woodLight, c.wood, c.woodDark, h);
    }
    for (let i = 0; i < 4; i++) {
        // Open slats along the customer-facing cabinet front.
        const from = p(x + 10 + i * w / 4, y + d + 0.2, 10);
        const to = p(x + 25 + i * w / 4, y + d + 0.2, 10);
        line(g, from, to, 0xf3bc65, 5);
    }
    addProducts(scene, group, x, y, w, d, h + 4, keys);
    const lip = scene.add.graphics(); group.add(lip);
    box(lip, x - 2, y + d - 2, w + 4, 4, 4, c.woodLight, c.wood, c.woodDark, h - 1);
}

function cooler(scene, item) {
    const { x, y, width: w, depth: d, height: h } = item;
    const group = scene.add.container().setDepth(p(x + w / 2, y + d).y);
    const g = scene.add.graphics(); group.add(g);
    box(g, x, y, w, d, h, c.coralLight, c.coral, c.coralDark);
    box(g, x - 2, y - 2, w + 4, d + 4, 5, 0xe6eef4, 0x9ba9bd, 0x63728c, h);
    plane(g, x + 3, y + 3, w - 6, d - 6, h + 5.1, 0x4c566f);
    for (let i = 0; i < 3; i++) plane(g, x + 6 + i * (w - 10) / 3, y + 6, (w - 22) / 3, d - 12, h + 5.3, 0xffd6c8);
    addProducts(scene, group, x + 2, y, w - 4, d, h + 9, ['chicken-breast', 'beef-steak', 'pork-chop'], 2);
    const glass = scene.add.graphics(); group.add(glass);
    const a = p(x, y, h + 23), b = p(x + w, y, h + 23);
    const f = p(x + w, y + d, h + 6), e = p(x, y + d, h + 6);
    polygon(glass, [a, b, f, e], 0xa2e4ed, false, 0.16);
    glass.lineStyle(2, ink).strokePoints([a, b, f, e], true);
    for (const offset of [0.2, 0.67]) {
        line(glass, p(x + w * offset, y + 4, h + 22), p(x + w * offset + 16, y + d - 8, h + 9), 0xffffff, 6, 0.6);
    }
    line(glass, p(x + w / 2, y, h + 23), p(x + w / 2, y + d, h + 6), ink, 2);
    for (let i = 0; i < 5; i++) line(glass, p(x + 16 + i * 8, y + d + 1, 12), p(x + 20 + i * 8, y + d + 1, 12), c.coralDark, 3);
}

function till(scene, item) {
    const { x, y, width: w, depth: d, height: h, accent } = item;
    const group = scene.add.container().setDepth(p(x + w / 2, y + d).y);
    const g = scene.add.graphics(); group.add(g);
    box(g, x, y, w, d, h, 0xe9eceb, accent, ink);
    box(g, x - 2, y - 2, w + 4, d + 4, 4, 0xfff3d9, 0xa4a6a6, 0x697287, h);
    plane(g, x + 3, y + 14, w - 6, d - 18, h + 4.1, ink);
    for (let j = 18; j < d - 3; j += 7) line(g, p(x + 5, y + j, h + 4.2), p(x + w - 5, y + j, h + 4.2), 0x51596d, 1.4);
    box(g, x + 18, y + 3, 10, 6, 10, ink, 0x53647d, ink, h + 4);
    box(g, x + 10, y + 1, 22, 5, 15, 0x69768a, ink, 0x455168, h + 13);
    const screen = [p(x + 13, y + 6.1, h + 26), p(x + 29, y + 6.1, h + 26), p(x + 29, y + 6.1, h + 17), p(x + 13, y + 6.1, h + 17)];
    polygon(g, screen, 0x70e1c6, false);
    line(g, screen[0], screen[2], 0xdffff2, 2, 0.5);
    box(g, x + 3, y + d - 7, 12, 10, 8, c.woodLight, c.wood, c.woodDark, h + 4);
}

function planter(scene, x, y) {
    const g = surface(scene, p(x + 15, y + 27).y);
    box(g, x, y, 26, 26, 22, 0xffd37a, c.wood, c.woodDark);
    plane(g, x + 3, y + 3, 20, 20, 22.1, 0x604c3e);
    const center = p(x + 13, y + 13, 24);
    const leaves = [[-14, -17], [13, -21], [-2, -32], [-22, -5], [20, -5], [1, -11]];
    for (let i = 0; i < leaves.length; i++) {
        const [dx, dy] = leaves[i];
        polygon(g, [center, { x: center.x + dx - 7, y: center.y + dy }, { x: center.x + dx, y: center.y + dy - 10 }, { x: center.x + dx + 7, y: center.y + dy }], i % 2 ? 0x76bd4a : 0x3d955c);
        line(g, center, { x: center.x + dx, y: center.y + dy - 5 }, 0x235e4d, 1);
    }
}

export function drawMall(scene) {
    floor(scene);
    architecture(scene);
    for (const item of fixtures) {
        shadow(surface(scene, -200), item.x, item.y, item.width, item.depth);
        if (item.kind === 'cooler') cooler(scene, item);
        else if (item.kind === 'till') till(scene, item);
        else produce(scene, item);
    }
    for (const [x, y] of [[18, 234], [324, 234], [615, 234], [43, 405], [585, 405]]) planter(scene, x, y);
    const g = surface(scene, p(324, 446).y);
    // A low upholstered mall bench, secondary to the shop fronts.
    box(g, 265, 418, 112, 27, 12, c.tealLight, c.teal, c.tealDark);
    box(g, 265, 418, 112, 5, 17, c.tealLight, c.teal, c.tealDark, 12);
    box(g, 264, 418, 5, 30, 7, c.woodLight, c.wood, c.woodDark, 12);
    box(g, 373, 418, 5, 30, 7, c.woodLight, c.wood, c.woodDark, 12);
}
