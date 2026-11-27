import { palette as p } from './palette.js';

// Small toy-like cars face their driving direction; backing out keeps the nose in the bay.
export function drawCars(graphics, cars, traffic) {
    graphics.clear();
    for (const car of cars) {
        const model = car.id % 4;
        const backing = car.state === 'departing' && Math.abs(car.y - traffic.exitY) > 14
            && Math.abs(car.x - car.spot.center.x) < 4;
        const headingX = backing ? 0 : car.headingX;
        const headingY = backing ? (car.spot.row === 0 ? -1 : 1) : car.headingY;
        const turn = Math.abs(headingX) > Math.abs(headingY)
            ? (headingX > 0 ? 1 : 3) : (headingY > 0 ? 2 : 0);
        const rect = (x, y, width, height, color, alpha = 1) => {
            // Quarter turns keep the simple body and windows aligned with the road.
            let rotatedX = x, rotatedY = y, rotatedWidth = width, rotatedHeight = height;
            if (turn === 1) { rotatedX = -y - height; rotatedY = x; rotatedWidth = height; rotatedHeight = width; }
            if (turn === 2) { rotatedX = -x - width; rotatedY = -y - height; }
            if (turn === 3) { rotatedX = y; rotatedY = -x - width; rotatedWidth = height; rotatedHeight = width; }
            graphics.fillStyle(color, alpha);
            graphics.fillRoundedRect(car.x + rotatedX, car.y + rotatedY, rotatedWidth, rotatedHeight, Math.min(3, rotatedWidth / 2, rotatedHeight / 2));
        };
        rect(-7, -13, 18, 32, p.ink, 0.22);
        rect(-9, -11, 18, 4, p.ink);
        rect(-9, 7, 18, 4, p.ink);
        rect(-8, model === 0 ? -13 : -15, 16, model === 0 ? 27 : 30, car.color);
        rect(-7, -14, 1, 27, p.white, 0.45);
        rect(-6, -9, 12, 6, p.ink);
        rect(-6, 5, 12, 5, p.ink);
        rect(-5, -8, 10, 2, p.glass);
        rect(-5, 6, 10, 1, p.glass);
        if (model === 1) {
            // Pickup bed, kept inside the same physical footprint as every car.
            rect(-6, 3, 12, 9, p.ink);
            rect(-5, 4, 10, 7, car.color);
            rect(-4, 5, 1, 5, p.white, 0.3);
            rect(2, 5, 1, 5, p.white, 0.3);
        } else if (model === 2) {
            rect(-5, -2, 10, 7, p.glass);
            rect(-6, -2, 12, 1, p.white, 0.75);
            rect(-6, 4, 12, 1, p.white, 0.75);
        } else if (model === 3) {
            rect(-3, -14, 2, 27, p.white, 0.65);
            rect(1, -14, 2, 27, p.white, 0.65);
            rect(-5, -8, 10, 4, p.ink);
            rect(-5, 6, 10, 3, p.ink);
        }
        rect(-6, -14, 3, 2, p.white);
        rect(3, -14, 3, 2, p.white);
        rect(-6, 12, 3, 2, p.coral);
        rect(3, 12, 3, 2, p.coral);
    }
}
