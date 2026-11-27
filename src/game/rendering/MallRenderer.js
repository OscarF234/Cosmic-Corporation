import { getParkingSpots } from '../data/parking.js';
import { mallColors as c, box, plane, polygon, line } from './mallDrawing.js';
import { projectWorld as p, fixturePolygon, polygonContains } from './mallProjection.js';
import { updateMallPeople } from './drawMallPeople.js';

// Rendering only. Layout, stock, traffic and staff continue to belong to the simulation.
export class MallRenderer {
    constructor(scene, site, layout) {
        this.scene = scene;
        this.site = site;
        this.layout = layout;
        this.people = new Map();
        this.cars = new Map();
        this.fixtures = [];
        this.changingArt = [];
        this.lastStructure = '';
        this.drawEnvironment();
    }

    worldRect(rect) { return { ...rect, x: rect.x + this.site.warehouse.x, y: rect.y + this.site.warehouse.y }; }
    graphics(depth) { return this.scene.add.graphics().setDepth(depth); }
    depth(rect) { return p(rect.x + rect.width / 2, rect.y + rect.height).y; }

    label(x, y, z, text, size, color = '#fff7de', angle = 28, depth = 100) {
        const at = p(x, y, z);
        return this.scene.add.text(at.x, at.y, text, {
            fontFamily: 'Fredoka, Trebuchet MS, sans-serif', fontSize: `${size}px`, fontStyle: 'bold',
            color, resolution: 3,
        }).setOrigin(0.5).setAngle(angle).setDepth(depth);
    }

