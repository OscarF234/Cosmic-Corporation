// All units share a 180 x 112 footprint. These parts are drawn once per layout,
// not every frame. Keep detail in the product texture, not in the housing.
const outline = 0x101c2d;
const windowColor = 0x102637;

export const machineThemes = [
    { body: 0x31594e, top: 0x527c69, shade: 0x244239, neon: 0x77edaa, secondary: 0x60dae1 },
    { body: 0x624254, top: 0x896275, shade: 0x442f43, neon: 0xff819e, secondary: 0x9adbea },
    { body: 0x71523a, top: 0x96754c, shade: 0x4d392e, neon: 0xffcd70, secondary: 0xffa45c },
    { body: 0x31596d, top: 0x507e92, shade: 0x244052, neon: 0x63e0e7, secondary: 0x7cafff },
    { body: 0x68503c, top: 0x8b7051, shade: 0x493b30, neon: 0xffad62, secondary: 0xbcec71 },
    { body: 0x50466a, top: 0x73658e, shade: 0x38324e, neon: 0xbb9aff, secondary: 0x76e1ed },
    { body: 0x60435f, top: 0x886583, shade: 0x452f47, neon: 0xf795da, secondary: 0x95cdff },
];

// Reusable asset recipes. Coordinates are local to a production fixture.
// The display window is deliberately the largest unbroken area in each unit.
export const machineDesigns = [
    { name: 'Produce chamber', product: { x: 69, y: 16, size: 64 }, parts: [
        { type: 'pipe', x: 20, y: 70, width: 40, height: 12 },
        { type: 'panel', x: 4, y: 35, width: 31, height: 63 },
        { type: 'panel', x: 44, y: 4, width: 124, height: 94 },
        { type: 'window', x: 54, y: 14, width: 104, height: 70 },
        { type: 'light', x: 12, y: 46, width: 5, height: 40, secondary: true },
        { type: 'light', x: 58, y: 8, width: 93, height: 3 },
    ] },
    { name: 'Cold processing case', product: { x: 63, y: 35, size: 56 }, parts: [
        { type: 'panel', x: 5, y: 55, width: 29, height: 45 },
        { type: 'panel', x: 17, y: 24, width: 154, height: 76 },
        { type: 'window', x: 27, y: 33, width: 134, height: 60 },
        { type: 'panel', x: 113, y: 11, width: 47, height: 14 },
        { type: 'light', x: 32, y: 27, width: 123, height: 3 },
        { type: 'vent', x: 120, y: 14, width: 29, height: 7 },
    ] },
    { name: 'Oven and flour store', product: { x: 34, y: 24, size: 64 }, parts: [
        { type: 'panel', x: 8, y: 8, width: 116, height: 93 },
        { type: 'window', x: 19, y: 23, width: 94, height: 67 },
        { type: 'panel', x: 131, y: 52, width: 43, height: 49 },
        { type: 'panel', x: 128, y: 46, width: 49, height: 10 },
        { type: 'light', x: 25, y: 15, width: 81, height: 3 },
        { type: 'vent', x: 142, y: 70, width: 22, height: 15 },
    ] },
    { name: 'Twin tanks and bottler', product: { x: 99, y: 34, size: 58 }, parts: [
        { type: 'pipe', x: 22, y: 75, width: 93, height: 10 },
        { type: 'panel', x: 5, y: 19, width: 29, height: 81 },
        { type: 'panel', x: 40, y: 5, width: 32, height: 95 },
        { type: 'panel', x: 83, y: 25, width: 91, height: 75 },
        { type: 'window', x: 91, y: 32, width: 75, height: 62 },
        { type: 'light', x: 14, y: 31, width: 6, height: 54 },
        { type: 'light', x: 49, y: 19, width: 6, height: 66, secondary: true },
    ] },
    { name: 'Hopper and packager', product: { x: 88, y: 36, size: 58 }, parts: [
        { type: 'panel', x: 18, y: 33, width: 29, height: 67 },
        { type: 'panel', x: 5, y: 5, width: 72, height: 34 },
        { type: 'panel', x: 65, y: 27, width: 110, height: 73 },
        { type: 'window', x: 74, y: 34, width: 92, height: 62 },
        { type: 'light', x: 14, y: 30, width: 52, height: 3, secondary: true },
        { type: 'light', x: 23, y: 46, width: 4, height: 38 },
    ] },
    { name: 'Fabrication plinth', product: { x: 77, y: 34, size: 58 }, parts: [
        { type: 'panel', x: 8, y: 15, width: 32, height: 87 },
        { type: 'panel', x: 29, y: 26, width: 138, height: 76 },
        { type: 'window', x: 48, y: 32, width: 109, height: 62 },
        { type: 'light', x: 14, y: 23, width: 5, height: 65 },
        { type: 'light', x: 54, y: 96, width: 96, height: 3, secondary: true },
    ] },
    { name: 'Garment press and storage', product: { x: 67, y: 17, size: 70 }, parts: [
        { type: 'panel', x: 36, y: 3, width: 134, height: 98 },
        { type: 'window', x: 47, y: 15, width: 111, height: 75 },
        { type: 'panel', x: 4, y: 56, width: 26, height: 45 },
        { type: 'light', x: 53, y: 8, width: 98, height: 3 },
        { type: 'light', x: 11, y: 64, width: 4, height: 25, secondary: true },
    ] },
];

