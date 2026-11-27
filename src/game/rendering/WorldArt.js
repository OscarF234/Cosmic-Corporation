import { worldAssets, WORLD_PIXEL_SCALE as SCALE } from '../art/worldAssets.js';
import { shipFloors, shipDeck, shipDisplay, shipCockpit, shipWalkway, shipBoosters, departmentShip, spaceship } from '../data/spaceship.js';
import { shipHullOutline } from './shipHullArt.js';

export function preloadWorldArt(scene) {
    for (const asset of worldAssets) scene.load.image(`world-${asset.id}`, `./assets/world-v2/${asset.id}.png`);
}
export const worldPixel = value => Math.round(value / SCALE) * SCALE;

// Image placement only. Gameplay addresses, queues and inventory remain owned by
// the simulation. All generated PNGs share one palette and one integer scale.
export class WorldArt {
    constructor(scene) {
        this.scene = scene; this.static = []; this.dynamic = new Map(); this.lift = [];
        this.sky = this.image('space', -180, -280, -29);
    }
    image(id, x, y, depth, frame) {
        const key = `world-${id}`;
        this.scene.textures.get(key).setFilter(1);
        return this.scene.add.image(worldPixel(x), worldPixel(y), key, frame).setOrigin(0).setScale(SCALE).setDepth(depth);
    }
    add(id, x, y, depth, frame) {
        const image = this.image(id, x, y, depth, frame); this.static.push(image); return image;
    }
    strip(id, x, y, width, depth, inset = 0) {
        const key = `world-${id}`, texture = this.scene.textures.get(key);
        const asset = worldAssets.find(a => a.id === id);
        const tileWidth = asset.width - inset * 2;
        for (let offset = 0; offset < width; offset += tileWidth * SCALE) {
            const remaining = Math.min(tileWidth, (width - offset) / SCALE);
            const frame = `strip-${inset}-${remaining}`;
            if (!texture.has(frame)) texture.add(frame, 0, inset, 0, remaining, asset.height);
            this.add(id, x + offset, y, depth, frame);
        }
    }
    rebuild(simulation) {
        this.static.forEach(image => image.destroy()); this.static = []; this.lift = [];
        this.mask?.destroy(); this.maskShape?.destroy();
        // Clip only the selected exterior fittings. Broad structural armour is
        // drawn by shipHullArt; there is deliberately no all-over texture tile.
        this.maskShape = this.scene.make.graphics({ add: false });
        this.maskShape.fillStyle(0xffffff).fillPoints(shipHullOutline(simulation).map(([x, y]) => ({ x, y })), true);
        this.mask = this.maskShape.createGeometryMask();
        const top = simulation.selectedShip ? 646 : 224;
        for (const [i, y] of shipBoosters(simulation).entries()) {
            this.add('beam', 156, y + (i ? -28 : 54), -11);
            this.add('engine', 28, y, -8);
        }
        this.add('antenna', 1720, top - 160, -11);
        this.add('nose', 2304, (simulation.selectedShip ? 990 : 780) - 64, -11).setMask(this.mask);
        for (const x of [550, 1940]) this.add('beam', x, top - 32, -11).setMask(this.mask);
        // A few service panels give the quiet armour a sense of function.
        const hull = this.scene.textures.get('world-hull-tile');
        if (!hull.has('service-vent')) hull.add('service-vent', 0, 14, 73, 40, 18);
        for (const [x, y] of [[350, top - 42], [1960, top + 8], [960, 1300]])
            this.add('hull-tile', x, y, -11, 'service-vent').setMask(this.mask);
        for (const dock of simulation.visibleDocks) this.add('airlock', 154, dock.shuttle.y - 62, -8);
        for (const room of shipFloors(simulation)) {
            const shop = simulation.stalls[room.shopIndex];
            if (room.id === 'stockroom') { this.strip('cargo', room.x, room.y, room.width, -9); continue; }
            if (!shop) { this.strip('locked', room.x, room.y, room.width, -9); continue; }
            if (room.id === 'fruit') { this.freshPicks(room, shop); continue; }
            this.strip(`${room.id}-wall`, room.x, room.y, room.width, -9);
            this.add(`${room.id}-feature`, room.x + room.width - 100, room.y + 28, -8);
            this.add(`${room.id}-props`, room.x + 100, room.y + 68, -8);
            this.add(`${room.id}-props`, room.x + 510, room.y + 40, -8);
            for (let i = 0; i < 5; i++) {
                const display = shipDisplay(room.shopIndex, i);
                const counter = this.add(`${room.id}-counter`, display.x, display.y, 10);
                if (i >= shop.displaysBuilt) counter.setTint(0x637183).setAlpha(0.35);
            }
        }
        if (!simulation.selectedShip) this.strip('cargo', shipDeck(3).x, 342, 928, -9);
        const cockpit = shipCockpit(simulation), bridge = shipWalkway(simulation);
        this.strip('cockpit', cockpit.x, cockpit.y, cockpit.width, -9);
        this.strip('concourse', bridge.x, bridge.y, bridge.width, -9);
        this.add('person-2-0', cockpit.x + cockpit.width - 158, cockpit.walkY - 36, 20);
        for (const counter of simulation.checkouts) {
            if (departmentShip(counter.stallIndex) === simulation.selectedShip)
                this.add('register', counter.x - 4, counter.y - 16, 10);
        }
        this.buildLift(simulation);
    }
    freshPicks(room, shop) {
        // Independent wall, floor and furniture sprites share the engine's native
        // pixel grid. Keep the front aisle and all five existing stall addresses.
        this.strip('fresh-wall', room.x, room.y, room.width, -9);
        this.strip('fresh-floor', room.x, room.y + 108, room.width, -8, 2);
        for (const offset of [0, 368, 720, 916])
            this.add('fresh-strut', room.x + offset, room.y + 2, -8);
        this.add('fresh-sign', room.x + 14, room.y + 16, -7);
        for (const offset of [230, 542]) this.add('fresh-shelf', room.x + offset, room.y + 22, -7);
        this.add('fresh-grower', room.x + 852, room.y + 30, -7);
        this.add('crate', room.x + 794, room.y + 88, -7);
        for (let i = 0; i < shop.displaysBuilt; i++) {
            const display = shipDisplay(room.shopIndex, i);
            this.add('fresh-counter', display.x, display.y, 10);
        }
    }
    buildLift(simulation) {
        // Keep the drawn border pixels the same width as cabin capacity grows:
        // repeat the interior instead of stretching a whole PNG horizontally.
        const texture = this.scene.textures.get('world-lift');
        const width = simulation.selectedShip ? 42 + simulation.wingLiftLevels.capacity * 20 : simulation.liftWidth;
        const x = spaceship.liftX - 22;
        const parts = [{ start: 0, width: 5, offset: 0 }, { start: 16, width: 5, offset: width - 10 }];
        for (let offset = 10; offset < width - 10; offset += 22)
            parts.push({ start: 5, width: Math.min(11, (width - 10 - offset) / SCALE), offset });
        for (const part of parts) {
            const name = `cabin-${part.start}-${part.width}`;
            if (!texture.has(name)) texture.add(name, 0, part.start, 0, part.width, 33);
            this.lift.push(this.add('lift', x + part.offset, 0, 12, name));
        }
    }
    beginFrame() { this.seen = new Set(); }
    person(person, x, y, depth) {
        const id = `person-${person.id}`;
        const row = person.role ? 2 : person.id % 2;
        const pose = person.walking ? 1 + Math.floor(person.walkTime * 7) % 2 : person.hasApple || person.carriedApples > 0 ? 3 : 0;
        const key = `world-person-${row}-${pose}`;
        if (!this.dynamic.has(id)) this.dynamic.set(id, this.image(`person-${row}-${pose}`, x, y, depth));
        const image = this.dynamic.get(id);
        image.setTexture(key).setPosition(worldPixel(x - 14), worldPixel(y - 36 - (person.role === 'cashier' ? 12 : 0)))
            .setFlipX(person.facing === -1).setDepth(depth);
        this.seen.add(id);
    }
    update(simulation, time) {
        this.sky.setX(worldPixel(-180 - Math.sin(time / 150) * 12));
        const cabin = simulation.selectedShip ? simulation.wingLift : simulation.lift;
        this.lift.forEach(image => image.setY(worldPixel(cabin.y - 58)));
        for (const dock of simulation.visibleDocks) {
            const id = `shuttle-${dock.id}`;
            if (!this.dynamic.has(id)) this.dynamic.set(id, this.image('shuttle', 0, 0, -12));
            this.dynamic.get(id).setPosition(worldPixel(dock.shuttle.x - 86), worldPixel(dock.shuttle.y - 56));
            this.seen.add(id);
        }
        for (const [id, image] of this.dynamic) if (!this.seen.has(id)) { image.destroy(); this.dynamic.delete(id); }
    }
    destroy() {
        this.static.forEach(image => image.destroy()); this.dynamic.forEach(image => image.destroy());
        this.sky.destroy(); this.mask?.destroy(); this.maskShape?.destroy();
    }
}
