import { shipColors as c, pixel, frame, crate } from './shipPixelArt.js';

// One pixel grid and shared material ramps; each department changes its fixtures,
// lighting and equipment rather than just recolouring the same room.
export const roomThemes = {
    fruit: { wall: 0x254947, shade: 0x163334, floor: 0x739689, accent: 0x86dc8b, metal: 0xa27a48, light: 0xc8efad },
    meat: { wall: 0x49334d, shade: 0x29253c, floor: 0x838999, accent: 0xf090a2, metal: 0x6d859d, light: 0xbdeef3 },
    bakery: { wall: 0x514034, shade: 0x332933, floor: 0xac9173, accent: 0xecc477, metal: 0xb18351, light: 0xffdca0 },
    beverage: { wall: 0x253e58, shade: 0x192d44, floor: 0x6e96a5, accent: 0x76dbe4, metal: 0x5889a2, light: 0xa9eff1 },
    snack: { wall: 0x49374b, shade: 0x2b283e, floor: 0x9b8494, accent: 0xffb06e, metal: 0xaa6b70, light: 0xffe1ad },
    footwear: { wall: 0x393650, shade: 0x242b40, floor: 0x9b9bb4, accent: 0xb9a4ec, metal: 0x8c83ab, light: 0xe3def4 },
    clothing: { wall: 0x4e364b, shade: 0x2d293e, floor: 0xa48b9f, accent: 0xe7a8ce, metal: 0xa77798, light: 0xf6d6e5 },
    stockroom: { wall: 0x303d53, shade: 0x1c2b40, floor: 0x79869d, accent: 0x999fca, metal: 0x617692, light: 0xc6d8df },
};
const themeFor = id => roomThemes[id] ?? roomThemes.stockroom;

function vent(g, x, y, width = 32) {
    frame(g, x, y, width, 12, 0x172a3c, 0x60788a, 2);
    for (let px = x + 4; px < x + width - 3; px += 5) pixel(g, px, y + 3, 2, 6, 0x77949d);
}
function hazard(g, x, y, width) {
    pixel(g, x, y, width, 7, 0xe3b85d);
    for (let px = x + 3; px < x + width - 6; px += 16) {
        pixel(g, px, y, 6, 3, 0x263143); pixel(g, px + 3, y + 3, 6, 4, 0x263143);
    }
}
function plant(g, x, y, large = false) {
    const height = large ? 28 : 16;
    frame(g, x - 7, y, 16, 12, 0x92754e);
    pixel(g, x - 5, y + 2, 12, 3, 0xc4a574);
    pixel(g, x, y - height, 3, height, 0x5caa72);
    pixel(g, x - 9, y - height + 6, 10, 5, 0x438a60);
    pixel(g, x - 6, y - height + 3, 7, 4, 0xa1d67e);
    pixel(g, x + 2, y - height + 10, 10, 6, 0x4eaf73);
    pixel(g, x + 3, y - height + 8, 6, 3, 0xa1d67e);
}