    drawEnvironment() {
        const { warehouse: w, parking, sidewalk } = this.site;
        const { layout } = this;
        const g = this.graphics(-10000);
        box(g, w.x, w.y, w.width, w.height, 10, c.cream, 0xcbb99c, 0xa69784, -10);
        layout.stores.forEach((store, index) => {
            const room = this.worldRect(store);
            plane(g, room.x, room.y, room.width, room.height, 0.2, index ? 0xf4eeed : 0xf3f2e8, false);
            for (let x = 0; x < room.width; x += 44) {
                for (let y = 0; y < room.height; y += 44) {
                    plane(g, room.x + x, room.y + y, Math.min(44, room.width - x), Math.min(44, room.height - y),
                        0.3, (x / 44 + y / 44) % 2 ? 0xfaf9f2 : (index ? 0xeee6e5 : 0xeceee3), false);
                }
            }
            const storage = this.worldRect(layout.storageRooms[index]);
            plane(g, storage.x, storage.y, storage.width, storage.height, 0.4, 0xd4e1dd, false);
            // Rear brand signs complement the entrance signs without hiding the shop.
            const panel = this.graphics(p(room.x + room.width / 2, w.y + 20).y);
            box(panel, room.x + 55, w.y + 17, room.width - 110, 5, 20,
                index ? c.coralLight : c.tealLight, index ? c.coral : c.teal, c.ink, 31);
            this.label(room.x + room.width / 2, w.y + 23, 41, store.name.toUpperCase(), 15, '#ffffff', 28, panel.depth + 1);
        });
        const corridor = this.worldRect(layout.corridor);
        plane(g, corridor.x, corridor.y, corridor.width, corridor.height, 0.5, 0xdce6ec, false);
        for (let y = corridor.y; y < corridor.y + corridor.height; y += 34) {
            plane(g, corridor.x + 6, y, corridor.width - 12, 17, 0.6, 0xe4edf2, false);
        }
        plane(g, corridor.x + 1, corridor.y, 4, corridor.height, 0.7, c.teal, false);
        plane(g, corridor.x + corridor.width - 5, corridor.y, 4, corridor.height, 0.7, c.teal, false);
        for (const wall of layout.walls) {
            const r = this.worldRect(wall);
            const art = this.graphics(wall.back ? -8000 : this.depth(r));
            box(art, r.x, r.y, r.width, r.height, wall.elevation, 0xffffff,
                wall.storage ? 0xd6dedc : 0xe0e9e7, 0xb0c5c4);
            box(art, r.x - 0.5, r.y - 0.5, r.width + 1, r.height + 1, 3,
                0xfafffa, 0xbed9d1, 0x92b7ac, wall.elevation);
            if (!wall.storage) box(art, r.x, r.y, r.width, r.height, 5, c.tealLight, c.teal, c.tealDark, 2);
        }
        for (const crate of layout.storageCrates) {
            const r = this.worldRect(crate), art = this.graphics(this.depth(r));
            box(art, r.x, r.y, r.width, r.height, 13, c.woodLight, c.wood, c.woodDark);
            box(art, r.x + 3, r.y + 3, r.width - 6, r.height - 6, 9, 0xf3bf6e, c.wood, c.woodDark, 13);
            line(art, p(r.x + 3, r.y + r.height, 10), p(r.x + r.width - 3, r.y + r.height, 10), c.woodDark, 2);
        }
        for (const decoration of layout.decorations) {
            const r = this.worldRect(decoration);
            if (decoration.kind === 'planter') this.planter(r);
            else {
                const art = this.graphics(this.depth(r));
                box(art, r.x, r.y, r.width, r.height, 8, c.woodLight, c.wood, c.woodDark);
                box(art, r.x, r.y, r.width, r.height, 5, c.tealLight, c.teal, c.tealDark, 8);
                box(art, r.x, r.y, 3, r.height, 11, c.tealLight, c.teal, c.tealDark, 9);
            }
        }
        // Portal posts mark the separate shop entrances; the center remains open.
        layout.stores.forEach((store, index) => {
            const x = w.x + (index ? layout.corridor.x + layout.corridor.width : layout.corridor.x - 8);
            for (const y of [w.y + 223, w.y + 302]) {
                const art = this.graphics(p(x + 4, y + 6).y);
                box(art, x - 1, y, 10, 7, 42, 0xffffff,
                    index ? c.coral : c.teal, index ? c.coralDark : c.tealDark);
                const lamp = p(x + 5, y + 4, 33);
                art.fillStyle(0xffe7a5).fillRoundedRect(lamp.x - 2, lamp.y - 4, 5, 9, 2);
            }
            const art = this.graphics(p(x + 8, w.y + 309).y);
            box(art, x - 1, w.y + 223, 10, 86, 12, index ? c.coralLight : c.tealLight,
                index ? c.coral : c.teal, index ? c.coralDark : c.tealDark, 42);
            this.label(x + 11, w.y + 266, 48, store.name, 9, '#ffffff', -28, art.depth + 1);
        });
        // One pedestrian apron joins the corridor directly to the center of the lot.
        plane(g, sidewalk.x, sidewalk.y, sidewalk.width, sidewalk.height, 0, 0xe4d5b8);
        plane(g, parking.x, parking.y, parking.width, parking.height, -1, 0x708999);
        plane(g, w.x + w.width / 2 - 19, sidewalk.y, 38, parking.y + parking.height - sidewalk.y, 0.1, 0xe0d9bf, false);
        const bays = getParkingSpots(this.site);
        for (const bay of bays) plane(g, bay.x, bay.y, bay.width, bay.height, 0.2, 0x708999);
        // Light bay markings and crosswalk; no neighborhood or oversized road network.
        for (const bay of bays) {
            for (const dx of [0, bay.width]) line(g, p(bay.x + dx, bay.y, 0.4), p(bay.x + dx, bay.y + bay.height, 0.4), 0xf5eed7, 1.3);
        }
        for (let y = parking.y + 65; y < parking.y + 135; y += 12) plane(g, w.x + w.width / 2 - 18, y, 36, 5, 0.5, 0xfffae1, false);
        for (let x = parking.x + 20; x < parking.x + parking.width; x += 72) plane(g, x, parking.y + parking.height / 2 - 1, 20, 2, 0.3, 0xc2d1d3, false);
        const driveway = this.site.driveway;
        plane(g, parking.x + parking.width, parking.y + 60, driveway.x + driveway.width - parking.x - parking.width, 80, -1, 0x708999, false);
        plane(g, driveway.x, parking.y + 60, driveway.width, this.site.road.y - parking.y, -1, 0x708999, false);
        plane(g, driveway.x, this.site.road.y, this.site.width + 60 - driveway.x, this.site.road.height, -1, 0x708999, false);
        for (let x = driveway.x + 10; x < this.site.width + 50; x += 50) {
            plane(g, x, this.site.road.y + this.site.road.height / 2, 20, 2, 0, 0xd6dfdb, false);
        }
        // Two staff bays at the far edges are outside the 24 customer reservations.
        for (const [index, x] of [parking.x + 32, parking.x + parking.width - 57].entries()) {
            const car = { x: x + 12, y: parking.y + 25, headingX: 0, headingY: 1, color: index ? c.coral : 0x5fa6cb };
            this.drawCar(this.graphics(p(car.x, car.y + 16).y), car);
        }
        this.label(w.x + w.width / 2, w.y + w.height - 12, 0.8, 'MARKET HALL', 11, '#426e6b', 28, -9999);
    }

