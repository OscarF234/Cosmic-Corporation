import test from 'node:test';
import assert from 'node:assert/strict';
import { shipCameraLimits, clampShipCenter } from '../src/game/ui/shipCamera.js';
import { shipView } from '../src/game/data/spaceship.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';

test('ship camera fits the current hull and permits readable zoom on phones and desktops', () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    for (const expanded of [false, true]) {
        if (expanded) { while (ship.buildStall()) {} ship.buyShip(); while (ship.buildStall()) {} for (let i = 0; i < 7; i++) while (ship.expandShop(i)) {} }
        const view = shipView(ship);
        for (const [w, h] of [[390, 844], [1440, 900], [2560, 1080]]) for (const density of [1, 2]) {
            const width = w * density, height = h * density, scale = 1 / density;
            const limits = shipCameraLimits(view, width, height, scale);
            assert.ok(limits.minZoom > 0 && limits.maxZoom >= limits.minZoom);
            assert.ok(limits.maxZoom / density >= 3, 'Products can be inspected at a useful scale');
            const center = clampShipCenter(view, limits.center, width, height, limits.minZoom, scale);
            assert.ok(Math.abs(center.x - limits.center.x) < 0.001);
            assert.ok(Math.abs(center.y - limits.center.y) < 0.001);
            for (const sign of [-1, 1]) {
                const bounded = clampShipCenter(view, { x: sign * 1e6, y: sign * 1e6 }, width, height, limits.maxZoom, scale);
                assert.ok(bounded.x >= view.x - 80 && bounded.x <= view.x + view.width + 80);
                assert.ok(bounded.y >= view.y - 80 && bounded.y <= view.y + view.height + 80);
                const halfW = width / (2 * limits.maxZoom), halfH = height / (2 * limits.maxZoom);
                if (halfW * 2 < view.width + 160) {
                    assert.ok(bounded.x - halfW >= view.x - 80 - 0.001);
                    assert.ok(bounded.x + halfW <= view.x + view.width + 80 + 0.001);
                }
                if (halfH * 2 < view.height + 160) {
                    assert.ok(bounded.y - halfH >= view.y - 80 - 0.001);
                    assert.ok(bounded.y + halfH <= view.y + view.height + 80 + 0.001);
                }
            }
        }
    }
});
