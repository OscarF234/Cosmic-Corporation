import { shipDeck, shipDisplay, shipFloors, shipCockpit, shipWalkway, departmentShip, spaceship } from '../data/spaceship.js';
import { BUILDINGS, buildingPoint as point, buildingRect as rect, simulationPoint, departmentStyles } from '../data/headquarters.js';
import { shipFixtureAt } from './SpaceshipRenderer.js';
import { drawFactoryAutomation } from './FactoryAutomationArt.js';

const ink = 0x354453, steel = 0x647784;
function box(g, x, y, w, h, color, radius = 3, edge = ink) {
    g.fillStyle(edge).fillRoundedRect(x, y, w, h, radius);
    g.fillStyle(color).fillRoundedRect(x + 2, y + 2, Math.max(0, w - 4), Math.max(0, h - 4), Math.max(0, radius - 1));
}
function line(g, x, y, endX, endY, color = steel, width = 2) {
    g.lineStyle(width, color).beginPath().moveTo(x, y).lineTo(endX, endY).strokePath();
}
function shadow(g, x, y, w, h = 8) { g.fillStyle(ink, .13).fillEllipse(x, y, w, h); }

// Rendering and click projection only. All positions, inventory, queues, money
// and upgrades come from the existing simulation; no second economy lives here.
export class HeadquartersRenderer {
    constructor(scene) {
        this.scene = scene; this.static = []; this.people = new Map(); this.goods = [];
        this.background = scene.add.graphics().setDepth(-30);
        this.structure = scene.add.graphics().setDepth(-20);
        this.decor = scene.add.graphics().setDepth(-10);
        this.lift = scene.add.graphics().setDepth(16);
        this.effects = scene.add.graphics().setDepth(30);
    }
    label(x, y, text, size = 15, color = '#354453', depth = 2) {
        const item = this.scene.add.text(x, y, text, { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`,
            fontStyle: 'bold', color, resolution: 2 }).setDepth(depth);
        this.static.push(item); return item;
    }
    image(key, x, y, width, height, depth = 10, target = this.static) {
        this.scene.textures.get(key).setFilter(0);
        const item = this.scene.add.image(x, y, key).setOrigin(0).setDisplaySize(width, height).setDepth(depth);
        target.push(item); return item;
    }
    rebuild(simulation) {
        this.static.forEach(item => item.destroy()); this.static = [];
        this.background.clear(); this.structure.clear(); this.decor.clear();
        const g = this.structure, bg = this.background, wing = simulation.selectedShip === 1;
        const top = wing ? 986 : 438, base = 1662;
        bg.fillStyle(0xdce5e5).fillRect(-600, -200, 3400, 2200);
        // A quiet campus backdrop, sky above grade and a visible service basement.
        bg.fillStyle(0xc5d5d5).fillRect(-600, 1401, 3400, 500);
        bg.fillStyle(0x96aaa7).fillRect(-600, 1414, 3400, 8);
        for (const [x, y, w] of [[-160, 1216, 160], [2210, 1176, 210]]) {
            bg.fillStyle(0xc6d3d4).fillRect(x, y, w, 180);
            for (let i = 0; i < 3; i++) bg.fillStyle(0xb5c9cb).fillRect(x + 18 + i * 50, y + 20, 25, 75);
        }
        // Actual building silhouette: foundation, piers, flat roof and plant room.
        g.fillStyle(0x354453, .15).fillRect(198, top + 14, 1908, base - top + 18);
        box(g, 186, top, 1908, base - top, 0xa8b4b4, 2);
        box(g, 170, top - 24, 1940, 26, 0x647784, 1);
        g.fillStyle(0xb8c8c7).fillRect(174, top - 22, 1932, 5);
        box(g, 1550, top - 95, 230, 70, 0xbecac7, 3);
        for (let x = 1570; x < 1750; x += 28) line(g, x, top - 75, x, top - 45, 0x839897, 8);
        for (const x of [202, 1066, 1194, 2072]) {
            g.fillStyle(0x536975).fillRect(x, top, 14, base - top);
            g.fillStyle(0x84969d).fillRect(x + 2, top, 3, base - top);
        }
        this.label(245, top - 64, BUILDINGS[simulation.selectedShip].name.toUpperCase(), 27);
        this.label(710, top - 55, 'IDLE EMPIRE / INDUSTRIAL CAMPUS', 13, '#647784');
        for (const deck of shipFloors(simulation)) this.room(deck, simulation);
        if (!wing) this.supportRoom({ ...shipDeck(3), y: 342, walkY: 470 }, 'PLANT & MAINTENANCE', false);
        this.lobby(shipWalkway(simulation), simulation);
        this.supportRoom(shipCockpit(simulation), 'OPERATIONS / CONTROL', true);
        // A small public access spine. Extra saved arrival sources become
        // circulation entrances, rather than airborne vehicle docks.
        const entrances = simulation.visibleDocks.filter((dock, i, all) => all.findIndex(other => other.shuttle.y === dock.shuttle.y) === i);
        const accessTop = Math.min(...entrances.map(d => point({ x: 0, y: d.shuttle.y }).y)) - 92;
        box(g, 56, accessTop, 132, 1416 - accessTop, 0xb3c1c0, 2);
        for (let y = accessTop + 30; y < 1376; y += 90) {
            for (let i = 0; i < 6; i++) line(g, 65 + i * 17, y + 54 - i * 8, 82 + i * 17, y + 54 - i * 8, 0x7e9298, 3);
        }
        for (const dock of entrances) {
            const at = point({ x: 94, y: dock.shuttle.y });
            box(this.decor, at.x - 16, at.y - 78, 54, 80, 0x6a8a8e, 4);
            box(this.decor, at.x - 10, at.y - 69, 42, 58, 0xc5dfe0, 2);
            line(this.decor, at.x + 11, at.y - 68, at.x + 11, at.y - 12, 0x6d9198);
            this.decor.fillStyle(0xeebd65).fillRect(at.x - 18, at.y - 2, 122, 8);
        }
        this.label(59, 1440, simulation.isEmpire ? 'CARGO' : 'PUBLIC', 12, '#536975');
        this.label(59, 1458, 'ACCESS', 12, '#536975');
        const shaftX = point({ x: spaceship.liftX - 44, y: 0 }).x;
        box(g, shaftX, top + 6, 112, base - top - 22, 0x7c8e97, 2);
        box(g, shaftX + 13, top + 48, 86, base - top - 70, 0x455966, 1);
        for (const x of [shaftX + 23, shaftX + 87]) line(g, x, top + 50, x, base - 22, 0xa9b8ba, 4);
        this.label(shaftX + 22, top + 20, 'LIFT', 15, '#fff4db');
        this.label(230, 1644, 'LOGISTICS LEVEL / GOODS IN', 12, '#dce6e2');
        for (const checkout of simulation.checkouts) {
            if (departmentShip(checkout.stallIndex) !== simulation.selectedShip) continue;
            const at = point(checkout), theme = departmentStyles[checkout.stallIndex];
            box(this.decor, at.x - 3, at.y - 3, 32, 43, theme.accent, 5);
            box(this.decor, at.x - 8, at.y - 9, 40, 10, 0xe8e9dc, 3);
            box(this.decor, at.x + 8, at.y - 23, 24, 18, 0x4a6071, 4);
            this.decor.fillStyle(0x92d3c7).fillRoundedRect(at.x + 11, at.y - 20, 18, 11, 2);
        }
        // Registers must occlude cashiers' legs but stay behind shoppers.
        this.decor.setDepth(13);
    }
    room(deck, simulation) {
        if (deck.id === 'stockroom') { this.supportRoom(deck, 'LOGISTICS & SUPPLY', false); return; }
        const r = rect(deck), theme = departmentStyles[deck.shopIndex], shop = simulation.stalls[deck.shopIndex], g = this.structure;
        g.fillStyle(shop ? theme.wall : 0xcbd1ca).fillRect(r.x, r.y, r.width, r.height);
        g.fillStyle(shop ? theme.pale : 0xbec8c1).fillRect(r.x, r.y + 72, r.width, r.height - 72);
        g.fillStyle(0x354453, .06).fillRect(r.x, r.y + 84, r.width, 8);
        // Two understated windows establish depth without wallpapering the room.
        for (const offset of [300, 540]) {
            box(g, r.x + offset, r.y + 22, 130, 53, shop ? 0xd4e3df : 0xb5c2bf, 3, 0xa4b6b3);
            line(g, r.x + offset + 65, r.y + 24, r.x + offset + 65, r.y + 73, 0xa4b6b3);
        }
        box(g, r.x + 12, r.y + 13, 270, 57, shop ? theme.accent : 0x83948f, 2);
        this.label(r.x + 25, r.y + 21, deck.name, 24, '#ffffff');
        this.label(r.x + 26, r.y + 49, shop ? (simulation.isEmpire ? 'AUTOMATED PRODUCTION / SHIPPING' : theme.caption) : 'RESERVED / FIT OUT IN BUILD', 10, '#f6f4e7');
        const floor = point({ x: deck.x, y: deck.walkY }).y;
        g.fillStyle(0xa7b8b4).fillRect(r.x - 3, floor - 6, r.width + 6, 23);
        g.fillStyle(0xe5e8dd).fillRect(r.x - 3, floor - 6, r.width + 6, 4);
        g.fillStyle(0x5c737c).fillRect(r.x - 15, floor + 17, r.width + 30, 17);
        if (!shop) {
            box(g, r.x + 365, r.y + 90, 210, 96, 0xa9b5b1, 2, 0x7d918e);
            for (let y = r.y + 102; y < r.y + 180; y += 15) line(g, r.x + 372, y, r.x + 567, y, 0x8fa29d);
            this.crate(g, r.x + 680, floor - 33, 38); this.crate(g, r.x + 723, floor - 33, 38);
            this.label(r.x + 411, r.y + 122, simulation.isEmpire ? 'RESERVED' : 'TO LET', 19, '#627775');
            return;
        }
        // Fit out only the space in use; reserve the remaining back wall behind
        // a quiet shutter. Customers still have an unobstructed front aisle.
        const activeWidth = Math.min(r.width, 430 + (shop.displaysBuilt - 1) * 123);
        if (activeWidth < r.width - 30) {
            const reserveX = r.x + activeWidth + 14, reserveWidth = r.width - activeWidth - 22;
            g.fillStyle(0xd3dbd0).fillRect(reserveX, r.y + 8, reserveWidth, r.height - 14);
            box(g, reserveX + 12, r.y + 79, reserveWidth - 24, 104, 0xb6c2b9, 2, 0x95a99f);
            for (let y = r.y + 92; y < r.y + 176; y += 18) line(g, reserveX + 17, y, reserveX + reserveWidth - 17, y, 0xa0b2a8);
            this.label(reserveX + 22, r.y + 45, 'EXPANSION BAY', 13, '#879b91');
        }
        this.equipment(g, { ...r, width: activeWidth }, deck.shopIndex);
        for (let i = 0; i < 5; i++) {
            const display = rect(shipDisplay(deck.shopIndex, i));
            if (i >= shop.displaysBuilt) {
                // A reserved fixture footprint, not a ghosted full shop counter.
                if (i <= shop.expansion) {
                    g.fillStyle(theme.dark, .12).fillRoundedRect(display.x + 7, floor - 12, display.width - 14, 10, 3);
                    this.label(display.x + 35, floor - 35, '+', 22, '#41976b');
                }
                continue;
            }
            shadow(g, display.x + display.width / 2, floor - 4, display.width + 8);
            if (deck.shopIndex < 3) this.image(`hq-${theme.fixture}`, display.x - 2, floor - 72, display.width + 4, 66, 12);
            else this.fixture(g, display.x, floor - 70, display.width, theme, deck.shopIndex);
        }
    }
    fixture(g, x, y, w, theme, index) {
        box(g, x, y + 15, w, 48, theme.accent, 6);
        box(g, x - 3, y + 9, w + 6, 12, 0xf6efdc, 4);
        if (index === 3) {
            for (let i = 0; i < 3; i++) { box(g, x + 9 + i * 29, y - 25, 23, 38, [0xe8b651,0xbcd36f,0xd8889c][i], 5); line(g, x + 20 + i * 29, y + 7, x + 20 + i * 29, y + 20, ink, 4); }
        } else if (index === 4) {
            for (let i = 0; i < 4; i++) box(g, x + 8 + i * 23, y - 11, 19, 24, [0xe6b957,0x82b4ad,0xcb7580,0x9f8ab2][i], 4);
        } else if (index === 5) {
            box(g, x + 18, y - 15, w - 36, 29, 0xe0dbe9, 2);
            g.fillStyle(theme.dark).fillEllipse(x + w / 2, y, 48, 17);
        } else {
            line(g, x + 12, y + 8, x + 12, y - 39, steel, 4); line(g, x + w - 12, y + 8, x + w - 12, y - 39, steel, 4);
            line(g, x + 12, y - 36, x + w - 12, y - 36, steel, 4);
            for (let i = 0; i < 3; i++) { line(g, x + 29 + i * 24, y - 36, x + 29 + i * 24, y - 26, steel); box(g, x + 19 + i * 24, y - 25, 20, 30, i % 2 ? 0xd2b77d : theme.accent, 4); }
        }
        g.fillStyle(theme.dark).fillRect(x + 8, y + 51, w - 16, 8);
    }
    equipment(g, r, index) {
        const theme = departmentStyles[index], x = r.x + r.width - 150, y = r.y + 86;
        if (index < 3) {
            if (index === 0) this.image('hq-shelf', x - 50, y, 180, 75, -9);
            if (index === 1) this.image('hq-cooler', x + 12, y - 4, 112, 102, -9);
            if (index === 2) this.image('hq-oven', x + 4, y - 14, 119, 109, -9);
            return;
        }
        if (index === 4) {
            box(g, x - 50, y, 180, 63, 0xc7a875, 3, 0x8d795e);
            for (const row of [0, 1]) for (let i = 0; i < 6; i++) {
                const color = [0xe5b766,0x72b4b3,0xd4898d][i % 3];
                box(g, x - 41 + i * 28, y + 5 + row * 28, 21, 24, color, 3, 0x987d68);
            }
            for (const row of [24, 54]) g.fillStyle(0x8f7655).fillRect(x - 47, y + row, 174, 5);
        } else if (index === 3) {
            box(g, x + 12, y - 4, 112, 102, 0xa7b5b7, 5);
            for (const offset of [20, 69]) { box(g, x + offset, y + 5, 44, 77, 0xc6e3e5, 4, 0x718c95); line(g, x + offset + 34, y + 34, x + offset + 34, y + 54, ink, 3); }
            g.fillStyle(theme.accent).fillRect(x + 24, y - 1, 88, 5);
        } else if (index === 5) {
            for (let i = 0; i < 3; i++) { box(g, x + i * 44, y + 25 - i * 10, 37, 60 + i * 10, 0xe5dfea, 2, 0xa49bb5); g.fillStyle(theme.dark).fillEllipse(x + 19 + i * 44, y + 24 - i * 10, 32, 12); }
        } else {
            box(g, x + 24, y - 14, 95, 110, 0xc7b8c6, 4, 0xa393a3);
            line(g, x + 72, y - 10, x + 72, y + 92, 0xa393a3, 2);
            // Fabric rolls, not a humanoid mannequin.
            box(g, x - 7, y + 27, 42, 56, theme.accent, 4);
            g.fillStyle(0xe7cbd5).fillEllipse(x + 14, y + 27, 42, 14);
            g.fillStyle(theme.dark).fillEllipse(x + 14, y + 27, 17, 6);
        }
    }
    crate(g, x, y, size = 32) {
        box(g, x, y, size, size, 0xcba477, 2, 0x927a5c);
        g.fillStyle(0xe2c79b).fillRect(x + 3, y + 3, size - 6, 5);
        line(g, x + size / 2, y + 9, x + size / 2, y + size - 3, 0x9d815d, 3);
    }
    supportRoom(deck, title, office) {
        const r = rect({ ...deck, height: 136 }), g = this.structure, floor = point({ x: 0, y: deck.walkY }).y;
        g.fillStyle(office ? 0xe6ece8 : 0xdce3dc).fillRect(r.x, r.y, r.width, r.height);
        this.label(r.x + 20, r.y + 18, title, 22, '#536975');
        this.label(r.x + 20, r.y + 48, office ? 'SITE MANAGEMENT & EXPANSION' : deck.id === 'stockroom' ? 'GOODS IN / RESTOCKING' : 'AIR / WATER / POWER', 11, '#859793');
        if (office) {
            for (let i = 0; i < 3; i++) { box(g, r.x + 250 + i * 150, r.y + 86, 120, 64, 0xa6b8b6, 3); box(g, r.x + 278 + i * 150, r.y + 62, 65, 40, 0x5e7b86, 5); box(g, r.x + 283 + i * 150, r.y + 67, 55, 30, 0xa9d3cd, 3); }
        } else if (deck.id === 'stockroom') {
            for (const offset of [240, 480, 680]) {
                box(g, r.x + offset, r.y + 80, 120, 101, 0xa6b5b2, 2, 0x758b8d);
                for (const row of [0, 1]) for (let i = 0; i < 3; i++) this.crate(g, r.x + offset + 8 + i * 35, r.y + 85 + row * 48, 30);
            }
        } else {
            for (let i = 0; i < 3; i++) { box(g, r.x + 290 + i * 132, r.y + 77, 98, 103, 0xa3b8b7, 12); box(g, r.x + 305 + i * 132, r.y + 92, 68, 44, 0x718b91, 4); line(g, r.x + 309 + i * 132, r.y + 154, r.x + 370 + i * 132, r.y + 154, 0x627e83, 4); }
        }
        g.fillStyle(0x7e9498).fillRect(r.x - 12, floor - 5, r.width + 24, 27);
        g.fillStyle(0xbacbc7).fillRect(r.x - 12, floor - 5, r.width + 24, 4);
    }
    lobby(deck, simulation) {
        const r = rect({ ...deck, height: 64 }), g = this.structure;
        g.fillStyle(0xe6e9dc).fillRect(r.x, r.y, r.width, r.height);
        this.label(r.x + 35, r.y + 12, 'OUTBOUND / AUTOMATED SHIPPING', 20, '#4f7374');
        for (const offset of [350, 750, 1300, 1610]) {
            box(g, r.x + offset, r.y + 14, 146, 48, 0xc6dddd, 3, 0x87a6a7);
            line(g, r.x + offset + 73, r.y + 16, r.x + offset + 73, r.y + 60, 0x87a6a7, 3);
        }
        g.fillStyle(0xa6bbb5).fillRect(r.x, r.y + r.height - 3, r.width, 26);
        for (const offset of [220, 690, 1240, 1740]) {
            if (simulation?.isEmpire) {
                box(g, r.x + offset, r.y + 65, 90, 12, 0x859e9c, 2);
                this.crate(g, r.x + offset + 5, r.y + 35, 34);
                this.crate(g, r.x + offset + 43, r.y + 35, 34);
            } else {
                box(g, r.x + offset, r.y + 60, 72, 19, 0xba9975, 3, 0x8b7a67);
                line(g, r.x + offset + 8, r.y + 78, r.x + offset + 8, r.y + 91, steel, 4);
                line(g, r.x + offset + 64, r.y + 78, r.x + offset + 64, r.y + 91, steel, 4);
            }
        }
    }
    sync(simulation) {
        this.simulation = simulation;
        const layout = `${simulation.selectedShip}:${simulation.stalls.map(s => `${s.expansion},${s.displaysBuilt}`).join('|')}:${simulation.checkouts.length}:${simulation.docks.length}`;
        if (layout !== this.lastLayout) { this.lastLayout = layout; this.rebuild(simulation); this.lastStock = ''; }
        const stock = simulation.stalls.map((s, i) => `${s.operations.inventory.apples}:${s.displayLevels.map((_, j) => simulation.getProduct(i, undefined, j).id).join(',')}`).join('|');
        if (stock === this.lastStock) return;
        this.lastStock = stock; this.goods.forEach(item => item.destroy()); this.goods = [];
        simulation.stalls.forEach((shop, index) => {
            if (departmentShip(index) !== simulation.selectedShip) return;
            for (let display = 0; display < shop.displaysBuilt; display++) {
                const r = rect(shipDisplay(index, display)), product = simulation.getProduct(index, undefined, display);
                if (simulation.isEmpire) this.image(`hq-product-${product.id}`, r.x + 37, r.y - 42, 38, 38, 14, this.goods);
                const count = Math.max(0, Math.ceil((shop.operations.inventory.apples - display) / shop.displaysBuilt));
                for (let cell = 0; cell < Math.min(7, Math.ceil(count / 2)); cell++)
                    this.image(`hq-product-${product.id}`, r.x + 5 + cell * 14, r.y + 16, 16, 16, 14, this.goods);
            }
        });
    }
    pick(at) {
        const simulationAt = simulationPoint(at);
        // Reception is an obvious route to entrance upgrades, not a phantom dock.
        if (simulationAt.x >= 56 && simulationAt.x < 210 && simulationAt.y > 940 && simulationAt.y < 1030) return 'docks';
        return shipFixtureAt(simulationAt, this.simulation.checkouts, this.simulation);
    }
    update(simulation, time) {
        this.sync(simulation);
        if(simulation.isEmpire){drawFactoryAutomation(this,simulation,time);return;}
        this.effects.clear(); this.lift.clear();
        const seen = new Set();
        const cabin = simulation.selectedShip ? simulation.wingLift : simulation.lift;
        const levels = simulation.selectedShip ? simulation.wingLiftLevels : simulation.liftLevels;
        const at = point({ x: spaceship.liftX - 22, y: cabin.y });
        const width = (42 + levels.capacity * 20) * .9;
        // Capacity changes the actual cabin width inside the fixed circulation core.
        shadow(this.lift, at.x + width / 2, at.y + 2, width + 10);
        box(this.lift, at.x, at.y - 90, width, 94, 0xe2bc64, 4);
        box(this.lift, at.x + 4, at.y - 73, width - 8, 68, 0xbed0cb, 2);
        this.lift.fillStyle(0xf7ecd0).fillRect(at.x + 4, at.y - 86, width - 8, 6);
        const agents = [...simulation.customers, ...simulation.employees];
        for (const person of agents) {
            if (person.shipId !== simulation.selectedShip) continue;
            seen.add(person.id);
            if (!this.people.has(person.id)) {
                const key = person.role ? 'hq-worker' : person.id % 2 ? 'hq-customer-b' : 'hq-customer-a';
                const body = this.image(key, 0, 0, 28, 66, 21, []);
                body.setOrigin(.5, 1); this.people.set(person.id, body);
            }
            const p = point(person), body = this.people.get(person.id);
            const walking = person.walking, phase = person.walkTime * 10;
            const bob = walking ? Math.abs(Math.sin(phase)) * 2 : Math.sin(time * 2 + person.id) * .3;
            const foreground = person.hasPaid || person.role === 'stocker';
            const floorY = p.y + (foreground && !['inLift', 'boardingLift'].includes(person.state) ? 8 : 0);
            body.setPosition(p.x, floorY - bob).setFlipX(person.facing === -1).setRotation(walking ? Math.sin(phase) * .035 : 0)
                .setDepth(person.role === 'cashier' ? 11 : 21 + Number(foreground));
            shadow(this.effects, p.x, floorY - 1, 24, 5);
            if (person.hasApple || person.carriedApples > 0) {
                const x = p.x + (person.facing === -1 ? -20 : 10);
                box(this.effects, x, floorY - 26, 16, 19, person.role ? 0xc99d69 : 0xe7c579, 3);
                line(this.effects, x + 4, floorY - 26, x + 4, floorY - 30, 0x8c754d);
                line(this.effects, x + 12, floorY - 26, x + 12, floorY - 30, 0x8c754d);
            }
            if (person.service) {
                box(this.effects, p.x - 16, floorY - 77, 32, 7, 0xe2e8df, 3);
                this.effects.fillStyle(person.service === 'checkout' ? 0x4baaa7 : 0xe7b65c).fillRoundedRect(p.x - 14, floorY - 75, Math.max(0, 28 * person.serviceProgress), 3, 1);
            }
        }
        for (const [id, body] of this.people) if (!seen.has(id)) { body.destroy(); this.people.delete(id); }
    }
    destroy() {
        [...this.static, ...this.goods, ...this.people.values(), this.structure, this.background, this.decor, this.lift, this.effects].forEach(item => item.destroy());
    }
}