    planter(r) {
        const g = this.graphics(this.depth(r));
        box(g, r.x, r.y, r.width, r.height, 16, c.woodLight, c.wood, c.woodDark);
        plane(g, r.x + 2, r.y + 2, r.width - 4, r.height - 4, 16.1, 0x6a624d);
        const at = p(r.x + r.width / 2, r.y + r.height / 2, 18);
        for (const [index, [dx, dy]] of [[-10, -12], [12, -14], [0, -23], [-16, -2], [14, -1]].entries()) {
            polygon(g, [at, { x: at.x + dx - 5, y: at.y + dy }, { x: at.x + dx, y: at.y + dy - 7 },
                { x: at.x + dx + 5, y: at.y + dy }], index % 2 ? 0x8bc65c : 0x4da16b);
        }
    }

    sync(simulation) {
        const structure = `${simulation.stalls.length}:${simulation.checkouts.length}`;
        if (structure !== this.lastStructure) {
            this.changingArt.forEach(object => object.destroy());
            this.changingArt = [];
            this.fixtures = [];
            this.lastStructure = structure;
            simulation.stalls.forEach((stall, index) => this.addDisplay(stall.operations.shelf, index));
            this.layout.cashiers.forEach(counter => this.addTill(counter));
            if (simulation.stalls.length < 2) {
                const r = this.worldRect(this.layout.lockedDoor), g = this.graphics(this.depth(r));
                box(g, r.x, r.y, r.width, r.height, 47, 0xd8dbe0, 0xa7b6bc, 0x83979f);
                for (let z = 5; z < 47; z += 6) line(g, p(r.x + r.width, r.y, z), p(r.x + r.width, r.y + r.height, z), 0x637c87, 1);
                this.changingArt.push(g, this.label(r.x + 10, r.y + r.height / 2, 31, 'BUILD', 10, '#fff7de', -28, g.depth + 1));
            }
        }
        for (const fixture of this.fixtures.filter(item => item.stallIndex !== undefined)) {
            const stall = simulation.stalls[fixture.stallIndex];
            const product = simulation.getProduct(fixture.stallIndex);
            const state = `${product.id}:${stall.operations.inventory.apples}`;
            if (fixture.state === state) continue;
            fixture.state = state;
            fixture.stock.removeAll(true);
            const r = fixture.rect;
            for (let i = 0; i < stall.operations.inventory.apples; i++) {
                const column = i % 7, row = Math.floor(i / 7);
                const at = p(r.x + 12 + (column + 0.5) * (r.width - 24) / 7,
                    r.y + 9 + (row + 0.5) * (r.height - 18) / 2, fixture.stockHeight);
                fixture.stock.add(this.scene.add.image(at.x, at.y - 3, `product-${product.id}`).setDisplaySize(16, 17));
            }
        }
    }

    addDisplay(shelf, stallIndex) {
        const r = this.worldRect(shelf), meat = stallIndex === 1, h = meat ? 22 : 20;
        this.fixtureShadow(r);
        const group = this.scene.add.container().setDepth(this.depth(r));
        const g = this.scene.add.graphics(); group.add(g);
        box(g, r.x, r.y, r.width, r.height, h, 0xffffff,
            meat ? c.coral : c.teal, meat ? c.coralDark : c.tealDark);
        // A bright inset fascia and pale rim give both shops one fixture family.
        plane(g, r.x + 4, r.y + 3, r.width - 8, r.height - 6, h + 0.1, 0xffffff, false);
        box(g, r.x - 1, r.y - 1, r.width + 2, r.height + 2, 4,
            meat ? 0xd7e5ec : c.woodLight, meat ? 0x9aabb8 : c.woodDark, c.ink, h - 1);
        plane(g, r.x + 3, r.y + 3, r.width - 6, r.height - 6, h + 3.1, meat ? 0xf9e4dd : 0x89704b);
        const stock = this.scene.add.container(); group.add(stock);
        const front = this.scene.add.graphics(); group.add(front);
        if (meat) {
            const a = p(r.x, r.y, h + 18), b = p(r.x + r.width, r.y, h + 18);
            const e = p(r.x, r.y + r.height, h + 4), f = p(r.x + r.width, r.y + r.height, h + 4);
            polygon(front, [a, b, f, e], 0xb8edf1, true, 0.13);
            for (const part of [0.33, 0.67]) line(front, p(r.x + r.width * part, r.y, h + 18), p(r.x + r.width * part, r.y + r.height, h + 4), c.ink, 1.5);
            line(front, p(r.x + 22, r.y + 5, h + 18), p(r.x + 42, r.y + r.height - 5, h + 7), 0xffffff, 5, 0.6);
        } else {
            for (let i = 1; i < 3; i++) box(front, r.x + r.width * i / 3, r.y + 3, 3, r.height - 6, 3, c.woodLight, c.wood, c.woodDark, h + 3);
            box(front, r.x - 1, r.y + r.height - 3, r.width + 2, 4, 4, c.woodLight, c.wood, c.woodDark, h);
        }
        this.fixtures.push({ rect: r, height: h + 18, stockHeight: h + 5, stock, stallIndex, kind: stallIndex ? 'meat' : 'apple' });
        this.changingArt.push(group);
    }

