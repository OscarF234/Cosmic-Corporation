import { fitStoreCamera } from './storeCamera.js';
import { buildingView, buildingFocus } from '../data/headquarters.js';
import { clampShipCenter } from './shipCamera.js';

export function initialHeadquartersCamera(width, height, displayScale = 1, simulation) {
    const cssWidth = width * displayScale, cssHeight = height * displayScale;
    // Frame the active department and reception, never the entire growing campus.
    // Phones get a horizontal slice and pan; figures retain a useful screen size.
    const zoom = Math.min(1.35, Math.max(.85, cssHeight / 780)) / displayScale;
    const focus = buildingFocus(simulation.selectedShip ? 5 : 0);
    return { zoom, center: { x: cssWidth < 650 ? focus.x - 185 : 775, y: focus.y + 100 } };
}
export function headquartersCameraLimits(view, width, height, displayScale = 1) {
    const fit = fitStoreCamera(view, width, height, displayScale);
    // Overview is optional; opening the game never squeezes all floors to fit.
    return { ...fit, minZoom: Math.max(fit.zoom, .65 / displayScale), maxZoom: 2 / displayScale };
}
export const clampHeadquartersCenter = clampShipCenter;
