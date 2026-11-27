import { fitStoreCamera } from './storeCamera.js';
import { shipStartingView, shipDeck } from '../data/spaceship.js';

export function initialShipCamera(width, height, displayScale = 1, simulation) {
    const frame = fitStoreCamera(shipStartingView(), width, height, displayScale);
    return { zoom: Math.max(1, Math.floor(frame.zoom * displayScale)) / displayScale,
        center: { x: width < height ? shipDeck(0).display.x + 20 : 650, y: 896 } };
}

export function shipCameraLimits(view, width, height, displayScale = 1) {
    const fit = fitStoreCamera(view, width, height, displayScale);
    return { ...fit, minZoom: fit.zoom, maxZoom: Math.max(fit.zoom, 3 / displayScale) };
}

// When an axis fits on screen, keep it centered. Otherwise permit only a small
// space margin beyond the current hull, not the old maximum expansion map.
export function clampShipCenter(view, center, width, height, zoom, displayScale = 1) {
    const margin = 80, fit = fitStoreCamera(view, width, height, displayScale);
    const clampAxis = (value, start, length, viewport, fallback) => {
        const half = viewport / (2 * zoom);
        if (half * 2 >= length) return fallback;
        const min = start - margin + half, max = start + length + margin - half;
        return min > max ? fallback : Math.max(min, Math.min(max, value));
    };
    return {
        x: clampAxis(center.x, view.x, view.width, width, fit.center.x),
        y: clampAxis(center.y, view.y, view.height, height, fit.center.y),
    };
}
