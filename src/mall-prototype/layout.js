// All layout and walking positions use ordinary floor coordinates, not screen pixels.
export const mall = { width: 660, depth: 460, wallHeight: 90 };

// Parallel axes + vertical height give us an orthographic 2.5D view without 3D tech.
export function project(x, y, height = 0) {
    return { x: (x - y) * 0.866, y: (x + y) * 0.46 - height };
}

export const fixtures = [
    { kind: 'produce', x: 38, y: 50, width: 228, depth: 64, height: 34 },
    { kind: 'island', x: 60, y: 155, width: 112, depth: 46, height: 26 },
    { kind: 'cooler', x: 380, y: 54, width: 226, depth: 72, height: 37 },
    { kind: 'till', x: 239, y: 177, width: 36, depth: 50, height: 29, accent: 0x238f78 },
    { kind: 'till', x: 567, y: 180, width: 36, depth: 50, height: 29, accent: 0xde6473 },
];

// A small presentation loop, not an alternative economy or pathfinding system.
// Pauses at displays and tills let us judge scale, poses and occlusion in motion.
export const customerRoutes = [
    [ [30, 325], [115, 325], [198, 260], [198, 136, 3], [212, 154], [212, 211, 2.4], [211, 275], [335, 325], [620, 325, 1] ],
    [ [620, 365], [525, 300], [527, 152, 3.5], [533, 207, 2.6], [533, 280], [415, 365], [30, 365, 1] ],
    [ [345, 400], [300, 287], [188, 250], [119, 225, 3], [196, 240], [212, 211, 2.2], [216, 280], [80, 400], [345, 400, 2] ],
];

export const workers = [
    { x: 290, y: 165, role: 'fruit', shirt: 0x238f78, skin: 0xf1b887, hair: 0x6b3c32 },
    { x: 619, y: 168, role: 'meat', shirt: 0xde6473, skin: 0x9d624d, hair: 0x302b3c },
];
