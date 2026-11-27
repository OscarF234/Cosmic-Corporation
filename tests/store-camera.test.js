import test from 'node:test';
import assert from 'node:assert/strict';
import { fitStoreCamera } from '../src/game/ui/storeCamera.js';
import { site } from '../src/game/data/site.js';

test('overview keeps the complete shop below the HUD on phones, landscape screens, and desktops', () => {
    for (const [cssWidth, cssHeight] of [[390, 844], [640, 360], [1440, 900], [2560, 1080]]) {
        for (const density of [1, 2]) {
            const width = cssWidth * density, height = cssHeight * density;
            const frame = fitStoreCamera(site.view, width, height, 1 / density);
            const screen = (x, y) => ({
                x: (width / 2 + (x - frame.center.x) * frame.zoom) / density,
                y: (height / 2 + (y - frame.center.y) * frame.zoom) / density
            });
            const topLeft = screen(site.view.x, site.view.y);
            const bottomRight = screen(site.view.x + site.view.width, site.view.y + site.view.height);
            assert.ok(topLeft.x >= 16 - 0.001 && topLeft.y >= 68 - 0.001);
            assert.ok(bottomRight.x <= cssWidth - 16 + 0.001 && bottomRight.y <= cssHeight - 16 + 0.001);
            assert.ok((bottomRight.x - topLeft.x) >= cssWidth - 32 - 0.001
                || (bottomRight.y - topLeft.y) >= cssHeight - 84 - 0.001,
            'Use the available space rather than leaving the business unnecessarily small');
        }
    }
});