export function drawRoomShell(g, deck, locked = false, modular = false) {
    const { x, y, width, walkY } = deck, theme = themeFor(deck.id);
    frame(g, x - 12, y - 18, width + 24, deck.height + 36, 0x435c75, c.ink, 5);
    pixel(g, x - 8, y - 14, width + 16, 3, 0x829bac);
    frame(g, x - 4, y - 4, width + 8, deck.height + 8, locked ? 0x253346 : theme.wall, c.ink, 4);
    if (modular) {
        // Fresh Picks supplies walls and the walking deck as separate PNGs.
        // Leave only the cutaway frame and shared airlock access underneath.
        const platformX = deck.side === 'right' ? x - 12 : 188;
        frame(g, platformX, walkY + 2, x + width + 12 - platformX, 23, 0x354a65);
        pixel(g, platformX + 2, walkY + 2, x + width + 8 - platformX, 2, 0x637c94);
        return;
    }
    pixel(g, x, y, width, 5, locked ? 0x556879 : theme.accent);
    pixel(g, x, y + 5, width, 10, locked ? 0x1b283c : theme.shade);
    // Recessed wall panels, rivets and a ceiling service trunk.
    for (let px = x + 8; px < x + width - 16; px += 136) {
        pixel(g, px, y + 18, 2, 94, locked ? 0x19283b : theme.shade);
        pixel(g, px + 3, y + 18, 1, 94, 0xc0d8d8, 0.09);
        pixel(g, px + 7, y + 22, 2, 2, 0xa8b8b8, 0.4);
        frame(g, px + 12, y + 11, 52, 6, locked ? 0x3c5165 : theme.light);
        if (!locked) {
            pixel(g, px + 10, y + 18, 56, 16, theme.light, 0.055);
            pixel(g, px + 18, walkY - 10, 38, 6, theme.light, 0.07);
        }
    }
    frame(g, x + 8, y + 19, width - 16, 6, 0x1b3042, 0x425f70, 1);
    for (let px = x + 70; px < x + width - 50; px += 136) pixel(g, px, y + 18, 4, 8, 0x8c9da5);
    // Dark back edge, pale walking surface and an exposed deck beam.
    pixel(g, x, walkY - 12, width, 8, theme.shade);
    pixel(g, x, walkY - 4, width, 16, locked ? 0x526273 : theme.floor);
    pixel(g, x, walkY - 4, width, 2, locked ? 0x75828a : 0xd7d0ba);
    for (let px = x + 4; px < x + width; px += 32) pixel(g, px, walkY + 1, 1, 9, 0x283c4b, 0.5);
    const platformX = deck.side === 'right' ? deck.x - 12 : 188;
    frame(g, platformX, walkY + 12, x + width + 12 - platformX, 13, 0x506984);
    pixel(g, platformX + 3, walkY + 14, x + width + 6 - platformX, 3, 0x9bafba);
    for (let px = platformX + 12; px < x + width; px += 64) pixel(g, px, walkY + 20, 5, 2, 0x23394d);
}

export function drawLockedRoom(g, deck, index) {
    const { x, y } = deck;
    // Sealed service door with dim amber indicators.
    frame(g, x + 190, y + 50, 196, 72, 0x17283a, 0x617487, 3);
    for (let py = y + 56; py < y + 117; py += 8) {
        pixel(g, x + 195, py, 186, 3, 0x405368);
        pixel(g, x + 195, py + 3, 186, 3, 0x2e4055);
    }
    frame(g, x + 267, y + 73, 42, 20, 0x1a2b3e, 0x748492, 2);
    pixel(g, x + 276, y + 80, 24, 4, 0x987b46);
    hazard(g, x + 190, y + 114, 196);
    frame(g, x + 404, y + 76, 20, 30, 0x1a2a3d, 0x506678);
    pixel(g, x + 410, y + 82, 8, 4, 0xc79b57);
    // Different fit-out stages stop closed rooms from feeling like cloned shutters.
    if (index % 3 === 0) {
        for (const offset of [512, 538, 566]) crate(g, x + offset, y + 103);
        crate(g, x + 524, y + 85); crate(g, x + 552, y + 85);
        frame(g, x + 690, y + 58, 84, 62, 0x334a5a, 0x516b7e, 3);
        vent(g, x + 708, y + 70, 48);
        pixel(g, x + 702, y + 100, 58, 3, 0x7d8876);
    } else if (index % 3 === 1) {
        for (const px of [x + 500, x + 660]) pixel(g, px, y + 48, 5, 76, 0x6c7e86);
        for (const py of [y + 58, y + 90, y + 117]) {
            pixel(g, x + 497, py, 172, 5, 0x869494);
            pixel(g, x + 500, py + 5, 164, 2, 0x23384b);
        }
        crate(g, x + 518, y + 70); crate(g, x + 603, y + 98);
        hazard(g, x + 488, y + 116, 186);
    } else {
        frame(g, x + 506, y + 94, 146, 9, 0x8f795b);
        for (const px of [x + 515, x + 636]) pixel(g, px, y + 103, 5, 20, 0x40576d);
        frame(g, x + 527, y + 77, 32, 17, 0x456a73);
        pixel(g, x + 572, y + 86, 28, 4, 0xc19462);
        pixel(g, x + 595, y + 81, 5, 10, 0x8d9fa4);
        crate(g, x + 682, y + 104);
    }
    frame(g, x + deck.width - 102, y + 54, 72, 64, 0x1d2e40, 0x4d6375, 3);
    vent(g, x + deck.width - 92, y + 65, 52);
    pixel(g, x + deck.width - 75, y + 96, 6, 6, 0xa3854a);
}

