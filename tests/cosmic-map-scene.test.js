import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, headquarters, galaxyThemes } from '../src/cosmic/data.js';
import { orbitPosition, cargoFlightPoint } from '../src/cosmic/spaceMotion.js';
import { createDiscoveryOrbits, discoveryMapView, discoveryMapKey, mapPlanetRevealed, relevantMapSystem } from '../src/cosmic/mapProgression.js';
import { layoutPlanetLabels } from '../src/cosmic/mapLabels.js';
import { purchaseAlerts } from '../src/cosmic/purchaseAlerts.js';

function sceneAdapter() {
    // Run the actual scene methods with graphics adapters, avoiding a Phaser
    // browser dependency while checking the ownership-to-camera integration.
    const source = readFileSync(new URL('../src/cosmic/SpaceScene.js', import.meta.url), 'utf8')
        .replace(/^import .*;[\r\n]*/gm, '').replace(/^export /gm, '');
    const CosmicScene = runInNewContext(`${source}\nCosmicScene;`, {
        Scene: class {}, planets, headquarters, galaxyThemes, orbitPosition, cargoFlightPoint,
        createDiscoveryOrbits, discoveryMapView, discoveryMapKey, mapPlanetRevealed, relevantMapSystem, layoutPlanetLabels,
        motionReduced: () => true,
        PhaserMath: { Clamp: (value, min, max) => Math.min(max, Math.max(min, value)), Linear: (a, b, t) => a + (b - a) * t }
    });
    const simulation = new CosmicSimulation(), scene = new CosmicScene(simulation, { selectedPlanet:'venus',settings: {}, update() {} }, () => {});
    const drawing = () => {
        const object = { visible: true, input: { enabled: true } };
        for (const method of ['fillStyle', 'fillRect', 'fillCircle', 'lineStyle', 'strokeEllipse', 'beginPath', 'moveTo', 'lineTo', 'strokePath', 'clear', 'setTexture', 'setScale', 'setColor', 'setText','setOrigin','setDepth','setDisplaySize']) object[method] = () => object;
        object.setPosition = (x, y) => { object.x = x; object.y = y; return object; };
        object.setAlpha = alpha => { object.alpha = alpha; return object; };
        object.setVisible = visible => { object.visible = visible; return object; };
        return object;
    };
    const camera = { zoom: 1, midPoint: { x: 0, y: 0 }, worldView: { contains: () => false }, shakeEffect: { reset() {} },
        setSize() {}, setZoom(value) { this.zoom = value; }, centerOn(x, y) { this.midPoint = { x, y }; } };
    const textureCache=new Map();
    const textures={exists:key=>key.startsWith('cached-space')||textureCache.has(key),get:key=>textureCache.get(key),createCanvas(key,width,height){
        const context={};for(const method of ['clearRect','save','scale','translate','beginPath','ellipse','stroke','restore'])context[method]=()=>{};
        const texture={key,width,height,context,setSize(w,h){this.width=w;this.height=h;},refresh(){}};textureCache.set(key,texture);return texture;
    }};
    Object.assign(scene, {
        scale: { width: 1800, height: 1200 }, game: { canvas: { getBoundingClientRect: () => ({ width: 900 }) } },
        cameras: { main: camera }, orbits: createDiscoveryOrbits(), mapKey: '', target: { x: 0, y: 0, zoom: 1 },
        nodes: new Map([headquarters, ...planets].map(config => [config.id, {
            config, position: { x: config.x, y: config.y }, image: drawing(), text: drawing(), status: drawing(), badge: drawing()
        }])),
        motionSeconds: 0, lastFrame: 0, lastLabels: 0, wasReduced: true, step() {}, pop() {},
        world: drawing(), backdrop: drawing(), textures,add:{image:()=>drawing()},
        feel: { beginFrame() {}, update() {}, shipLimit: 0 }, deliveries: { update() {} }, ships: new Map(), shipPool: []
    });
    scene.fit();
    return { scene, simulation, camera };
}

