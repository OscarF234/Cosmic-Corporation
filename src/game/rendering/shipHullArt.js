import { shipFloors, shipHullSections, shipCockpit, shipBoosters } from '../data/spaceship.js';
import { shipColors as c, pixel, frame } from './shipPixelArt.js';

// Original modular freighter: broad engine pods, a recessed shuttle berth and
// a stepped forward bridge. All plating follows the actual purchased hull size.
// Rasterised plates keep the hull silhouette crisp at the same density as the rooms.
function plate(g, points, color) {
    const top = Math.min(...points.map(p => p[1])), bottom = Math.max(...points.map(p => p[1]));
    for (let y = top; y < bottom; y += 4) {
        const intersections = [];
        for (let i = 0; i < points.length; i++) {
            const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
            if ((ay <= y && by > y) || (by <= y && ay > y)) intersections.push(ax + (y - ay) / (by - ay) * (bx - ax));
        }
        intersections.sort((a, b) => a - b);
        for (let i = 0; i + 1 < intersections.length; i += 2) {
            const x = Math.round(intersections[i] / 4) * 4, end = Math.round(intersections[i + 1] / 4) * 4;
            if (end > x) pixel(g, x, y, end - x, 4, color);
        }
    }
}
export function shipHullOutline(simulation) {
    const top = simulation.selectedShip === 1 ? 646 : 224;
    return [[174,top],[330,top],[470,top-96],[1720,top-96],[2020,top],
        [2304,top+76],[2496,simulation.selectedShip === 1 ? 990 : 780],[2392,1190],[2216,1296],
        [1792,1376],[700,1376],[390,1280],[174,1226]];
}
export function drawShipHull(g, simulation, structureOnly = false) {
    const satellite = simulation.selectedShip === 1, top = satellite ? 646 : 224;
    const accent = satellite ? 0x9b7cb8 : 0x538fa2;
    // Swept dorsal armour, a pointed bow and a deep ventral keel frame the cutaway.
    // The hull never changes when an individual department is fitted out.
    const outline = shipHullOutline(simulation);
    plate(g, outline, c.ink);
    plate(g, outline.map(([x,y]) => [x < 1300 ? x + 8 : x - 8, y < 900 ? y + 8 : y - 8]), 0x405a76);
    if (structureOnly) {
        // Large quiet plates frame the cutaway. Seams follow deck structure;
        // vents and machinery are separate PNGs at a handful of service points.
        plate(g, [[470,top-84],[1708,top-84],[1910,top-16],[390,top-16]], 0x5a6b86);
        plate(g, [[620,top-72],[1532,top-72],[1700,top-24],[552,top-24]], 0x40516d);
        for (const x of [930, 1410]) pixel(g, x, top - 70, 2, 44, 0x2d3a54);
        for (const y of (satellite ? [840, 1032, 1206] : [480, 660, 840, 1032, 1206])) {
            const height = y === 840 ? 100 : y === 1206 ? 34 : 30;
            frame(g, 190, y, 2110, height, 0x354a65, 0x20283e, 2);
            pixel(g, 194, y + 2, 2102, 2, 0x637c94);
            for (const x of [694, 1340, 1900]) pixel(g, x, y + 6, 2, height - 10, 0x27364c);
        }
        plate(g, [[438,1280],[2220,1280],[1788,1364],[704,1364]], 0x27364c);
        plate(g, [[760,1296],[2000,1296],[1740,1348],[836,1348]], 0x354a65);
        pixel(g, 940, 1296, 630, 2, 0x637c94);
        // One running-light pair, instead of a light on every repeated plate.
        for (const x of [208, 2258]) {
            frame(g, x, 886, 24, 8, 0x20283e, 0x5a6b86, 2);
            pixel(g, x + 6, 888, 12, 2, 0x82d0cb);
        }
        return;
    }
    // Broad armour plates and strong panel breaks, rather than a rectangular frame.
    plate(g, [[470,top-84],[1708,top-84],[1910,top-16],[390,top-16]], 0x678299);
    plate(g, [[620,top-72],[1532,top-72],[1700,top-24],[552,top-24]], accent);
    for (let x = 680; x < 1600; x += 112) {
        pixel(g, x, top - 68, 4, 42, 0x30445e);
        pixel(g, x + 10, top - 61, 6, 4, 0xbed0d1);
    }
    plate(g, [[438,1280],[2220,1280],[1788,1364],[704,1364]], 0x263b55);
    plate(g, [[760,1296],[2000,1296],[1740,1348],[836,1348]], accent);
    for (let x = 880; x < 1700; x += 96) {
        frame(g, x, 1308, 64, 20, 0x182c44, 0x667f94, 2);
        for (let vx = x + 6; vx < x + 58; vx += 8) pixel(g, vx, 1312, 3, 12, 0x6f91a1);
    }
    // Forward sensor blister, armour seams and running lights.
    const bowY = satellite ? 982 : 772;
    plate(g, [[2310,bowY-98],[2468,bowY],[2378,bowY+164],[2310,bowY+176]], 0x243e59);
    frame(g, 2376, bowY - 20, 54, 34, 0x14293f, 0x8aa7b4, 3);
    for (let i = 0; i < 3; i++) pixel(g, 2381 + i * 16, bowY - 15, 12, 23, 0x85d5df);
    pixel(g, 2456, bowY - 8, 12, 6, 0xd6f1d5);
    for (let y = top + 112; y < 1180; y += 84) {
        frame(g, 2302, y, 20, 48, 0x233a52, 0x7995a7, 2);
        pixel(g, 2308, y + 7, 6, 9, y % 3 ? c.cyan : c.coral);
    }
    // The antenna mast, heat radiators and external conduits make function visible.
    frame(g, 1780, top - 94, 24, 78, 0x4e6885, c.ink, 4);
    frame(g, 1750, top - 120, 108, 30, 0x4e6885, c.ink, 4);
    pixel(g, 1792, top - 158, 4, 38, c.light);
    pixel(g, 1768, top - 158, 52, 4, c.edge);
    pixel(g, 1818, top - 160, 6, 6, c.coral);
    for (const x of [350, 1950]) {
        frame(g, x, top - 36, 114, 32, 0x263b53, c.ink, 3);
        for (let vx = x + 8; vx < x + 108; vx += 10) pixel(g, vx, top - 30, 4, 20, 0x7895a1);
    }
    frame(g, 174, top, 64, 1226 - top, 0x263e58, c.ink, 5);
    for (let y = top + 22; y < 1200; y += 72) {
        frame(g, 194, y, 24, 42, 0x39566e, 0x5f7c91, 2);
        pixel(g, 201, y + 8, 5, 20, 0x87b4ae);
    }
    const floors = shipFloors(simulation);
    // Conduits hug each deck rather than floating across open space.
    for (const deck of [...floors, shipCockpit(simulation)]) {
        const end = deck.x + deck.width;
        const x = deck.side === 'right' || deck.id === 'cockpit' ? deck.x - 12 : 196, y = deck.walkY + 28;
        frame(g, x, y - 3, end - x + 4, 12, 0x20344c);
        pixel(g, x + 4, y, end - x - 4, 3, 0x76999d);
        pixel(g, x + 4, y + 5, end - x - 4, 2, 0xc38f67);
        for (let px = x + 16; px < end; px += 48) pixel(g, px, y - 1, 3, 10, c.ink);
    }
    // Aft engines sit outside the full stack of docking ports.
    const boosters = shipBoosters(simulation), lower = boosters[1];
    frame(g, 174, boosters[0] + 76, 22, 120, 0x405776, c.ink, 4);
    frame(g, 174, lower - 44, 22, 120, 0x405776, c.ink, 4);
    pixel(g, 180, lower - 38, 4, 108, 0x7d96ac);
    for (const y of boosters) {
        frame(g, 64, y + 10, 122, 86, 0x4b6380, c.ink, 5);
        frame(g, 86, y, 96, 22, 0x637b93, c.ink, 4);
        frame(g, 86, y + 86, 96, 20, 0x344a64, c.ink, 4);
        pixel(g, 90, y + 5, 84, 3, 0xa5b9c2);
        frame(g, 44, y + 23, 32, 60, 0x7c91a5, c.ink, 4);
        pixel(g, 48, y + 29, 8, 48, 0x2a3d5b);
        pixel(g, 59, y + 29, 5, 48, c.purple);
        frame(g, 114, y + 28, 58, 45, 0x2a405a);
        for (let x = 120; x < 168; x += 9) pixel(g, x, y + 33, 4, 34, 0x6f859a);
        pixel(g, 78, y + 28, 24, 5, c.gold);
        pixel(g, 78, y + 36, 24, 2, 0x9b7359);
        // Fat oxygen/coolant hose loops connect each engine to the hull.
        frame(g, 174, y + 18, 18, 58, 0x466c78);
        pixel(g, 178, y + 22, 5, 49, 0x88bdba);
        for (let py = y + 25; py < y + 72; py += 8) pixel(g, 176, py, 12, 2, 0x263e56);
    }
    for (const dock of simulation.visibleDocks) {
        const y = dock.shuttle.y;
        frame(g, 156, y - 62, 24, 102, 0x314b64, c.ink, 4);
        pixel(g, 158, y - 58, 4, 92, c.cyan);
        for (const railY of [y - 72, y + 48]) {
            frame(g, 94, railY, 88, 12, 0x526d83);
            for (let x = 104; x < 178; x += 16) pixel(g, x, railY + 3, 8, 3, c.gold);
        }
    }

}

