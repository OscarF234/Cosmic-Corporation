import test from 'node:test';
import assert from 'node:assert/strict';
import { Walkers } from '../src/mall-prototype/Walkers.js';
import { fixtures, mall } from '../src/mall-prototype/layout.js';

test('mall presentation loops visit displays and tills without walking through fixtures', () => {
    const walkers = new Walkers();
    let stoppedAtDisplay = false;
    for (let tick = 0; tick < 60 * 240; tick++) {
        walkers.update(1 / 60);
        for (const person of walkers.people) {
            assert.ok(person.x >= 0 && person.x <= mall.width && person.y >= 0 && person.y <= mall.depth);
            for (const fixture of fixtures) {
                const inside = person.x > fixture.x - 8 && person.x < fixture.x + fixture.width + 8
                    && person.y > fixture.y - 8 && person.y < fixture.y + fixture.depth + 8;
                assert.equal(inside, false, `Customer ${person.id} overlaps ${fixture.kind}`);
            }
            if (person.wait > 2 && person.visits > 0 && !person.walking) stoppedAtDisplay = true;
        }
    }
    assert.ok(stoppedAtDisplay, 'customers pause to browse');
    assert.ok(walkers.people.every(person => person.visits >= 4), 'all three complete multiple shopping visits');
});

test('mall prototype does not teleport after a backgrounded frame', () => {
    const walkers = new Walkers();
    const person = walkers.people[0];
    const before = { x: person.x, y: person.y };
    walkers.update(30);
    assert.ok(Math.hypot(person.x - before.x, person.y - before.y) <= 2);
});