export function drawReservedStall(g, r, available) {
    frame(g, r.x, r.y, r.width, r.height, 0x24384b, 0x4d6679, 2);
    for (let py = r.y + 5; py < r.y + 39; py += 7) {
        pixel(g, r.x + 4, py, r.width - 8, 3, 0x354b5e);
        pixel(g, r.x + 4, py + 3, r.width - 8, 2, 0x1c3043);
    }
    hazard(g, r.x + 3, r.y + 40, r.width - 6);
    frame(g, r.x + 47, r.y + 12, 26, 21, available ? 0x44776c : 0x304153, 0x6c8190, 2);
    if (available) { pixel(g, r.x + 53, r.y + 21, 14, 3, c.cream); pixel(g, r.x + 59, r.y + 16, 3, 13, c.cream); }
    else { frame(g, r.x + 55, r.y + 16, 10, 8, 0x24384b, 0x9eacb2, 2); pixel(g, r.x + 53, r.y + 22, 14, 7, 0x9eacb2); }
}

export function drawShopFixture(g, r, id) {
    const t = themeFor(id), { x, y, width, height } = r;
    pixel(g, x - 3, y + height - 1, width + 8, 6, 0x101d2e, 0.65);
    frame(g, x, y, width, height, t.metal, c.ink, 3);
    pixel(g, x + 3, y + 2, width - 6, 3, t.light);
    pixel(g, x + 3, y + 5, width - 6, 33, t.shade);
    pixel(g, x + 3, y + 38, width - 6, 8, t.accent);
    pixel(g, x + 6, y + 45, width - 12, 2, t.shade);
    for (const px of [x + 5, x + width - 10]) pixel(g, px, y + height, 5, 3, 0x172a3c);
    if (id === 'fruit') {
        for (let px = x + 12; px < x + width - 6; px += 25) pixel(g, px, y + 39, 2, 6, 0x6a6845);
        frame(g, x - 7, y + 11, 8, 22, 0x437d71, c.ink, 2);
        pixel(g, x - 5, y + 14, 3, 14, 0x9ce1b0);
    } else if (id === 'meat' || id === 'beverage') {
        pixel(g, x + 3, y + 5, width - 6, 2, 0x9ce4ed);
        for (let px = x + 7; px < x + width - 5; px += 8) pixel(g, px, y + 40, 3, 4, 0x345569);
        pixel(g, x + width - 10, y + 39, 4, 3, 0x9de2cc);
    } else if (id === 'bakery') {
        pixel(g, x + 3, y + 38, width - 6, 2, 0xffe2a0);
        for (let px = x + 8; px < x + width - 8; px += 24) frame(g, px, y + 41, 15, 5, 0x876248, 0x5d493b, 1);
    } else if (id === 'snack') {
        pixel(g, x - 3, y + 3, 3, 39, 0xea9a65); pixel(g, x + width, y + 3, 3, 39, 0xea9a65);
    } else if (id === 'footwear') {
        pixel(g, x + 4, y + 38, width - 8, 2, 0xe7e3ef);
        for (let px = x + 13; px < x + width - 6; px += 30) pixel(g, px, y + 41, 12, 2, 0x706485);
    } else if (id === 'clothing') {
        pixel(g, x + 4, y - 5, width - 8, 3, 0xc7b7ce);
        for (let px = x + 11; px < x + width - 4; px += 24) {
            pixel(g, px, y - 3, 2, 4, 0xefe0de); pixel(g, px - 3, y, 8, 1, 0xefe0de);
        }
    }
}

