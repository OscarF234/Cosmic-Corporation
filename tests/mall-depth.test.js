import test from 'node:test';
import assert from 'node:assert/strict';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { personDrawDepth, projectWorld } from '../src/game/rendering/mallProjection.js';

const depth = rect => projectWorld(rect.x + rect.width / 2, rect.y + rect.height).y;

test('a customer beside the register draws in front of it during payment', () => {
    const layout = createWarehouseLayout();
    const fixture = { rect: layout.cashiers[0], height: 39 };
    const customer = layout.checkoutStations[0].payment;
    assert.ok(projectWorld(customer.x, customer.y).y < depth(fixture.rect), 'Reproduce the old center-depth occlusion');
    assert.ok(personDrawDepth(customer, [fixture]) > depth(fixture.rect));
});

test('customers at the left end of a long display remain visible in front of its edge', () => {
    const layout = createWarehouseLayout();
    const fixture = { rect: layout.shelf, height: 38 };
    const customer = layout.appleLanes[0];
    assert.ok(projectWorld(customer.x, customer.y).y < depth(fixture.rect));
    assert.ok(personDrawDepth(customer, [fixture]) > depth(fixture.rect));
    const worker = { x: fixture.rect.x + fixture.rect.width - 10, y: fixture.rect.y - 10 };
    assert.ok(personDrawDepth(worker, [fixture]) < depth(fixture.rect), 'Workers behind a display stay behind it');
});

test('a distant fixture cannot change a person’s drawing order', () => {
    const person = { x: 0, y: 0 };
    const fixtures = [{ rect: { x: 400, y: 100, width: 20, height: 50 }, height: 40 }];
    assert.equal(personDrawDepth(person, fixtures), projectWorld(person.x, person.y).y);
});
