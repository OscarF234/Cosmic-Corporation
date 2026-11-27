import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EmpireSimulation } from '../src/game/simulation/EmpireSimulation.js';
import { HeadquartersSimulation } from '../src/game/simulation/HeadquartersSimulation.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { captureSave, restoreSave } from '../src/game/simulation/saveGame.js';
import { buildingPoint, simulationPoint, buildingRect, buildingView } from '../src/game/data/headquarters.js';
import { HeadquartersRenderer } from '../src/game/rendering/HeadquartersRenderer.js';
import { shipDisplay, shipCheckout } from '../src/game/data/spaceship.js';
import { initialHeadquartersCamera, headquartersCameraLimits } from '../src/game/ui/headquartersCamera.js';
import { cartoonProductIcon } from '../src/game/art/cartoonProducts.js';
import { departments } from '../src/game/data/departments.js';
import { preloadHeadquartersArt, headquartersAssets } from '../src/game/art/headquartersAssets.js';

test('existing ship-era saves retain every balance, department and purchased system in the new headquarters', () => {
    const old = new ShipSimulation(); old.money = 1e12;
    while (old.buildStall()) {} old.buyShip(); while (old.buildStall()) {}
    old.buyUpgrade('product', 0); old.expandShop(0); old.buildDisplay(0); old.buildCashier(0);
    old.buyLiftUpgrade('speed'); old.buyStockerUpgrade(0, 'capacity'); old.buyDock(); old.selectShip(1);
    const data = captureSave(old), headquarters = new HeadquartersSimulation(); restoreSave(headquarters, data);
    assert.deepEqual(captureSave(headquarters), data);
    assert.equal(headquarters.getShipOffer().name, 'Atelier Works');
});

test('reception arrivals shop, pay, leave and trigger real restocking with open building entrances', () => {
    const s = new HeadquartersSimulation(); s.money = 1e9;
    s.buildStall(); s.buildStall(); s.buyLiftUpgrade('speed'); s.buyLiftUpgrade('capacity');
    s.buyAdvertising();
    const riding = new Set();
    for (let i = 0; i < 9000; i++) {
        s.update(.1);
        s.drainSaleEvents();
        for (const person of s.agents) if (person.role && person.state === 'inLift') riding.add(person.id);
    }
    assert.ok(s.sales > 14, 'The shop economy keeps operating');
    assert.ok(s.stalls.every(stall => stall.operations.inventory.taken > 0), 'Every core department serves customers');
    assert.ok(s.customers.some(p => p.state !== 'arriving'), 'Customers leave reception');
    assert.ok(riding.size > 0, 'Stockers actually ride the elevator');
    assert.ok(s.stalls.some(stall => stall.operations.inventory.delivered > 0), 'Inventory replenishes');
    assert.ok(s.allDocks.every(d => d.shuttle.phase === 'docked'), 'Entrances stay open');
    assert.equal(s.docks[0].floor, 7);
});

test('Phaser receives valid base64 SVG textures and only the new cartoon PNGs', () => {
    const images = [], products = [];
    preloadHeadquartersArt({ load: { image(key, path) { images.push([key,path]); }, svg(key, url, size) {
        assert.ok(url.startsWith('data:image/svg+xml;base64,'));
        assert.ok(atob(url.split(',')[1]).startsWith('<svg'));
        assert.deepEqual(size, { width: 64, height: 64 }); products.push(key);
    } } });
    assert.equal(images.length, headquartersAssets.length); assert.equal(new Set(products).size, 350);
    for (const [,path] of images) assert.equal(readFileSync(new URL(`../public/${path.slice(2)}`, import.meta.url)).subarray(1,4).toString(), 'PNG');
});

test('purchased visitor access stays at ground reception and shares one spaced departure line', () => {
    const s = new HeadquartersSimulation(); s.money = 1e12;
    while (s.buildStall()) {} s.buyShip(); while (s.buildStall()) {} while (s.buyDock()) {}
    assert.equal(s.docks.length, 6);
    assert.ok(s.allDocks.every(dock => s.floorDeck(dock.floor).walkY === 1010));
    const leaving = Array.from({ length: 3 }, (_, i) => ({ id: 20 + i, shipId: 0, dockId: i,
        floor: 7, stallIndex: 0, state: 'waitingDeparture', departureSince: i, x: 400, y: 1010, walkTime: 0 }));
    s.customers = leaving;
    for (let frame = 0; frame < 300; frame++) for (const person of leaving)
        if (person.state === 'waitingDeparture') s.updateCustomer(person, .1);
    assert.equal(leaving[0].state, 'boardingShip');
    assert.ok(leaving[1].x >= leaving[0].x + 27);
    assert.ok(leaving[2].x >= leaving[1].x + 27);
});