export function drawDepartmentEquipment(g, deck) {
    const t = themeFor(deck.id), x = deck.x + deck.width - 114, y = deck.y + 42;
    pixel(g, x - 3, y + 78, 104, 5, 0x101e30, 0.7);
    if (deck.id === 'fruit') {
        frame(g, x, y + 8, 96, 70, 0x305b52, c.ink, 3);
        for (const py of [y + 32, y + 61]) {
            pixel(g, x + 5, py + 13, 86, 4, 0x779286);
            plant(g, x + 20, py); plant(g, x + 48, py); plant(g, x + 76, py);
        }
        pixel(g, x + 4, y + 5, 88, 3, 0xc8eeb8);
        frame(g, x + 75, y + 76, 18, 10, 0x438983, c.ink, 2);
    } else if (deck.id === 'meat') {
        frame(g, x, y, 96, 82, 0x647d93, c.ink, 3);
        frame(g, x + 7, y + 17, 82, 58, 0x263a50, 0x9eb9c3, 3);
        pixel(g, x + 46, y + 20, 3, 51, 0x78959e);
        pixel(g, x + 38, y + 40, 3, 14, c.cream); pixel(g, x + 54, y + 40, 3, 14, c.cream);
        vent(g, x + 14, y + 3, 68);
        pixel(g, x + 10, y + 21, 76, 4, 0x83cfdf);
    } else if (deck.id === 'bakery') {
        frame(g, x, y, 96, 82, 0x95765a, c.ink, 3);
        for (const py of [y + 10, y + 42]) {
            frame(g, x + 8, py, 64, 25, 0x332b33, 0xb49b7a, 2);
            pixel(g, x + 12, py + 13, 56, 7, 0xc57f45);
            for (let px = x + 17; px < x + 65; px += 16) { pixel(g, px, py + 9, 10, 6, 0xe9be78); pixel(g, px + 2, py + 7, 6, 2, 0xffdda1); }
            pixel(g, x + 77, py + 3, 7, 7, c.gold); pixel(g, x + 78, py + 15, 5, 3, c.coral);
        }
        pixel(g, x + 19, y + 75, 53, 3, 0x372d35);
    } else if (deck.id === 'beverage') {
        frame(g, x, y, 96, 82, 0x4d6c86, c.ink, 3);
        for (let i = 0; i < 3; i++) {
            const px = x + 10 + i * 26, color = [0x8acbad, 0xd294c0, 0xe6b25c][i];
            frame(g, px, y + 9, 22, 35, color, c.ink, 2);
            pixel(g, px + 3, y + 12, 4, 21, t.light);
            pixel(g, px + 6, y + 44, 10, 5, 0xc0d5dc);
            pixel(g, px + 12, y + 49, 4, 9, 0x233d52);
        }
        frame(g, x + 7, y + 64, 82, 9, 0x20364b, 0x9bafb9, 2);
        pixel(g, x + 12, y + 77, 72, 3, c.cyan);
    } else if (deck.id === 'snack') {
        frame(g, x, y, 96, 82, 0xbd7d5d, c.ink, 3);
        frame(g, x + 7, y + 7, 62, 55, 0x1c3046, 0xe4b77d, 2);
        for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
            const px = x + 13 + col * 13, py = y + 13 + row * 15;
            frame(g, px, py, 9, 11, [0xebac63, 0x8bb6c0, 0xc992ab, 0x96bd83][(row + col) % 4], c.ink, 1);
            pixel(g, px + 2, py + 2, 4, 2, c.cream);
        }
        frame(g, x + 75, y + 24, 12, 20, 0x2f4e60); pixel(g, x + 78, y + 29, 6, 3, c.cyan);
        frame(g, x + 19, y + 66, 46, 10, 0x1b3044);
    } else if (deck.id === 'footwear') {
        frame(g, x, y, 96, 82, 0x918ca9, c.ink, 3);
        frame(g, x + 7, y + 8, 82, 64, 0x45435b, 0xb4acc9, 2);
        for (const py of [y + 28, y + 57]) {
            pixel(g, x + 11, py + 9, 74, 3, 0xd4ccdd);
            for (const px of [x + 17, x + 53]) {
                pixel(g, px + 1, py - 9, 12, 11, 0xbdb4d6);
                frame(g, px, py, 24, 8, 0x68637d, c.ink, 2);
                pixel(g, px + 2, py + 5, 20, 2, c.cream);
            }
        }
    } else if (deck.id === 'clothing') {
        frame(g, x, y, 57, 82, 0xbaa1bb, c.ink, 3);
        for (let px = x + 5; px < x + 51; px += 9) { pixel(g, px, y + 9, 7, 67, 0x775071); pixel(g, px, y + 9, 2, 64, 0xb57fa3); }
        pixel(g, x + 5, y + 5, 47, 3, 0xd9c6d0);
        // Dress form, stand and deliberately faceless wooden mannequin.
        pixel(g, x + 73, y + 69, 3, 10, 0xbfa3a9); pixel(g, x + 65, y + 78, 20, 3, 0x263548);
        frame(g, x + 68, y + 17, 13, 12, 0xdbbd9e);
        pixel(g, x + 65, y + 31, 20, 20, 0xd498bf);
        pixel(g, x + 61, y + 50, 28, 19, 0xa5719c);
        pixel(g, x + 68, y + 34, 3, 28, 0xf0c9dc);
    }
}
