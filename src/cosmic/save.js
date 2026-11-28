import { CosmicSimulation } from "./simulation.js";

import { planets, planetById, departmentById, researchById, RULES } from "./data.js";

export const SAVE_KEY = "cosmic-corporation-save-v1";

export const LEGACY_KEY = "idle-empire-save";

const finite = (n, max = 1e90) => Number.isFinite(n) && n >= 0 && n <= max;

const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

const check = ok => {
    if (!ok) throw new Error("This save contains invalid corporation data.");
};

export function validateCosmicSave(input) {
    check(input?.version === 1 && input?.game === "cosmic-corporation" && finite(input.savedAt, 1e13));
    const d = input.state;
    check(d?.version === 1 && finite(d.money) && integer(d.elapsed, 0, 1e12) && finite(d.fraction, 1) && d.fraction < 1);
    check(integer(d.galaxy, 0, 1e5) && integer(d.charters, 0, 1e9) && integer(d.nextCargoId, 1, 1e12));
    check(Array.isArray(d.researched) && new Set(d.researched).size === d.researched.length && d.researched.every((id => researchById[id])));
    check(d.researched.every((id => researchById[id].requires.every((parent => d.researched.includes(parent))) && d.galaxy >= (researchById[id].galaxy ?? 0))));
    check(Array.isArray(d.discoveries) && d.discoveries.length <= 2e3 && d.discoveries.every((key => {
        if (typeof key !== "string") return false;
        const [department, id] = key.split(":");
        return departmentById[department]?.catalog.some((p => p.id === id));
    })));
    check(d.planets && Object.keys(d.planets).length === planets.length && d.planets.venus?.owned);
    const validateItem = (item, department) => item && departmentById[department]?.catalog.some((p => p.id === item.productId)) && finite(item.quantity, 1e18) && finite(item.value);
    for (const config of planets) {
        const p = d.planets[config.id];
        check(p && typeof p.owned === "boolean" && integer(p.transport, 1, RULES.maxTransport) && finite(p.nextDispatch, 1e12));
        check(p.departments && Object.keys(p.departments).length === config.departments.length);
        for (const id of config.departments) {
            const entry = p.departments[id];
            check(entry && typeof entry.owned === "boolean" && (!entry.owned || p.owned));
            check(integer(entry.value, 1, departmentById[id].catalog.at(-1).unlockLevel) && integer(entry.speed, 1, RULES.maxSpeed));
            check(Array.isArray(entry.stock) && entry.stock.length <= 50 && new Set(entry.stock.map((s => s.productId))).size === entry.stock.length && entry.stock.every((s => validateItem(s, id))));
            check(p.owned || entry.stock.length === 0);
        }
        check(config.system === "sol" || !p.owned || d.researched.includes("curvature"));
    }
    check(Array.isArray(d.cargo) && d.cargo.length <= 1e3 && new Set(d.cargo.map((c => c.id))).size === d.cargo.length);
    for (const c of d.cargo) {
        check(integer(c.id, 1, d.nextCargoId - 1) && planetById[c.planetId] && d.planets[c.planetId].owned && finite(c.departedAt, d.elapsed) && finite(c.arrivesAt, 1e12) && c.arrivesAt >= c.departedAt);
        check(finite(c.quantity, 1e18) && finite(c.value) && Array.isArray(c.items) && c.items.length <= 300 && c.items.every((s => planetById[c.planetId].departments.includes(s.department) && validateItem(s, s.department))));
        const sum = field => c.items.reduce(((n, s) => n + s[field]), 0);
        check(Math.abs(sum("value") - c.value) <= Math.max(1e-7, c.value * 1e-10) && Math.abs(sum("quantity") - c.quantity) <= Math.max(1e-7, c.quantity * 1e-10));
    }
    check(Array.isArray(d.recent) && d.recent.length <= 60 && d.recent.every((r => finite(r.earned) && r.planets && Object.entries(r.planets).every((([id, n]) => planetById[id] && finite(n))))));
    check(d.stats && [ "produced", "shipped", "delivered", "earned", "runEarned" ].every((key => finite(d.stats[key]))));
    check(d.stats.shipped <= d.stats.produced + 1e-5 && d.stats.delivered <= d.stats.shipped + 1e-5 && d.stats.runEarned <= d.stats.earned + 1e-5);
    return JSON.parse(JSON.stringify(input));
}

export const captureCosmicSave = (simulation, now = Date.now()) => ({
    game: "cosmic-corporation",
    version: 1,
    savedAt: now,
    state: simulation.capture()
});

export function restoreCosmicSave(simulation, input, now = Date.now()) {
    const save = validateCosmicSave(input);
    simulation.restore(save.state);
    const seconds = Math.min(RULES.offlineSeconds, Math.max(0, (now - save.savedAt) / 1e3));
    const before = simulation.money;
    simulation.advance(seconds);
    simulation.drainEvents();
    return {
        seconds: seconds,
        earned: simulation.money - before,
        capped: now - save.savedAt > RULES.offlineSeconds * 1e3
    };
}

export function createCosmicStore(storage = globalThis.localStorage) {
    return {
        load() {
            const text = storage.getItem(SAVE_KEY);
            return text ? validateCosmicSave(JSON.parse(text)) : null;
        },
        write(simulation) {
            storage.setItem(SAVE_KEY, JSON.stringify(captureCosmicSave(simulation)));
        },
        legacy() {
            const text = storage.getItem(LEGACY_KEY);
            return text ? JSON.parse(text) : null;
        }
    };
}

// Explicit opt-in import. Keep the old storage key and a downloadable original.
// Multiple old counters become throughput; the highest product level is retained.
export async function migrateLegacy(input) {
    const {validateSave: validateSave} = await import("../game/simulation/saveGame.js");
    const old = validateSave(input), s = new CosmicSimulation;
    s.money = old.money;
    for (const [index, entry] of old.stalls.entries()) {
        const config = planets.find((p => p.departments.includes(entry.type)));
        const p = s.planets[config.id];
        p.owned = true;
        const d = p.departments[entry.type], levels = old.ship?.shops[index]?.displayLevels;
        d.owned = true;
        d.value = Math.max(entry.levels.product, ...(levels ?? []).map((l => l.product)));
        d.speed = Math.min(RULES.maxSpeed, 1 + Math.max(entry.levels.servers, ...(levels ?? []).map((l => l.servers))) + (old.ship?.shops[index]?.displays ?? 1) - 1);
        const product = s.product(config.id, entry.type);
        if (entry.stock > 0) d.stock.push({
            productId: product.id,
            quantity: entry.stock,
            value: entry.stock * product.price
        });
        for (const product of departmentById[entry.type].catalog) if (product.unlockLevel <= d.value) s.remember(entry.type, product.id);
        s.stats.produced += entry.stock;
    }
    return s;
}