test('building renderer rebuilds all seven departments at maximum fixture capacity without invalid geometry or leaked people', () => {
    const made = [];
    const object = () => {
        const item = { setDepth(v) { this.depth = v; return this; }, setOrigin() { return this; },
            setDisplaySize(w,h) { assert.ok(w > 0 && h > 0); return this; }, setPosition(x,y) { assert.ok(Number.isFinite(x+y)); return this; },
            setRotation(v) { assert.ok(Number.isFinite(v)); return this; }, setFlipX() { return this; }, destroy() { this.dead = true; } };
        made.push(item); return item;
    };
    const graphic = () => {
        const g = object();
        for (const name of ['clear','fillStyle','lineStyle','beginPath','strokePath']) g[name] = () => g;
        for (const name of ['fillRect','fillRoundedRect','fillEllipse','fillCircle','fillTriangle','moveTo','lineTo']) g[name] = (...args) => {
            assert.ok(args.every(Number.isFinite), name); return g;
        };
        return g;
    };
    const scene = { textures: { get() { return { setFilter(mode) { assert.equal(mode,0); } }; } },
        add: { graphics: graphic, text: object, image: object } };
    for (const Model of [HeadquartersSimulation, EmpireSimulation]) {
    const s = new Model(); s.money = 1e12;
    while (s.buildStall()) {} s.buyShip(); while (s.buildStall()) {} while (s.buyDock()) {}
    for (let i=0;i<7;i++) { while(s.expandShop(i)) {} while(s.buildDisplay(i)) {} while(s.buildCashier(i)) {} }
    const r = new HeadquartersRenderer(scene);
    for (const site of [0,1,0]) {
        s.selectShip(site); r.update(s,12);
        assert.equal(r.people.size, [...s.customers,...s.employees].filter(p=>p.shipId===site).length);
        for (let i=0;i<7;i++) if ((i >= 5 ? 1 : 0) === site) for (let j=0;j<5;j++) {
            const display = shipDisplay(i,j);
            assert.equal(r.pick(buildingPoint({ x: display.x + 20, y: display.y + 20 })), `${departments[i].id}${j ? ':'+j : ''}`);
        }
    }
    r.destroy();
    }
    assert.ok(made.every(item=>item.dead));
});

test('the taller view preserves fixture hit targets and does not force an entire campus overview', () => {
    const s = new HeadquartersSimulation();
    const renderer = Object.create(HeadquartersRenderer.prototype); renderer.simulation = s;
    for (const source of [shipDisplay(0), shipCheckout(0)]) {
        const r = buildingRect(source), p = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        assert.equal(renderer.pick(p), 'apple');
        const logical = simulationPoint(buildingPoint({ x: source.x, y: source.y }));
        assert.ok(Math.abs(logical.x - source.x) < 1e-8); assert.ok(Math.abs(logical.y - source.y) < 1e-8);
    }
    for (const [w,h] of [[390,844],[1440,900],[2560,1080]]) {
        const initial = initialHeadquartersCamera(w * 2, h * 2, .5, s);
        const limits = headquartersCameraLimits(buildingView(s), w * 2, h * 2, .5);
        assert.ok(initial.zoom * .5 >= .85, 'Characters open at a readable scale');
        assert.ok(limits.minZoom <= limits.maxZoom);
    }
    for (const department of departments) for (const product of department.catalog) {
        const svg = decodeURIComponent(cartoonProductIcon(product).split(',').slice(1).join(','));
        assert.ok(svg.includes('viewBox="0 0 100 100"')); assert.ok(!svg.includes('crispEdges'));
    }
    const main = readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
    assert.ok(main.includes('HeadquartersScene')); assert.ok(main.includes('pixelArt: false'));
});