test('scene clamps zoom and unlocking other systems never zooms the current system out', () => {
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
        assert.equal(scene.baseZoom,previousMin);
        assert.equal(scene.target.zoom, scene.baseZoom);
    }
    for (const id of ['solara', 'elysium']) {
        const before = { ...scene.target }, position = { ...camera.midPoint }, previousMax = scene.maxZoom;
        simulation.planets[id].owned = true;
        scene.syncMapProgression();
        assert.ok(scene.maxZoom >= previousMax);
        assert.deepEqual({ ...scene.target }, before);
        assert.deepEqual(camera.midPoint, position);
        scene.zoom(1e9);
        assert.equal(scene.target.zoom, scene.maxZoom);
    }
    simulation.restore(new CosmicSimulation().capture());
    scene.syncMapProgression();
    assert.equal(scene.baseZoom, firstMin);
    assert.ok(scene.target.zoom>=firstMin);
});

test('map renders only the selected system and selecting another system reframes without changing the simulation', () => {
    const { scene, simulation } = sceneAdapter();
    const check = expected => {
        const before = simulation.capture();
        scene.update(16);
        for (const planet of planets) {
            const node = scene.nodes.get(planet.id), visible = expected.includes(planet.id);
            assert.equal(node.image.visible, visible, planet.id);
            if(node.text.visible)assert.ok(visible,planet.id);
            assert.equal(node.image.input.enabled, visible, planet.id);
        }
        assert.deepEqual(simulation.capture(), before, 'Map changes cannot affect production or ownership');
    };
    check(['venus','aurora','cinder']);
    const before=simulation.capture();
    scene.ui.selectedPlanet='elysium';scene.focus('elysium');
    assert.equal(scene.mapSystem,'asterion');assert.ok(scene.target.zoom>=scene.baseZoom);
    check(planets.slice(3,6).map(planet=>planet.id));
    scene.ui.selectedPlanet=planets.at(-1).id;scene.focus(planets.at(-1).id);
    check(planets.slice(-3).map(planet=>planet.id));
    assert.deepEqual(simulation.capture(),before);
    scene.ui.selectedPlanet='venus';scene.focus('venus');check(['venus','aurora','cinder']);
});

test('planet exclamation marks follow real affordable purchases and stay attached to the moving planet', () => {
    const { scene, simulation } = sceneAdapter();
    simulation.money = 0;
    scene.ui.attention = purchaseAlerts(simulation);
    scene.update(16);
    assert.equal(scene.nodes.get('venus').badge.visible, false);
    simulation.money = simulation.quote('venus','fruit','value').cost;
    scene.ui.attention = purchaseAlerts(simulation);
    scene.update(16);
    const node = scene.nodes.get('venus');
    assert.equal(node.badge.visible, true);
    assert.ok(node.badge.x > node.position.x && node.badge.y < node.position.y);
    assert.equal(scene.nodes.get('mars').badge.visible, false);
    assert.equal(scene.nodes.get('aurora').badge.visible, false);
});

test('switching map modes preserves selection, simulation and the active world when returning to system view',()=>{
    const {scene,simulation}=sceneAdapter(),before=simulation.capture();
    scene.ui.settings.mapView='all';scene.syncMapProgression();scene.update(16);
    assert.equal([...scene.nodes.values()].filter(n=>n.image.visible).length,31);
    const initial={...scene.nodes.get('venus').position};scene.motionSeconds=60;scene.update(32);
    assert.ok(Math.hypot(scene.nodes.get('venus').position.x-initial.x,scene.nodes.get('venus').position.y-initial.y)>10);
    assert.deepEqual({...scene.nodes.get('venus').position},orbitPosition(scene.displayOrbits.get('venus'),60,headquarters));
    scene.ui.selectedPlanet=planets.at(-1).id;const target={...scene.target};scene.focus(planets.at(-1).id);
    assert.deepEqual({...scene.target},target);
    scene.ui.settings.mapView='system';scene.syncMapProgression();scene.update(32);
    assert.equal(scene.mapSystem,planets.at(-1).system);
    assert.equal([...scene.nodes.values()].filter(n=>n.image.visible).length,4);
    assert.deepEqual(simulation.capture(),before);
});
