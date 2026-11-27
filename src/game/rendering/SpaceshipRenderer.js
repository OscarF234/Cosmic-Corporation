import { WorldArt, worldPixel } from './WorldArt.js';
import { shipDeck, shipDisplay, shipFloors, shipStockroom, shipCockpit, shipAddedHeight, shipTowerHeight, shipWalkway, shipWingLiftX, shipWingRoomOffset, MAX_LIFT_WIDTH, MAX_SHOP_STALLS, spaceship, departmentShip, FLEET } from '../data/spaceship.js';
import { drawCockpit, drawPilot } from './shipCockpitArt.js';
import { shipColors as c, pixel, frame, crate, pixelProduct, pixelPerson } from './shipPixelArt.js';
import { drawShipHull, drawBoosters } from './shipHullArt.js';
import { departments } from '../data/departments.js';
import { drawRoomShell, drawLockedRoom, drawReservedStall, drawShopFixture, drawDepartmentEquipment, roomThemes } from './shipRoomArt.js';
import { drawSpaceBackground } from './spaceBackground.js';

export function shipFixtureAt(point, checkouts, simulation) {
    const contains = r => point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height;
    const selected = simulation?.selectedShip ?? 0;
    if (simulation && contains(shipCockpit(simulation))) return 'ship';
    if (simulation?.visibleDocks.some(dock => contains({ x: 94, y: dock.shuttle.y - 72, width: 140, height: 132 }))) return 'docks';
    const top = selected ? 660 : 242;
    if (contains({ x: spaceship.liftX - 44, y: top, width: 124, height: 1208 - top })) return selected ? 'wingLift' : 'lift';
    if (contains(shipStockroom(simulation))) return 'stockroom';
    for (let shop = 0; shop < 7; shop++) {
        if (departmentShip(shop) !== selected) continue;
        if (simulation && !simulation.stalls[shop]) {
            if (contains(shipDeck(shop))) return 'build';
            continue;
        }
        for (let i = 0; i < (simulation ? MAX_SHOP_STALLS : 1); i++) {
            const rect = shipDisplay(shop, i);
            if (contains({ ...rect, y: rect.y - 6, height: rect.height + 14 })) {
                if (simulation && i >= simulation.stalls[shop].displaysBuilt) return i <= simulation.stalls[shop].expansion ? departments[shop].id : 'ship';
                return `${departments[shop].id}${i ? `:${i}` : ''}`;
            }
        }
    }
    for (const counter of checkouts) {
        if (departmentShip(counter.stallIndex) !== selected) continue;
        if (contains({ ...counter, y: counter.y - 14, height: counter.height + 20 })) return departments[counter.stallIndex].id;
    }
    return null;
}

