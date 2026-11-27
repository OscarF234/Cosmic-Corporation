import { palette as p } from './palette.js';

// Static scenery is drawn once. All solid fixtures come from the simulation's layout.
export function drawWarehouse(g, layout) {
    const { floor, rooms, walls, dividerY, doorCenters, doorWidth, entranceX } = layout;
    const right = floor.x + floor.width;
    const bottom = floor.y + floor.height;
    const rect = (x, y, w, h, color, alpha = 1) => g.fillStyle(color, alpha).fillRect(x, y, w, h);
    const round = (x, y, w, h, r, color, alpha = 1) => g.fillStyle(color, alpha).fillRoundedRect(x, y, w, h, r);
    const ellipse = (x, y, w, h, color, alpha = 1) => g.fillStyle(color, alpha).fillEllipse(x, y, w, h);

    function tiles(area, base, alternate) {
        rect(area.x, area.y, area.width, area.height, base);
        // Large, quiet tiles keep the floor readable without painted queue markings.
        const size = 32;
        for (let y = area.y; y < area.y + area.height; y += size) {
            for (let x = area.x; x < area.x + area.width; x += size) {
                const w = Math.min(size, area.x + area.width - x);
                const h = Math.min(size, area.y + area.height - y);
                if (((x - area.x) / size + (y - area.y) / size) % 2 === 0) rect(x, y, w, h, alternate);
            }
        }
    }

    function wall(x, y, w, h) {
        round(x + 2, y + 5, w, h, 2, p.shadow, 0.1);
        round(x, y, w, h, Math.min(3, w / 2, h / 2), p.wallFace);
        round(x, y - 3, w, Math.max(3, h - 2), Math.min(3, w / 2), p.wall);
        if (w > h) rect(x + 2, y - 3, w - 4, 2, p.wallLight);
        else rect(x, y - 1, 2, h - 2, p.wallLight);
    }

    function plant(x, y, flowering = false) {
        ellipse(x + 2, y + 5, 19, 9, p.shadow, 0.12);
        round(x - 7, y - 4, 14, 13, 4, p.white);
        ellipse(x, y - 4, 14, 6, p.woodDark);
        ellipse(x - 4, y - 12, 11, 17, p.leavesDark);
        ellipse(x + 4, y - 15, 11, 18, p.leaves);
        ellipse(x - 1, y - 20, 10, 14, p.leavesLight);
        if (flowering) {
            for (const [dx, dy, color] of [[-4, -16, p.coralLight], [4, -20, p.gold], [0, -24, p.white]]) {
                ellipse(x + dx, y + dy, 6, 6, color);
                ellipse(x + dx, y + dy, 2, 2, p.gold);
            }
        }
    }

    function crate(x, y, variant = 0) {
        round(x + 2, y + 3, 21, 19, 3, p.shadow, 0.12);
        if (variant === 1) {
            round(x, y, 21, 19, 2, p.wood);
            rect(x + 1, y + 1, 19, 4, p.woodLight);
            rect(x + 9, y, 4, 19, p.floor);
            round(x + 3, y + 8, 6, 5, 1, p.white);
            rect(x + 4, y + 9, 4, 1, p.ink);
            rect(x + 4, y + 11, 3, 1, p.ink);
            return;
        }
        if (variant === 2) {
            round(x, y, 21, 19, 3, p.ink);
            round(x + 1, y, 19, 16, 2, p.storageAlt);
            round(x - 1, y, 23, 4, 2, p.glass);
            round(x + 6, y + 6, 9, 3, 1, p.ink);
            rect(x + 3, y + 12, 15, 1, p.white);
            return;
        }
        round(x, y, 21, 19, 3, p.woodDark);
        round(x + 1, y, 19, 16, 2, p.wood);
        rect(x + 2, y + 1, 17, 3, p.woodLight);
        rect(x + 2, y + 12, 17, 2, p.woodLight);
        round(x + 7, y + 5, 7, 3, 1, p.woodDark);
        // Little apple labels make the stockroom's purpose apparent.
        ellipse(x + 15, y + 9, 4, 4, p.apple);
    }

    // Cutaway shell and differentiated, softly colored support rooms.
    round(floor.x - 9, floor.y - 12, floor.width + 22, floor.height + 31, 12, p.shadow, 0.15);
    round(floor.x - 6, floor.y - 12, floor.width + 12, floor.height + 23, 9, p.white);
    tiles(floor, p.floor, p.floorAlt);
    // Department floor finishes form two commercial bays around the central aisle.
    // The right bay stays neutral until its counter is built.
    layout.shelves.forEach((shelf, index) => {
        const area = layout.departments[index];
        round(area.x, area.y, area.width, area.height, 10, index ? p.meatFloor : p.produceFloor, 0.78);
        rect(area.x + 8, area.y + 6, area.width - 16, 2, p.white, 0.45);
    });
    tiles(rooms.checkout, p.checkoutFloor, p.checkoutAlt);
    tiles(rooms.storage, p.storageFloor, p.storageAlt);
    rect(floor.x, floor.y, floor.width, 5, p.shadow, 0.07);
    rect(floor.x, floor.y, 4, floor.height, p.shadow, 0.04);

    // Low open fixtures keep the produce and staff visible, without overhead canopies.
    (layout.shelves ?? [layout.shelf]).forEach(shelf => {
        const meat = shelf.type === 'meat';
        round(shelf.x + 3, shelf.y + 5, shelf.width, shelf.height, 5, p.shadow, 0.14);
        round(shelf.x, shelf.y, shelf.width, shelf.height, 5, meat ? p.ink : p.woodDark);
        round(shelf.x + 2, shelf.y + 1, shelf.width - 4, shelf.height - 5, 4, meat ? p.white : p.woodLight);
        const depth = shelf.horizontal ? shelf.height : shelf.width;
        const trayDepth = (depth - 12) / 2;
        for (let tray = 0; tray < 2; tray++) {
            if (shelf.horizontal) {
                round(shelf.x + 5, shelf.y + 4 + tray * trayDepth, shelf.width - 12, trayDepth - 2, 4, p.storageAlt);
                rect(shelf.x + 8, shelf.y + 5 + tray * trayDepth, shelf.width - 18, 2, p.glassLight);
            } else {
                round(shelf.x + 4 + tray * trayDepth, shelf.y + 5, trayDepth - 2, shelf.height - 13, 4, p.wood);
                rect(shelf.x + 5 + tray * trayDepth, shelf.y + 7, 2, shelf.height - 19, p.woodDark, 0.28);
            }
        }
        if (meat) {
            // Coral back rail, cream enamel and chilled blue trays form one butcher case.
            round(shelf.x + 2, shelf.y - 3, shelf.width - 4, 7, 3, p.coralDark);
            round(shelf.x + 3, shelf.y - 4, shelf.width - 6, 5, 2, p.coral);
            rect(shelf.x + 6, shelf.y - 3, shelf.width - 12, 1, p.coralLight);
            // Chilled glass lip, metal vents, and a little thermostat.
            round(shelf.x + 3, shelf.y + shelf.height - 8, shelf.width - 6, 5, 2, p.glass);
            rect(shelf.x + 6, shelf.y + shelf.height - 8, shelf.width - 12, 1, p.glassLight);
            for (let x = shelf.x + 7; x < shelf.x + 26; x += 4) rect(x, shelf.y + shelf.height - 4, 2, 1, p.ink);
            round(shelf.x + shelf.width - 17, shelf.y + shelf.height - 7, 11, 5, 1, p.ink);
            rect(shelf.x + shelf.width - 14, shelf.y + shelf.height - 6, 5, 2, p.mintLight);
        } else {
            // A low timber back rail and slatted sides make a substantial produce bin.
            round(shelf.x - 3, shelf.y + 1, 7, shelf.height - 3, 3, p.woodDark);
            round(shelf.x - 3, shelf.y, 5, shelf.height - 5, 2, p.woodLight);
            for (let y = shelf.y + 18; y < shelf.y + shelf.height - 3; y += 18) {
                rect(shelf.x + 2, y, 2, 9, p.wood);
                rect(shelf.x + shelf.width - 4, y, 2, 9, p.woodDark, 0.35);
            }
            round(shelf.x + 4, shelf.y + shelf.height - 7, shelf.width - 8, 4, 1, p.woodDark);
            for (const fraction of [0.25, 0.75]) round(shelf.x + shelf.width * fraction - 4,
                shelf.y + shelf.height - 6, 8, 3, 1, p.floor);
        }
        const labelX = shelf.x + shelf.width / 2 - 10;
        round(labelX, shelf.y + shelf.height - 1, 20, 8, 2, p.white);
        rect(labelX + 5, shelf.y + shelf.height + 2, 10, 2, meat ? p.coral : p.mint);

    });

    for (const counter of layout.cashiers) {
        const { x, y, width, height } = counter;
        round(x + 3, y + 4, width, height, 5, p.shadow, 0.14);
        round(x, y, width, height, 5, p.mint);
        round(x + 2, y + 1, width - 4, height - 5, 4, p.white);
        // A distinct charcoal belt and blue till read as a real checkout table.
        round(x + 5, y + 26, width - 10, height - 32, 3, p.ink);
        for (let beltY = y + 31; beltY < y + height - 9; beltY += 7) rect(x + 6, beltY, width - 12, 1, p.asphalt);
        round(x + 4, y + 6, width - 8, 14, 2, p.ink);
        round(x + 6, y + 8, width - 12, 8, 1, p.glass);
        rect(x + 7, y + 9, width - 15, 2, p.glassLight);
        for (const dx of [7, 10, 13]) rect(x + dx, y + 17, 1.5, 1, p.ink);
        rect(x + 6, y + 26, width - 12, 1, p.coralLight);
        round(x + 5, y + 22, width - 13, 2, 1, p.mintLight);
        ellipse(x + width - 5, y + 21, 3, 3, p.gold);
    }
    layout.storageCrates.forEach((box, index) => crate(box.x, box.y, index % 3));
    // A single low pallet uses the same footprint as the staff navigation obstacle.
    for (let offset = 0; offset < 26; offset += 6) round(right - 54, bottom - 34 + offset, 38, 4, 1, p.wood);
    crate(right - 46, bottom - 37, 1);

    // Perimeter windows and a little greenery add life without cluttering walking routes.
    plant(floor.x + 24, floor.y + 36);
    wall(floor.x - 5, floor.y - 10, floor.width + 10, 10);
    wall(floor.x - 5, floor.y, 5, floor.height);
    wall(right, floor.y, 5, floor.height);
    for (const part of walls) wall(part.x, part.y, part.width, part.height);
    wall(floor.x - 5, bottom, entranceX - 20 - floor.x + 5, 7);
    wall(entranceX + 20, bottom, right - entranceX - 15, 7);
    for (const center of doorCenters) {
        round(center - doorWidth / 2, dividerY - 4, doorWidth, 8, 2, p.white);
        rect(center - doorWidth / 2 + 2, dividerY - 2, doorWidth - 4, 2, p.glass);
    }
    for (let x = floor.x + 60; x < right - 45; x += 112) {
        // Department fascia replaces the window directly behind the butcher case.
        if (layout.shelves.some(shelf => shelf.type === 'meat'
            && x + 46 > shelf.x - 8 && x - 2 < shelf.x + shelf.width + 8)) continue;
        round(x - 2, floor.y - 12, 48, 11, 3, p.ink);
        round(x, floor.y - 11, 44, 7, 2, p.glass);
        rect(x + 3, floor.y - 10, 17, 2, p.glassLight);
        rect(x + 22, floor.y - 11, 2, 7, p.white);
        round(x + 1, floor.y + 8, 44, 48, 6, p.white, 0.22);
    }

    // Wall-mounted fascia anchors each display to a recognizable department bay.
    // These are wall finishes, with no extra furniture in the walking aisles.
    layout.shelves.forEach((shelf, index) => {
        const meat = shelf.type === 'meat';
        if (meat) {
            round(shelf.x - 8, floor.y - 7, shelf.width + 16, 13, 4, p.coralDark);
            round(shelf.x - 7, floor.y - 8, shelf.width + 14, 9, 3, p.coral);
            rect(shelf.x - 4, floor.y - 7, shelf.width + 8, 2, p.coralLight);
        } else {
            round(floor.x - 5, shelf.y - 38, 9, shelf.height + 56, 3, p.leavesDark);
            round(floor.x - 5, shelf.y - 38, 6, shelf.height + 52, 3, p.mint);
            rect(floor.x - 4, shelf.y - 35, 2, shelf.height + 46, p.mintLight);
        }
        const sign = layout.departmentSigns[index];
        ellipse(sign.x + 2, sign.y + 3, 33, 31, p.shadow, 0.12);
        ellipse(sign.x, sign.y, 33, 31, meat ? p.coralDark : p.leavesDark);
        ellipse(sign.x, sign.y - 1, 29, 27, p.white);
    });

    // Wide glass storefront panels leave the doorway and bottom-wall exit route clear.
    for (const x of [floor.x + 36, entranceX + 48, right - 83]) {
        round(x, bottom - 2, 68, 5, 2, p.glass);
        rect(x + 4, bottom - 2, 27, 1, p.glassLight);
    }
    round(entranceX - 20, bottom - 18, 40, 14, 4, p.mint);
    rect(entranceX - 14, bottom - 14, 28, 2, p.mintLight);
    round(entranceX - 20, bottom + 1, 40, 7, 2, p.glass);
    round(entranceX - 24, bottom - 3, 4, 13, 1, p.white);
    round(entranceX + 20, bottom - 3, 4, 13, 1, p.white);
    // Exterior planters frame the entrance, safely outside all pedestrian routes.
    plant(entranceX - 52, bottom + 17);
    plant(entranceX + 52, bottom + 17, true);
}