    addTill(counter) {
        const r = this.worldRect(counter), g = this.graphics(this.depth(r));
        this.fixtureShadow(r);
        const h = 18, color = counter.stallIndex ? c.coral : c.teal;
        box(g, r.x, r.y, r.width, r.height, h, 0xe9eceb, color, c.ink);
        box(g, r.x - 1, r.y - 1, r.width + 2, r.height + 2, 3, 0xfff4da, 0x9eacb4, 0x6c788a, h);
        plane(g, r.x + 2, r.y + 16, r.width - 4, r.height - 20, h + 3.2, 0x424c64);
        for (let y = 21; y < r.height - 3; y += 7) line(g, p(r.x + 3, r.y + y, h + 3.3), p(r.x + r.width - 3, r.y + y, h + 3.3), 0x7a8597);
        box(g, r.x + 8, r.y + 3, 7, 5, 8, 0x7c93a5, c.ink, 0x697b8e, h + 3);
        box(g, r.x + 2, r.y + 2, 14, 4, 10, 0x8696aa, 0x414d67, 0x65788a, h + 9);
        polygon(g, [p(r.x + 5, r.y + 6.1, h + 20), p(r.x + 15, r.y + 6.1, h + 20),
            p(r.x + 15, r.y + 6.1, h + 12), p(r.x + 5, r.y + 6.1, h + 12)], 0x88ead2, false);
        this.fixtures.push({ rect: r, height: h + 21, kind: 'cashier' });
        this.changingArt.push(g);
    }

    fixtureShadow(rect) {
        const g = this.graphics(-5000).setAlpha(0.13);
        plane(g, rect.x + 4, rect.y + 5, rect.width + 2, rect.height + 2, 0.8, 0x596b7a, false);
        this.changingArt.push(g);
    }

    pick(point) {
        for (const item of [...this.fixtures].sort((a, b) => this.depth(b.rect) - this.depth(a.rect))) {
            if (polygonContains(point, fixturePolygon(item.rect, item.height))) return item.kind;
        }
        if (this.layout.shelves.length < 2 && polygonContains(point, fixturePolygon(this.worldRect(this.layout.lockedDoor), 48))) return 'build';
        return null;
    }

    drawCar(g, car) {
        g.clear();
        const horizontal = Math.abs(car.headingX) > Math.abs(car.headingY);
        const w = horizontal ? 24 : 14, d = horizontal ? 14 : 24, x = car.x - w / 2, y = car.y - d / 2;
        for (const [dx, dy] of [[1, 4], [w - 1, 4], [1, d - 4], [w - 1, d - 4]]) {
            const at = p(x + dx, y + dy, 1);
            g.fillStyle(c.ink).fillEllipse(at.x, at.y, 6, 5);
        }
        box(g, x, y, w, d, 6, car.color, car.color, 0x53677b, 2);
        box(g, x + 2, y + 4, w - 4, d - 8, 5, 0xb7dfe4, 0x6c9eb4, 0x527b98, 8);
        plane(g, x + 3, y + 6, w - 6, Math.max(2, d - 12), 13.2, car.color, false);
        line(g, p(x + 3, y + d, 7), p(x + w - 3, y + d, 7), 0xffe8ac, 2);
    }

    update(simulation, time) {
        updateMallPeople(this.scene, this.people, simulation.customers, simulation.employees, time, this.fixtures);
        const alive = new Set();
        for (const car of simulation.traffic.cars) {
            alive.add(car.id);
            if (!this.cars.has(car.id)) this.cars.set(car.id, this.graphics(0));
            const g = this.cars.get(car.id);
            g.setDepth(p(car.x, car.y + 14).y);
            this.drawCar(g, car);
        }
        for (const [id, g] of this.cars) if (!alive.has(id)) { g.destroy(); this.cars.delete(id); }
    }
}
