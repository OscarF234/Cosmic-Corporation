import { getParkingSpots } from '../data/parking.js';
import { palette as colors } from './palette.js';

export function drawSite(graphics, site) {
    const rect = (x, y, width, height, color, alpha = 1) => {
        graphics.fillStyle(color, alpha);
        graphics.fillRect(x, y, width, height);
    };
    const { warehouse, parking, sidewalk, road, driveway } = site;
    const entranceX = warehouse.x + warehouse.width / 2;
    const aisleY = parking.y + parking.height / 2;
    const lotRight = parking.x + parking.width;
    rect(0, 0, site.width, site.height, colors.grass);
    // A single access road and driveway replace the old neighbourhood grid.
    rect(0, road.y - 4, site.width, road.height + 8, colors.curb);
    rect(0, road.y, site.width, road.height, colors.asphalt);
    for (let x = 8; x < site.width; x += 24) {
        rect(x, road.y + road.height / 2, 12, 1, colors.line);
    }
    rect(lotRight - 3, aisleY - 42, driveway.x + driveway.width - lotRight + 6, 84, colors.curb);
    rect(driveway.x - 3, aisleY - 42, driveway.width + 6, road.y + road.height - aisleY + 42, colors.curb);
    rect(lotRight - 3, aisleY - 38, driveway.x + driveway.width - lotRight + 3, 76, colors.asphalt);
    rect(driveway.x, aisleY - 38, driveway.width, road.y + road.height - aisleY + 38, colors.asphalt);

    // A paved apron and striped pedestrian path lead directly to the store door.
    rect(warehouse.x - 8, warehouse.y + 2, warehouse.width + 16, warehouse.height + 16, colors.grassDark);
    rect(sidewalk.x - 2, sidewalk.y - 2, sidewalk.width + 4, sidewalk.height + 4, colors.curb);
    rect(sidewalk.x, sidewalk.y, sidewalk.width, sidewalk.height, colors.pavement);
    for (let x = sidewalk.x + 16; x < sidewalk.x + sidewalk.width; x += 32) {
        rect(x, sidewalk.y, 1, sidewalk.height, colors.curb);
    }
    rect(entranceX - 22, warehouse.y + warehouse.height - 16, 44, sidewalk.y + sidewalk.height - warehouse.y - warehouse.height + 16, colors.pavement);
    rect(parking.x - 3, parking.y - 3, parking.width + 6, parking.height + 6, colors.curb);
    rect(parking.x, parking.y, parking.width, parking.height, colors.asphalt);
    rect(entranceX - 14, sidewalk.y + sidewalk.height, 28, parking.y + parking.height - sidewalk.y - sidewalk.height, colors.road);
    for (let y = sidewalk.y + sidewalk.height + 3; y < parking.y + parking.height - 4; y += 9) {
        rect(entranceX - 10, y, 20, 4, colors.line);
    }
    // Open the lot's right curb onto the driveway.
    rect(lotRight - 3, aisleY - 38, 7, 76, colors.asphalt);
    for (let x = parking.x + 20; x < lotRight - 16; x += 24) {
        if (Math.abs(x - entranceX) > 26) rect(x, aisleY, 10, 1, colors.line, 0.55);
    }
    for (let y = aisleY + 48; y < road.y - 12; y += 24) {
        rect(driveway.x + driveway.width / 2, y, 1, 10, colors.line, 0.55);
    }
    for (const spot of getParkingSpots(site)) {
        const { x, y, width, height } = spot;
        rect(x, y, 1, height, colors.line);
        rect(x + width, y, 1, height, colors.line);
        rect(x, y + (y < parking.y + 50 ? 0 : height), width, 1, colors.line);
        rect(x + 8, y + (y < parking.y + 50 ? 2 : height - 4), 18, 3, colors.curb);
    }

    // Rounded clusters and tidy planters keep the outside quiet and friendly.
    const round = (x, y, w, h, r, color, alpha = 1) => graphics.fillStyle(color, alpha).fillRoundedRect(x, y, w, h, r);
    const ellipse = (x, y, w, h, color, alpha = 1) => graphics.fillStyle(color, alpha).fillEllipse(x, y, w, h);
    for (const x of [warehouse.x - 35, warehouse.x + warehouse.width + 35]) {
        // Keep the front sidewalk clear: shoppers from the outer bays use its full width.
        for (const y of [warehouse.y + 48, warehouse.y + 190]) {
            ellipse(x + 4, y + 12, 38, 18, colors.shadow, 0.12);
            round(x - 17, y - 11, 34, 35, 7, colors.curb);
            round(x - 14, y - 8, 28, 29, 5, colors.grassDark);
            round(x - 3, y - 5, 6, 22, 2, colors.woodDark);
            ellipse(x, y - 4, 34, 31, colors.leavesDark);
            ellipse(x - 6, y - 11, 27, 25, colors.leaves);
            ellipse(x + 5, y - 16, 25, 23, colors.leavesLight);
        }
    }
}