export function drawBeveledPanel(g, x, y, width, height, theme) {
    g.fillStyle(outline).fillRect(x, y, width, height);
    g.fillStyle(theme.body).fillRect(x + 2, y + 2, width - 4, height - 4);
    g.fillStyle(theme.top).fillRect(x + 2, y + 2, width - 4, 3);
    g.fillStyle(theme.shade).fillRect(x + 2, y + height - 7, width - 4, 5);
}

export function drawLightStrip(g, x, y, width, height, color) {
    // A restrained two-step glow works in Canvas and WebGL without bloom filters.
    g.fillStyle(color, .07).fillRect(x - 3, y - 3, width + 6, height + 6);
    g.fillStyle(color, .18).fillRect(x - 1, y - 1, width + 2, height + 2);
    g.fillStyle(color).fillRect(x, y, width, height);
}

export function drawModularMachine(g, fixture, index) {
    const theme = machineThemes[index], design = machineDesigns[index];
    const { x, y } = fixture;
    g.fillStyle(outline, .3).fillRoundedRect(x + 5, y + 104, 172, 9, 4);
    for (const part of design.parts) {
        const px = x + part.x, py = y + part.y;
        const color = part.secondary ? theme.secondary : theme.neon;
        if (part.type === 'panel' || part.type === 'pipe') {
            drawBeveledPanel(g, px, py, part.width, part.height, theme);
        } else if (part.type === 'window') {
            g.fillStyle(outline).fillRect(px, py, part.width, part.height);
            g.fillStyle(windowColor).fillRect(px + 2, py + 2, part.width - 4, part.height - 4);
            g.fillStyle(theme.neon, .06).fillRect(px + 3, py + 3, part.width - 6, part.height - 6);
            drawLightStrip(g, px + 7, py + part.height - 4, part.width - 14, 2, theme.secondary);
        } else if (part.type === 'light') {
            drawLightStrip(g, px, py, part.width, part.height, color);
        } else if (part.type === 'vent') {
            for (let i = 0; i < 3; i++) g.fillStyle(outline, .6).fillRect(px, py + i * 4, part.width, 2);
        }
    }
    drawBeveledPanel(g, x + 4, y + 100, 174, 10, theme);
}

export function machineProductSlot(fixture, index) {
    const slot = machineDesigns[index].product;
    return { x: fixture.x + slot.x, y: fixture.y + slot.y, width: slot.size, height: slot.size };
}

export function drawConveyor(g, fixture, phase, index) {
    const { x, y, width, height } = fixture, beltY = y + height + 2;
    g.fillStyle(outline).fillRect(x, beltY, width, 8);
    g.fillStyle(0x3f5867).fillRect(x + 2, beltY + 2, width - 4, 3);
    for (let i = 0; i < 7; i++) {
        const at = (i * 27 + phase * 27) % (width - 8);
        g.fillStyle(0x6e8995).fillRect(x + 4 + at, beltY + 2, 3, 3);
    }
    // A single small indicator ties motion to processing speed without obscuring products.
    g.fillStyle(machineThemes[index].neon).fillRect(x + 6, beltY + 6, 18, 1);
}