export function drawBoosters(g, time, simulation) {
    const pulse = Math.floor(time * 7) % 3;
    for (const y of shipBoosters(simulation)) {
        pixel(g, 16 - pulse * 3, y + 35, 30 + pulse * 3, 36, 0x655b9d);
        pixel(g, 25 - pulse * 2, y + 39, 22 + pulse * 2, 28, 0x83b8d0);
        pixel(g, 34, y + 44, 13, 18, 0xcbf3df);
        pixel(g, 8 - pulse * 2, y + 46, 14, 12, 0x655b9d);
    }
}

export function drawRoomServices(g, deck, width, index) {
    const end = deck.x + width;
    // Small oxygen trunk above the signage, with insulated drops and clamps.
    pixel(g, deck.x + 8, deck.y + 20, width - 16, 3, 0x233847);
    pixel(g, deck.x + 8, deck.y + 20, width - 16, 1, 0x7db4b2);
    for (let x = deck.x + 80; x < end - 12; x += 120) {
        pixel(g, x, deck.y + 18, 3, 7, c.edge);
        pixel(g, x + 3, deck.y + 21, 3, 14, 0x476c78);
    }
    // A restrained service board: visible wires and a breathable-air indicator.
    if (deck.id !== 'stockroom') {
        frame(g, end - 148, deck.y + 63, 36, 38, 0x263d53, 0x688496, 2);
        for (const [offset, color] of [[0, c.gold], [6, c.coral], [12, c.cyan]]) {
            pixel(g, end - 141 + offset, deck.y + 69, 2, 18, color);
            pixel(g, end - 141 + offset, deck.y + 86, 9, 2, color);
        }
        pixel(g, end - 141, deck.y + 94, 5, 3, c.green);
    }
    if (deck.id === 'stockroom') {
        for (let x = end - 80; x < end - 20; x += 20) {
            frame(g, x, deck.y + 64, 14, 42, 0x5a8090);
            pixel(g, x + 3, deck.y + 68, 4, 30, 0x9dc9c3);
            pixel(g, x + 4, deck.y + 61, 6, 3, c.gold);
        }
    }
}