export class SpaceshipRenderer {
    constructor(scene) {
        this.worldArt = scene.textures ? new WorldArt(scene) : null;
        this.scene = scene; this.people = new Map(); this.labels = [];
        this.background = scene.add.graphics().setDepth(-28);
        this.environment = scene.add.graphics().setDepth(-10);
        this.hullBase = scene.add.graphics().setDepth(-12);
        this.stock = scene.add.graphics().setDepth(11);
        this.counters = scene.add.graphics().setDepth(10);
        // Exterior shuttles sit behind the cutaway ship structure.
        this.shuttleArt = scene.add.graphics().setDepth(-11);
        this.liftArt = scene.add.graphics().setDepth(12);
        this.wingLiftArt = scene.add.graphics().setDepth(12);
        this.engineArt = scene.add.graphics().setDepth(-5);
        this.pilot = scene.add.graphics();
        if (this.worldArt) for (const g of [this.background, this.environment, this.hullBase, this.stock, this.counters, this.shuttleArt, this.liftArt, this.wingLiftArt, this.engineArt]) g.pixelGrid = 2;
    }
    label(x, y, text, size = 10, color = '#c6d6d8', depth = 2) {
        const label = this.scene.add.text(x, y, text, { fontFamily: '"Pixelify Sans", monospace', fontSize: `${size}px`,
            fontStyle: 'bold', color, stroke: '#10172c', strokeThickness: 2, resolution: 1 }).setDepth(depth);
        this.labels.push(label); return label;
    }
    drawEnvironment(simulation) {
        const g = this.environment; g.clear();
        this.labels.forEach(label => label.destroy()); this.labels = [];
        this.hullBase.clear(); drawShipHull(this.hullBase, simulation, !!this.worldArt);
        this.worldArt?.rebuild(simulation);
        const vessel = FLEET[simulation.selectedShip];
        this.label(336, simulation.selectedShip ? 660 : 240, `${vessel.name.toUpperCase()} / ${vessel.subtitle.toUpperCase()}`, 12, '#b7cfd6');
        for (const deck of shipFloors(simulation)) {
            const index = deck.shopIndex, shop = simulation.stalls[index];
            const cargo = deck.id === 'stockroom', locked = !cargo && !shop;
            drawRoomShell(g, deck, locked, index === 0 && !!this.worldArt && !locked);
            const theme = roomThemes[deck.id];
            this.label(deck.x + (index === 0 && this.worldArt ? 42 : 16), deck.y + 30, deck.name.toUpperCase(), 14,
                locked ? '#8497a9' : '#f8edce');
            const captions = ['HYDROPONICS / FRESH PRODUCE', 'COLD CHAIN / PRIME CUTS', 'OVEN-FRESH / ORBIT BAKED',
                'DISPENSE / REFRESH / REPEAT', 'SNACKS FOR THE LONG HAUL', 'FOOTWEAR / ALL GRAVITIES', 'TAILORED FOR THE STARS'];
            this.label(deck.x + 16, deck.y + 51,
                locked ? 'SEALED / AWAITING FIT-OUT' : cargo ? 'LOGISTICS / LOCAL SHIP CREW' : captions[index],
                8, locked ? '#647b8c' : '#bbc9c8');
            this.label(deck.x + deck.width - 80, deck.y + 30, `DECK ${deck.number}`, 8, '#8ca6b4');
            if (locked) {
                if (!this.worldArt) drawLockedRoom(g, deck, index);
                this.label(deck.x + 515, deck.y + 36, index === simulation.stalls.length ? 'NEXT CONVERSION' : 'RESERVED BAY', 9, '#a58d61');
            } else if (!cargo) {
                if (!this.worldArt && index !== 2) drawDepartmentEquipment(g, deck);
                for (let i = 0; i < MAX_SHOP_STALLS; i++) {
                    const display = shipDisplay(index, i);
                    if (i < shop.displaysBuilt) this.drawDisplay(g, display, index);
                    else {
                        if (!this.worldArt) drawReservedStall(g, display, i <= shop.expansion);
                        const fresh = index === 0 && this.worldArt;
                        this.label(display.x + 24, display.y + (fresh ? 28 : -12), i <= shop.expansion ? 'READY TO FIT' : 'SEALED BAY', 8, i <= shop.expansion ? '#a3d3b0' : '#7d929f');
                    }
                }
            } else if (!this.worldArt) {
                FLEET[simulation.selectedShip].shops.forEach((i, slot) => {
                    const x = deck.x + 850 - slot * 112, owned = !!simulation.stalls[i];
                    frame(g, x - 18, deck.y + 66, 110, 42, 0x425c76, 0x172a3e, 3);
                    pixel(g, x - 14, deck.y + 69, 102, 4, owned ? departments[i].accent : 0x4c6174);
                    for (const offset of [-9, 15, 39]) {
                        if (owned) crate(g, x + offset, deck.y + 84);
                        else frame(g, x + offset, deck.y + 86, 20, 18, 0x2d4056, 0x4d6070, 1);
                    }
                    this.label(x - 8, deck.y + 55, owned ? departments[i].type.toUpperCase() : 'RESERVED', 8, owned ? '#c9d5d6' : '#687f90');
                });
                // Life-support machinery belongs to this hull, not an unopened shop.
                for (let x = deck.x + 52; x < deck.x + 212; x += 48) {
                    frame(g, x, deck.y + 48, 34, 68, 0x375569, 0x14283d, 3);
                    pixel(g, x + 7, deck.y + 54, 8, 50, 0x84b3ae);
                    for (let y = deck.y + 60; y < deck.y + 110; y += 12) pixel(g, x + 3, y, 28, 3, 0x213b52);
                }
            }
        }
        if (!simulation.selectedShip) {
            const utility = { ...shipDeck(3), id: 'stockroom', y: 342, walkY: 470 };
            drawRoomShell(g, utility);
            drawLockedRoom(g, utility, 2);
            this.label(utility.x + 16, utility.y + 30, 'REACTOR / ENGINEERING', 16, '#b3c7d4');
            this.label(utility.x + 16, utility.y + 51, 'SHIELDING / LIFE SUPPORT / AUXILIARY POWER', 8, '#9eaebc');
        }
        this.drawConcourse(g, simulation);
        const cockpit = shipCockpit(simulation);
        drawCockpit(g, cockpit);
        if (!this.worldArt) drawPilot(this.pilot, cockpit); else this.pilot.clear();
        this.label(cockpit.x + 16, cockpit.y + 26, 'FLIGHT DECK', 16, '#a9e5f3');
        this.label(cockpit.x + 16, cockpit.y + 46, `${vessel.name.toUpperCase()} / COMMAND`, 8, '#b1c1bf');
        const top = simulation.selectedShip ? 664 : 242, x = spaceship.liftX - 44;
        frame(g, x, top, 124, 1208 - top, 0x1c293f, c.ink, 4);
        pixel(g, x + 5, top + 5, 3, 1198 - top, 0x69819b);
        pixel(g, x + 116, top + 5, 3, 1198 - top, 0x69819b);
        this.label(x + 20, top + 12, 'LIFT', 10, simulation.selectedShip ? '#d1bdf4' : '#9ed9d6');
        const stops = new Set([...shipFloors(simulation).map(deck => deck.walkY), 1010, 1190,
            ...simulation.visibleDocks.map(dock => dock.shuttle.y)]);
        for (const y of stops) {
            pixel(g, 1180, y - 4, 36, 16, 0x738b9a);
            pixel(g, 1340, y - 4, 12, 16, 0x738b9a);
        }
        for (const dock of simulation.visibleDocks) {
            const y = dock.shuttle.y;
            frame(g, 106, y, 132, 12, 0x506984); pixel(g, 110, y, 126, 3, c.light);
            this.label(184, y - 46, `PORT ${dock.shipId ? 'A' : dock.id + 1}`, 9, '#f3dfb8');
            pixel(g, 188, y - 30, 26, 4, c.teal);
            for (let px = 112; px < 174; px += 12) pixel(g, px, y + 8, 6, 3, c.gold);
            // A visible front aisle leads from each airlock to the central lift.
            pixel(g, 188, y + 12, 1028, 13, 0x506984);
            pixel(g, 188, y + 14, 1028, 3, 0x9bafba);
        }
    }
    drawConcourse(g, simulation) {
        const bridge = shipWalkway(simulation);
        frame(g, bridge.x - 8, bridge.y - 6, bridge.width + 16, 88, c.hull, c.ink, 4);
        pixel(g, bridge.x, bridge.y, bridge.width, 60, 0x263c52);
        for (let x = bridge.x + 24; x < bridge.x + bridge.width - 32; x += 96) {
            frame(g, x, bridge.y + 12, 48, 22, 0x1a2d46, 0x638ba0);
            pixel(g, x + 3, bridge.y + 14, 42, 2, c.cyan);
        }
        frame(g, bridge.x, bridge.walkY - 4, bridge.width, 14, 0x7a899e);
        pixel(g, bridge.x, bridge.walkY - 4, bridge.width, 2, c.light);
        this.label(bridge.x + 110, bridge.y + 1, 'ARRIVALS / CREW CONCOURSE', 8, '#c4dfdf');
        if (!simulation.selectedShip) {
            frame(g, 188, 268, 1028, 48, 0x263c52, c.ink, 4);
            this.label(336, 276, 'AFT SERVICE ACCESS / NAVIGATION ARRAY', 9, '#8faebb');
            pixel(g, 188, 302, 1028, 13, 0x506984);
        }
    }
    drawDisplay(g, r, index) {
        if (this.worldArt || index === 2) return;
        drawShopFixture(g, r, departments[index].type);
        this.label(r.x + 34, r.y + 39, ['FRESH', 'PRIMAL', 'GOLDEN', 'COSMIC', 'CRUNCH', 'SOLE', 'ATTIRE'][index], 8, '#fff0ca', 13);
    }
    sync(simulation) {
        this.simulation = simulation;
        const layout = JSON.stringify([simulation.selectedShip, simulation.secondShipOwned, simulation.stalls.map(s => [s.expansion, s.displaysBuilt]), simulation.liftWidth, simulation.wingLiftLevels, simulation.docks.length]);
        if (layout !== this.lastLayout) { this.lastLayout = layout; this.drawEnvironment(simulation); this.lastStock = ''; }
        const stock = simulation.stalls.map((s, i) => `${s.displayLevels.map((_, j) => simulation.getProduct(i, undefined, j).id).join(',')}:${s.operations.inventory.apples}`).join('|');
        if (stock !== this.lastStock) {
            this.lastStock = stock; this.stock.clear();
            simulation.stalls.forEach((shop, index) => {
                if (departmentShip(index) !== simulation.selectedShip) return;
                for (let display = 0; display < shop.displaysBuilt; display++) {
                    const r = shipDisplay(index, display);
                    const count = Math.max(0, Math.ceil((shop.operations.inventory.apples - display) / shop.displaysBuilt));
                    if (this.worldArt || index === 2) {
                        // Seven pastry pockets represent the fourteen-item stock.
                        // Products remain live; the counter artwork contains no stock.
                        for (let cell = 0; cell < Math.ceil(count / 2); cell++) {
                            // Fresh Picks has three empty tray pockets. Keep the
                            // live products above their rims, away from dividers.
                            const fruit = index === 0 && this.worldArt;
                            const x = fruit ? r.x + 10 + Math.floor(cell / 2) * 30 + (cell % 2) * 12 : r.x + 5 + cell * 16;
                            pixelProduct(this.stock, x, r.y + (fruit ? 8 : 14), simulation.getProduct(index, undefined, display), 12, this.worldArt ? 2 : 1);
                        }
                        continue;
                    }
                    for (let cell = 0; cell < 14; cell++) {
                        const x = r.x + 4 + cell % 7 * 16, y = r.y + 2 + Math.floor(cell / 7) * 18;
                        frame(this.stock, x, y, 16, 18, index === 6 ? 0x583e54 : index === 5 ? 0x443957 : index === 4 ? 0x594250 : index === 3 ? 0x2c465b : index === 2 ? 0x514337 : index ? 0x244451 : 0x3b493d, index === 6 ? 0xd6a4c5 : index === 5 ? 0xa995ca : index === 4 ? 0xd3a68b : index === 3 ? 0x86becf : index === 2 ? 0xc3a36b : index ? 0x7fa8ba : 0x8e805d, 1);
                        if (cell < count) pixelProduct(this.stock, x + 2, y + 2, simulation.getProduct(index, undefined, display), 12, this.worldArt ? 2 : 1);
                        // Crisp transparent-bin corners keep each item contained.
                        pixel(this.stock, x + 1, y + 1, 4, 1, 0xd8f1eb, 0.55);
                        pixel(this.stock, x + 1, y + 1, 1, 4, 0xd8f1eb, 0.55);
                        pixel(this.stock, x + 11, y + 16, 4, 1, 0xd8f1eb, 0.35);
                    }
                }
            });
        }
        const counters = `${simulation.selectedShip}:${simulation.checkouts.length}:${simulation.liftWidth}:${simulation.wingOpen ? shipWingRoomOffset(simulation) : 0}`;
        if (this.lastCounters !== counters) {
            this.lastCounters = counters; this.counters.clear();
            for (const { x, y, width, height, stallIndex } of (this.worldArt ? [] : simulation.checkouts)) {
                if (departmentShip(stallIndex) !== simulation.selectedShip) continue;
                frame(this.counters, x, y, width, height, departments[stallIndex].accent);
                pixel(this.counters, x + 2, y + 2, width - 4, 5, c.cream);
                frame(this.counters, x + 8, y - 10, 16, 13, 0x263e55);
                pixel(this.counters, x + 10, y - 8, 12, 7, c.cyan);
                pixel(this.counters, x + 3, y + 7, 4, 12, 0xffffff, 0.12);
                pixel(this.counters, x + 2, y + height - 5, width - 4, 3, 0x293f54);
                for (let key = 0; key < 3; key++) pixel(this.counters, x + 5 + key * 5, y + 12, 3, 3, key === 2 ? c.green : c.cream);
                frame(this.counters, x + 5, y + 20, 15, 4, 0x1c3044);
                pixel(this.counters, x + 21, y + 19, 3, 3, c.gold);
            }
        }
    }
    pick(point) { return shipFixtureAt(point, this.simulation?.checkouts ?? [], this.simulation); }
    drawShuttle(shuttle, time, clear = true, accent = c.purple) {
        const g = this.shuttleArt; if (clear) g.clear();
        // Keep the roof below the upper docking rail, with feet level with the gangway.
        const x = Math.round(shuttle.x) - 86, y = shuttle.y - 56;
        pixel(g, x + 10, y, 72, 7, c.ink); frame(g, x, y + 6, 100, 48, 0x788ca4, c.ink, 3);
        pixel(g, x + 5, y + 9, 90, 5, 0xb3c4cd); pixel(g, x + 3, y + 35, 94, 7, accent);
        for (let i = 0; i < 3; i++) frame(g, x + 12 + i * 22, y + 18, 16, 13, 0x8fcedc);
        frame(g, x + 78, y + 19, 18, 35, 0x344b64); pixel(g, x + 82, y + 24, 10, 20, c.cyan);
        pixel(g, x + 11, y + 54, 16, 5, c.ink); pixel(g, x + 70, y + 54, 16, 5, c.ink);
        if (shuttle.phase !== 'docked') { pixel(g, x - 10 - Math.floor(time * 8) % 2 * 6, y + 25, 12, 14, c.purple); pixel(g, x - 6, y + 28, 8, 8, c.cyan); }
    }
    update(simulation, time) {
        drawSpaceBackground(this.background, time, !!this.worldArt);
        this.sync(simulation);
        const alive = new Set();
        this.worldArt?.beginFrame();
        for (const person of [...simulation.customers, ...simulation.employees]) {
            if (person.shipId !== simulation.selectedShip) continue;
            alive.add(person.id);
            if (!this.people.has(person.id)) this.people.set(person.id, this.scene.add.graphics());
            const g = this.people.get(person.id);
            const inLift = ['inLift', 'boardingLift'].includes(person.state);
            const foreground = person.role === 'stocker' || person.hasPaid || person.state === 'waitingLift';
            // The front aisle passes in front of checkout customers and fixtures.
            g.setPosition(Math.round(person.x), Math.round(person.y) + (foreground && !inLift ? 9 : 0)).setDepth(person.role === 'cashier' ? 9 : 20 + (foreground ? 1 : 0));
            if (this.worldArt) {
                const x = worldPixel(person.x), y = worldPixel(person.y) + (foreground && !inLift ? 8 : 0);
                this.worldArt.person(person, x, y, person.role === 'cashier' ? 9 : 20 + Number(foreground));
                g.pixelGrid = 2; g.clear(); g.setPosition(x, y).setDepth(24);
                if (person.carriedApples > 0 || person.hasApple) pixelProduct(g, person.facing === -1 ? -24 : 10, -22,
                    person.product ?? simulation.getProduct(person.stallIndex), 12, 2);
                if (person.service) {
                    frame(g, -12, -44, 24, 6, c.ink);
                    pixel(g, -10, -42, Math.floor(10 * person.serviceProgress) * 2, 2, person.service === 'checkout' ? c.cyan : c.gold);
                }
            } else pixelPerson(g, { ...person, product: person.product ?? simulation.getProduct(person.stallIndex) }, time);
        }
        for (const [id, g] of this.people) if (!alive.has(id)) { g.destroy(); this.people.delete(id); }
        this.shuttleArt.clear();
        if (!this.worldArt) simulation.visibleDocks.forEach(dock => this.drawShuttle(dock.shuttle, time, false, [c.purple, c.teal, c.gold, c.coral, c.cyan, c.green][dock.id]));
        const g = this.liftArt; g.clear(); this.wingLiftArt.clear();
        if (!this.worldArt) {
            const lift = simulation.selectedShip ? simulation.wingLift : simulation.lift;
            const levels = simulation.selectedShip ? simulation.wingLiftLevels : simulation.liftLevels;
            const y = Math.round(lift.y), width = 42 + levels.capacity * 20, x = spaceship.liftX - 22;
            frame(g, x, y - 58, width, 65, simulation.selectedShip ? 0x635a82 : 0x39546c, c.ink, 3);
            pixel(g, x + 4, y - 54, width - 8, 4, simulation.selectedShip ? 0xd1bdf4 : c.cyan);
            pixel(g, x + 4, y - 48, width - 8, 45, 0x243b50);
            pixel(g, x + 2, y + 2, width - 4, 4, c.light);
        }
        this.engineArt.clear(); drawBoosters(this.engineArt, time, simulation);
        this.worldArt?.update(simulation, time);
    }
}
