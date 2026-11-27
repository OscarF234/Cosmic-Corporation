import test from 'node:test';
import assert from 'node:assert/strict';
import { SPACE_STARS, SPACE_WIDTH, SPACE_LEFT, spaceStarX, drawSpaceBackground } from '../src/game/rendering/spaceBackground.js';

test('the moving starfield has distinct parallax speeds, wraps smoothly and keeps a fixed object count', () => {
    assert.ok(new Set(SPACE_STARS.map(star => star.speed)).size >= 3);
    for (const star of SPACE_STARS) {
        const x = spaceStarX(star, 0);
        const delta = (x - spaceStarX(star, 0.5) + SPACE_WIDTH) % SPACE_WIDTH;
        assert.equal(delta, star.speed * 0.5, 'Every layer moves left at its own steady speed');
        for (const seconds of [0, 60, 36000]) {
            const position = spaceStarX(star, seconds);
            assert.ok(position >= SPACE_LEFT && position < SPACE_WIDTH + SPACE_LEFT);
        }
    }
    const drawings = [];
    const g = { clear() { drawings.length = 0; return this; }, fillStyle() { return this; },
        fillRect(...rect) { drawings.push(rect); return this; } };
    drawSpaceBackground(g, 0); const start = JSON.stringify(drawings), count = drawings.length;
    drawSpaceBackground(g, 1);
    assert.ok(count > SPACE_STARS.length + 100, 'Stars, planets and atmospheric layers are rendered');
    assert.equal(drawings.length, count, 'Atmospheric layers do not accumulate objects between frames');
    assert.notEqual(JSON.stringify(drawings), start, 'Rendered positions move between frames');
});
