import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, headquarters, galaxyThemes } from '../src/cosmic/data.js';
import { orbitPosition } from '../src/cosmic/spaceMotion.js';
import { createDiscoveryOrbits, discoveryMapView, discoveryMapKey, mapPlanetRevealed } from '../src/cosmic/mapProgression.js';
import { purchaseAlerts } from '../src/cosmic/purchaseAlerts.js';

function sceneAdapter() {
    // Run the actual scene methods with graphics adapters, avoiding a Phaser
    // browser dependency while checking the ownership-to-camera integration.
    const source = readFileSync(new URL('../src/cosmic/SpaceScene.js', import.meta.url), 'utf8')
        .replace(/^import .*;[\r\n]*/gm, '').replace(/^export /gm, '');
    const CosmicScene = runInNewContext(`${source}\nCosmicScene;`, {
        Scene: class {}, planets, headquarters, galaxyThemes, orbitPosition,
        createDiscoveryOrbits, discoveryMapView, discoveryMapKey, mapPlanetRevealed,
        motionReduced: () => true,
        PhaserMath: { Clamp: (value, min, max) => Math.min(max, Math.max(min, value)), Linear: (a, b, t) => a + (b - a) * t }
    });
    const simulation = new CosmicSimulation(), scene = new CosmicScene(simulation, { settings: {}, update() {} }, () => {});
    const drawing = () => {
        const object = { visible: true, input: { enabled: true } };
        for (const method of ['fillStyle', 'fillRect', 'fillCircle', 'lineStyle', 'strokeEllipse', 'beginPath', 'moveTo', 'lineTo', 'strokePath', 'clear', 'setTexture', 'setScale', 'setColor', 'setText']) object[method] = () => object;
        object.setPosition = (x, y) => { object.x = x; object.y = y; return object; };
        object.setAlpha = alpha => { object.alpha = alpha; return object; };
        object.setVisible = visible => { object.visible = visible; return object; };
        return object;
    };
    const camera = { zoom: 1, midPoint: { x: 0, y: 0 }, worldView: { contains: () => false }, shakeEffect: { reset() {} },
        setSize() {}, setZoom(value) { this.zoom = value; }, centerOn(x, y) { this.midPoint = { x, y }; } };
    Object.assign(scene, {
        scale: { width: 1800, height: 1200 }, game: { canvas: { getBoundingClientRect: () => ({ width: 900 }) } },
        cameras: { main: camera }, orbits: createDiscoveryOrbits(), mapKey: '', target: { x: 0, y: 0, zoom: 1 },
        nodes: new Map([headquarters, ...planets].map(config => [config.id, {
            config, position: { x: config.x, y: config.y }, image: drawing(), text: drawing(), status: drawing(), badge: drawing()
        }])),
        motionSeconds: 0, lastFrame: 0, lastLabels: 0, wasReduced: true, step() {}, pop() {},
        world: drawing(), backdrop: drawing(), textures: { exists: () => true },
        feel: { beginFrame() {}, update() {}, shipLimit: 0 }, deliveries: { update() {} }, ships: new Map(), shipPool: []
    });
    scene.fit();
    return { scene, simulation, camera };
}

test('scene clamps zoom at every stage and later purchases update limits without moving the camera', () => {
    const { scene, simulation, camera } = sceneAdapter();
    const firstMin = scene.baseZoom;
    scene.zoom(1e-9);
    assert.equal(scene.target.zoom, firstMin);
    scene.zoom(1e9);
    assert.equal(scene.target.zoom, scene.maxZoom);
    for (const id of ['mars', 'europa']) {
        simulation.planets[id].owned = true;
        const previousMin = scene.baseZoom;
        scene.zoom(1e-9);
        assert.ok(scene.baseZoom < previousMin);
        assert.equal(scene.target.zoom, scene.baseZoom);
    }
    for (const id of ['aurora', 'cinder', 'elysium']) {
        const before = { ...scene.target }, position = { ...camera.midPoint }, previousMax = scene.maxZoom;
        simulation.planets[id].owned = true;
        scene.syncMapProgression();
        assert.ok(scene.maxZoom > previousMax);
        assert.deepEqual({ ...scene.target }, before);
        assert.deepEqual(camera.midPoint, position);
        scene.zoom(1e9);
        assert.equal(scene.target.zoom, scene.maxZoom);
    }
    simulation.restore(new CosmicSimulation().capture());
    scene.syncMapProgression();
    assert.equal(scene.baseZoom, firstMin);
    assert.equal(scene.target.zoom, firstMin);
});

test('rendered map and input reveal the outer worlds together after Europa and hide them after reset', () => {
    const { scene, simulation } = sceneAdapter();
    const check = expected => {
        const before = simulation.capture();
        scene.update(16);
        for (const planet of planets) {
            const node = scene.nodes.get(planet.id), visible = expected.includes(planet.id);
            assert.equal(node.image.visible, visible, planet.id);
            assert.equal(node.text.visible, visible, planet.id);
            assert.equal(node.image.input.enabled, visible, planet.id);
        }
        assert.deepEqual(simulation.capture(), before, 'Map changes cannot affect production or ownership');
    };
    check(['venus', 'mars']);
    const before = { ...scene.target };
    scene.focus('elysium');
    assert.deepEqual({ ...scene.target }, before, 'Hidden planets cannot move the camera');
    simulation.planets.mars.owned = true;
    check(['venus', 'mars', 'europa']);
    simulation.planets.europa.owned = true;
    check(planets.map(planet => planet.id));
    scene.focus('elysium');
    const position = orbitPosition(scene.orbits.get('elysium'), scene.motionSeconds, headquarters);
    assert.equal(scene.target.x, position.x);
    assert.equal(scene.target.y, position.y);
    simulation.restore(new CosmicSimulation().capture());
    check(['venus', 'mars']);
});

test('planet exclamation marks follow real affordable purchases and stay attached to the moving planet', () => {
    const { scene, simulation } = sceneAdapter();
    simulation.money = 0;
    scene.ui.attention = purchaseAlerts(simulation);
    scene.update(16);
    assert.equal(scene.nodes.get('venus').badge.visible, false);
    simulation.money = 3;
    scene.ui.attention = purchaseAlerts(simulation);
    scene.update(16);
    const node = scene.nodes.get('venus');
    assert.equal(node.badge.visible, true);
    assert.ok(node.badge.x > node.position.x && node.badge.y < node.position.y);
    assert.equal(scene.nodes.get('mars').badge.visible, false);
    assert.equal(scene.nodes.get('aurora').badge.visible, false);
});
