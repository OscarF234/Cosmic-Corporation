import { pixel, shipColors } from './shipPixelArt.js';

// Three steady layers move left while the ship travels right. Fixed seeds and
// wrapping avoid flicker, random popping and a growing number of objects.
export const SPACE_WIDTH = 4400;
export const SPACE_LEFT = -1600;
export const SPACE_STARS = Object.freeze(Array.from({ length: 180 }, (_, i) => {
    const layer = i % 3;
    return Object.freeze({ x: (i * 193 + 37) % SPACE_WIDTH, y: (i * 97 + 19) % 1550 - 100,
        speed: [12, 25, 44][layer], size: layer === 2 && i % 4 === 0 ? 2 : 1,
        length: [1, 2, 4][layer], color: [0x394c69, 0x6a819b, 0xb7d3de][layer] });
}));

export function spaceStarX(star, seconds) {
    const position = star.x - Math.max(0, seconds) * star.speed;
    return ((position % SPACE_WIDTH) + SPACE_WIDTH) % SPACE_WIDTH + SPACE_LEFT;
}

function planet(g, x, y, radius, colors) {
    // Stepped scanlines form a crisp silhouette; broad three-colour regions
    // replace noisy texture and per-pixel gradient shading.
    for (let row = -radius; row < radius; row += 4) {
        const half = Math.floor(Math.sqrt(Math.max(0, radius * radius - row * row)) / 4) * 4;
        if (!half) continue;
        const shade = row < -radius / 4 ? colors[0] : row < radius / 3 ? colors[1] : colors[2];
        pixel(g, x - half, y + row, half * 2, 4, shade);
        const rim = Math.min(half, 12 + Math.floor((row + radius) / 24) * 4);
        pixel(g, x + half - rim, y + row, rim, 4, colors[2]);
        if (row > -radius / 2 && row < -radius / 2 + 12) pixel(g, x - half + 4, y + row, Math.max(0, half - 12), 4, colors[0]);
    }
}

export function drawSpaceBackground(g, seconds, generatedArt = false) {
    g.clear();
    if (generatedArt) {
        for (const star of SPACE_STARS) pixel(g, Math.round(spaceStarX(star, seconds) / 2) * 2, Math.round(star.y / 2) * 2, Math.max(2, star.length), 2, star.color);
        return;
    }
    pixel(g, -2000, -1000, 6500, 3400, shipColors.space);
    // Three low-contrast cloud masses, with stepped irregular edges instead of
    // rectangular gradient bands or noisy per-pixel speckling.
    for (const [cx, cy, rx, ry, color] of [
        [1856, 208, 704, 352, 0x131e33], [1888, 176, 560, 272, 0x172339], [1920, 160, 400, 192, 0x1c2a40],
    ]) {
        for (let row = -ry; row < ry; row += 16) {
            const half = Math.floor(Math.sqrt(Math.max(0, 1 - row * row / (ry * ry))) * rx / 16) * 16;
            const offset = Math.round(Math.sin(row / 72) * 3) * 16;
            if (half > 0) pixel(g, cx - half + offset, cy + row, half * 2, 16, color);
        }
    }
    for (const star of SPACE_STARS) pixel(g, spaceStarX(star, seconds), star.y, star.length, star.size, star.color);
    const drift = Math.sin(Math.max(0, seconds) / 150) * 14;
    planet(g, 2072 + drift, 157, 34, [0x718b96, 0x465e76, 0x293e59]);
    planet(g, 1816 + drift, 314, 146, [0x5f8a9b, 0x3a627e, 0x253f60]);
    // A few wide cloud bands make the planet read at overview scale.
    pixel(g, 1712 + drift, 268, 172, 8, 0x81a0a3, 0.7);
    pixel(g, 1688 + drift, 280, 128, 4, 0x81a0a3, 0.6);
    // Distant traffic, deliberately much smaller and darker than customer ships.
    const trafficX = ((2490 - seconds * 4) % 4400 + 4400) % 4400 - 1000;
    pixel(g, trafficX, 32, 38, 7, 0x4e657b);
    pixel(g, trafficX + 8, 27, 20, 5, 0x657a8a);
    pixel(g, trafficX + 38, 34, 8, 3, 0x718795);
    pixel(g, trafficX - 8, 34, 8, 2, 0x7a769b);
}
