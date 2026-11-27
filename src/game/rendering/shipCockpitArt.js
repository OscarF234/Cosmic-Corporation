import { shipColors as c, frame, pixel, pixelPerson } from './shipPixelArt.js';

// A visual crew room; customer routing and the cargo elevator stay unchanged.
export function drawCockpit(g, deck) {
    const { x, y, width, walkY } = deck, end = x + width;
    frame(g, x - 12, y - 18, width + 24, 172, c.hull, c.ink, 5);
    frame(g, x - 4, y - 4, width + 8, 144, 0x263e54, c.ink, 4);
    pixel(g, x, y, width, 5, c.cyan);
    // Forward observation glass and a restrained navigation star chart.
    frame(g, end - 236, y + 24, 210, 58, 0x0c1b33, c.edge, 4);
    pixel(g, end - 230, y + 29, 198, 4, 0x3a6b83);
    for (let i = 0; i < 12; i++) pixel(g, end - 223 + (i * 43) % 181, y + 39 + (i * 17) % 32, 2, 2, c.light);
    pixel(g, end - 168, y + 28, 4, 50, c.edge);
    pixel(g, end - 96, y + 28, 4, 50, c.edge);
    frame(g, x + 24, y + 63, 120, 44, 0x15283c, c.edge, 3);
    for (let i = 0; i < 5; i++) {
        pixel(g, x + 34, y + 72 + i * 6, 40 + i * 9, 2, i % 2 ? c.cyan : c.teal);
        pixel(g, x + 124, y + 71 + i * 6, 5, 3, i % 2 ? c.gold : c.green);
    }
    // Central plotting desk: a physical chart table and broad cel-lit glass.
    const chartX = x + 218;
    frame(g, chartX, y + 59, 274, 57, 0x3d6874, c.ink, 3);
    frame(g, chartX + 7, y + 65, 260, 43, 0x18364b, 0x84b7b9, 2);
    for (let px = chartX + 15; px < chartX + 264; px += 24) pixel(g, px, y + 69, 1, 35, 0x385d70);
    for (let py = y + 72; py < y + 104; py += 10) pixel(g, chartX + 10, py, 252, 1, 0x385d70);
    for (let i = 0; i < 7; i++) {
        const px = chartX + 23 + i * 33, py = y + 80 + (i % 3) * 6;
        pixel(g, px, py, 5, 5, i === 6 ? c.gold : c.cyan);
        if (i < 6) pixel(g, px + 5, py + 2, 28, 1, 0x74b3ab);
    }
    pixel(g, chartX + 9, y + 113, 256, 3, 0x92c6c1);
    for (const offset of [186, 94]) {
        frame(g, end - offset, y + 90, 66, 27, 0x57788a, c.ink, 3);
        frame(g, end - offset + 8, y + 81, 48, 18, 0x15283c, c.edge, 2);
        pixel(g, end - offset + 12, y + 85, 40, 5, c.cyan);
        for (let key = 0; key < 5; key++) pixel(g, end - offset + 10 + key * 9, y + 104, 5, 3, key === 4 ? c.coral : c.cream);
    }
    pixel(g, x, walkY - 4, width, 16, 0x728b94);
    frame(g, x - 12, walkY + 12, width + 24, 13, 0x5a7189);
    if (deck.access === 'corridor') {
        frame(g, x - 12, y + 74, 26, 54, 0x15283c, c.edge, 3);
        pixel(g, x - 7, y + 80, 16, 3, c.cyan);
        pixel(g, x - 6, walkY - 4, 14, 4, c.light);
    } else {
        // The starter cockpit uses a short cargo ladder until the wing opens.
        frame(g, x - 66, y - 46, 34, 174, 0x1c2c42, c.ink, 3);
        pixel(g, x - 61, y - 40, 3, 160, c.edge);
        pixel(g, x - 40, y - 40, 3, 160, c.edge);
        for (let rung = y - 34; rung < walkY; rung += 12) pixel(g, x - 58, rung, 18, 3, c.gold);
    }
}

export function drawPilot(g, deck) {
    pixelPerson(g, { id: 9000, role: 'pilot', walking: false, working: true, walkTime: 0, facing: 1 }, 0);
    g.setPosition(deck.x + deck.width - 143, deck.walkY).setDepth(20);
}
