import { legacyPlanets as planets } from './data.js';
import { freshPlanet } from './simulation.js';

// Historical layout is explicit: validating old saves must not depend on the
// current department placement. These arrays include the first Frost update.
export const previousWorldDepartments = {
    venus: ['fruit', 'bakery', 'beverage'],
    mars: ['meat', 'snack', 'beverage'],
    europa: ['footwear', 'clothing', 'bakery', 'frost'],
    aurora: ['fruit', 'bakery', 'snack'],
    cinder: ['meat', 'beverage', 'snack'],
    elysium: ['footwear', 'clothing', 'fruit']
};

const homeForDepartment = {
    fruit: 'venus', bakery: 'venus', clothing: 'venus',
    meat: 'mars', footwear: 'mars', snack: 'mars',
    beverage: 'europa', frost: 'europa', toy: 'europa'
};

const destination = (planet, department) => ['venus', 'mars', 'europa'].includes(planet)
    ? homeForDepartment[department] : planet;

export function migrateHomeWorlds(state) {
    const previous = state.planets;
    const next = Object.fromEntries(planets.map(config => {
        const source = previous[config.id];
        const result = freshPlanet(config);
        result.owned = source.owned;
        result.transport = source.transport;
        result.nextDispatch = source.nextDispatch;
        return [config.id, result];
    }));

    for (const [planetId, source] of Object.entries(previous)) {
        for (const [id, entry] of Object.entries(source.departments)) {
            const target = next[destination(planetId, id)], department = target.departments[id];
            // Existing duplicate departments become one with their best value and
            // speed, and all stock. Never add levels or revalue manufactured goods.
            department.owned ||= entry.owned;
            department.value = Math.max(department.value, entry.value);
            department.speed = Math.max(department.speed, entry.speed);
            if (entry.owned) {
                target.owned = true;
                target.transport = Math.max(target.transport, source.transport);
                target.nextDispatch = Math.min(target.nextDispatch, source.nextDispatch);
            }
            for (const lot of entry.stock) {
                const existing = department.stock.find(item => item.productId === lot.productId);
                if (existing) {
                    existing.quantity += lot.quantity;
                    existing.value += lot.value;
                } else department.stock.push({ ...lot });
            }
        }
    }

    // A mixed shipment can now belong to two worlds. Split its items while keeping
    // its manufacture values and arrival time. Only new splits receive new IDs.
    state.cargo = state.cargo.flatMap(batch => {
        const groups = new Map();
        for (const item of batch.items) {
            const planetId = destination(batch.planetId, item.department);
            if (!groups.has(planetId)) groups.set(planetId, []);
            groups.get(planetId).push(item);
        }
        // Preserve even an empty historical batch; its original validator permits it.
        if (!groups.size) return [{ ...batch }];
        return [...groups.entries()].map(([planetId, items], index) => {
            next[planetId].owned = true;
            return { ...batch, id: index === 0 ? batch.id : state.nextCargoId++, planetId, items,
                quantity: items.reduce((n, item) => n + item.quantity, 0),
                value: items.reduce((n, item) => n + item.value, 0) };
        });
    });
    state.planets = next;
    state.worldLayoutVersion = 2;
}
