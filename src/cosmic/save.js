import { CosmicSimulation } from "./simulation.js";

import { planets, legacyPlanets, planetById, departmentById, previousDepartmentById, legacyDepartmentById, researchById, RULES } from "./data.js";
import { validateIndustrySave, migrateIndustrySave } from "./industrySave.js";
import {prepareBuild5Save} from "./build5Compatibility.js";
import { migrateProductLevel } from "./progression.js";
import { breakthroughIndex, maxBreakthroughs } from "./campaign.js";
import { previousWorldDepartments, migrateHomeWorlds } from "./worldMigration.js";
import {ECONOMY} from './economyConfig.js';
import {readSaveEnvelope, sealCosmicSave, sameSaveData} from './saveFormat.js';
import {withSaveHeader, migrateSaveCompatibility, finishSaveMigration} from './saveCompatibility.js';
export {sealCosmicSave} from './saveFormat.js';

export const SAVE_KEY = "cosmic-corporation-save-v1";

export const BACKUP_KEY = `${SAVE_KEY}-backup`;
export const RECOVERY_KEY = `${SAVE_KEY}-before-update`;

export const LEGACY_KEY = "idle-empire-save";

const finite = (n, max = 1e90) => Number.isFinite(n) && n >= 0 && n <= max;

const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

// Totals accumulate in different batch sizes (manufacturing, dispatch, arrival).
// Allow rounding error at their scale while still rejecting missing goods/cash.
const atMost = (total, limit) => total <= limit + Math.max(1e-5, Math.abs(limit) * 1e-10);

const check = ok => {
    if (!ok) throw new Error("This save contains invalid corporation data.");
};

export function validateCosmicSave(input) {
    readSaveEnvelope(input);
    const migrated = migrateSaveCompatibility(prepareBuild5Save(input));
    return finishSaveMigration(validateCosmicState(migrated), input);
}

function validateCosmicState(input) {
    input=prepareBuild5Save(input);
    if (input?.state?.worldLayoutVersion === 3) return validateIndustrySave(input);
    check(input?.version === 1 && input?.game === "cosmic-corporation" && finite(input.savedAt, 1e13));
    const d = input.state;
    check(d?.version === 1 && finite(d.money) && integer(d.elapsed, 0, 1e12) && finite(d.fraction, 1) && d.fraction < 1);
    const curveVersion = d.progressionVersion ?? 1;
    check([1, 2, 3].includes(curveVersion));
    const oldProgression = curveVersion === 1, retune = curveVersion < 3;
    const oldLayout = d.worldLayoutVersion === undefined || d.worldLayoutVersion === 1;
    check((oldLayout || d.worldLayoutVersion === 2) && (!oldProgression || oldLayout));
    const curveCatalogs = oldProgression ? legacyDepartmentById : retune ? previousDepartmentById : departmentById;
    const catalogs = oldLayout ? Object.fromEntries(Object.entries(curveCatalogs).filter(([id]) => id !== "toy")) : curveCatalogs;
    const worldConfigs = oldLayout ? Object.entries(previousWorldDepartments).map(([id, departments]) => ({
        id, system: legacyPlanets.find(planet => planet.id === id)?.system ?? "sol",
        departments: oldProgression ? departments.filter(type => type !== "frost") : departments
    })) : legacyPlanets;
    const worldsById = Object.fromEntries(worldConfigs.map(config => [config.id, config]));
    check(integer(d.galaxy, 0, 1e5) && integer(d.charters, 0, 1e9) && integer(d.nextCargoId, 1, 1e12));
    check(Array.isArray(d.researched) && new Set(d.researched).size === d.researched.length && d.researched.every((id => researchById[id])));
    check(d.researched.every((id => researchById[id].requires.every((parent => d.researched.includes(parent))) && d.galaxy >= (researchById[id].galaxy ?? 0))));
    check(Array.isArray(d.discoveries) && d.discoveries.length <= 2e3 && d.discoveries.every((key => {
        if (typeof key !== "string") return false;
        const [department, id] = key.split(":");
        return catalogs[department]?.catalog.some((p => p.id === id));
    })));
    check(d.planets && Object.keys(d.planets).length === worldConfigs.length && d.planets.venus?.owned);
    const validateItem = (item, department) => item && catalogs[department]?.catalog.some((p => p.id === item.productId)) && finite(item.quantity, oldLayout ? 1e18 : 1e20) && finite(item.value);
    for (const config of worldConfigs) {
        const p = d.planets[config.id];
        check(p && typeof p.owned === "boolean" && integer(p.transport, 1, retune ? 50 : 100) && finite(p.nextDispatch, 1e12));
        if (!retune) check(integer(p.engine, 1, RULES.maxEngine));
        const expected = config.departments;
        check(p.departments && Object.keys(p.departments).length === expected.length);
        for (const id of expected) {
            const entry = p.departments[id];
            check(entry && typeof entry.owned === "boolean" && (!entry.owned || p.owned));
            check(integer(entry.value, 1, catalogs[id].catalog.at(-1).unlockLevel) && integer(entry.speed, 1, retune ? 50 : 100));
            if (!retune) {
                check(integer(entry.mastery, 0, maxBreakthroughs(id)));
                check(entry.mastery === 0 || entry.value >= catalogs[id].catalog[breakthroughIndex(id, entry.mastery - 1)].unlockLevel);
            }
            check(Array.isArray(entry.stock) && entry.stock.length <= 50 && new Set(entry.stock.map((s => s.productId))).size === entry.stock.length && entry.stock.every((s => validateItem(s, id))));
            check(p.owned || entry.stock.length === 0);
        }
        // Expansion now uses normal planet prerequisites; old research is retained only as save data.
    }
    check(Array.isArray(d.cargo) && d.cargo.length <= (oldLayout ? 1e3 : 3e3) && new Set(d.cargo.map((c => c.id))).size === d.cargo.length);
    for (const c of d.cargo) {
        check(integer(c.id, 1, d.nextCargoId - 1) && worldsById[c.planetId] && d.planets[c.planetId].owned && finite(c.departedAt, d.elapsed) && finite(c.arrivesAt, 1e12) && c.arrivesAt >= c.departedAt);
        check(finite(c.quantity, oldLayout ? 1e18 : 1e20) && finite(c.value) && Array.isArray(c.items) && c.items.length <= 300 && c.items.every((s => worldsById[c.planetId].departments.includes(s.department) && validateItem(s, s.department))));
        const sum = field => c.items.reduce(((n, s) => n + s[field]), 0);
        check(Math.abs(sum("value") - c.value) <= Math.max(1e-7, c.value * 1e-10) && Math.abs(sum("quantity") - c.quantity) <= Math.max(1e-7, c.quantity * 1e-10));
    }
    check(Array.isArray(d.recent) && d.recent.length <= 60 && d.recent.every((r => finite(r.earned) && r.planets && Object.entries(r.planets).every((([id, n]) => worldsById[id] && finite(n))))));
    check(d.stats && [ "produced", "shipped", "delivered", "earned", "runEarned" ].every((key => finite(d.stats[key]))));
    check(atMost(d.stats.shipped, d.stats.produced) && atMost(d.stats.delivered, d.stats.shipped) && atMost(d.stats.runEarned, d.stats.earned));
    // Validate against the original schema before migrating. Missing departments
    // in a current save are corruption, not an excuse to silently recreate them.
    const save = JSON.parse(JSON.stringify(input));
    if (retune) {
        for (const planet of Object.values(save.state.planets)) {
            planet.engine = 1;
            for (const [id, entry] of Object.entries(planet.departments)) {
                entry.value = migrateProductLevel(entry.value, catalogs[id].catalog, departmentById[id].catalog);
                entry.mastery = 0;
            }
        }
        if (oldProgression) save.state.planets.europa.departments.frost = { owned: false, value: 1, speed: 1, mastery: 0, stock: [] };
        save.state.progressionVersion = 3;
    }
    if (oldLayout) {
        migrateHomeWorlds(save.state);
        return validateCosmicState(save);
    }
    if (retune) return validateCosmicState(save);
    return validateIndustrySave(migrateIndustrySave(save));
}

// Mutable snapshots are sealed at the storage/export boundary, after validation.
export const captureCosmicSave = (simulation, now = Date.now()) => withSaveHeader({
    game: "cosmic-corporation",
    version: 1,
    savedAt: checkedTimestamp(Math.max(checkedTimestamp(now),simulation.clockAnchor??0)),
    state: simulation.capture()
});

function checkedTimestamp(now) {
    if(!Number.isFinite(now)||now<0||now>ECONOMY.offline.maximumTimestamp)throw new Error('Invalid save clock.');
    return now;
}

export function restoreCosmicSave(simulation, input, now = Date.now()) {
    checkedTimestamp(now);
    const save = validateCosmicSave(input);
    simulation.restore(save.state);
    simulation.clockAnchor=Math.max(now,save.savedAt);
    const awaySeconds = Math.max(0, (now - save.savedAt) / 1e3);
    const seconds = Math.min(RULES.offlineSeconds, awaySeconds);
    const retailBefore=Object.values(simulation.retail.businesses).reduce((n,b)=>n+b.stats.revenue,0),premiumBefore=Object.values(simulation.retail.businesses).reduce((n,b)=>n+b.stats.premium,0);
    const craftedBefore=simulation.crafting.crafted,inventoryBefore=Object.values(simulation.crafting.inventory).reduce((n,i)=>n+i.quantity,0);
    const before = simulation.money,stats={...simulation.stats},active=simulation.boosts.active.map(b=>b.type);
    simulation.advance(seconds,{emitEvents:false});
    simulation.expireBoosts(Math.max(0,awaySeconds-seconds));
    simulation.network?.skipTime(Math.max(0,awaySeconds-seconds));
    simulation.drainEvents();
    return {
        seconds: seconds,
        awaySeconds: awaySeconds,
        earned: simulation.money - before,
        retailEarned:Object.values(simulation.retail.businesses).reduce((n,b)=>n+b.stats.revenue,0)-retailBefore,
        retailPremium:Object.values(simulation.retail.businesses).reduce((n,b)=>n+b.stats.premium,0)-premiumBefore,
        crafted:simulation.crafting.crafted-craftedBefore,inventoryChange:Object.values(simulation.crafting.inventory).reduce((n,i)=>n+i.quantity,0)-inventoryBefore,
        produced:simulation.stats.produced-stats.produced,delivered:simulation.stats.delivered-stats.delivered,
        expiredBoosts:active.filter(type=>!simulation.boosts.active.some(b=>b.type===type)),
        clockAdjusted:save.savedAt-now>ECONOMY.offline.futureToleranceSeconds*1000,
        capped: now - save.savedAt > RULES.offlineSeconds * 1e3
    };
}

export function createCosmicStore(storage) {
    // Access can throw when browser storage is blocked. Resolve it inside the
    // caller's load/write error handling, rather than during game startup.
    const access = () => storage ?? globalThis.localStorage;
    const parse = text => text ? validateCosmicSave(JSON.parse(text)) : null;
    let recovered = false, migrated = false, pendingOriginal = null, blocked = false;
    return {
        get recovered() { return recovered; },
        get migrated() { return migrated; },
        recoveryText() { return pendingOriginal ?? access().getItem(RECOVERY_KEY); },
        load() {
            recovered = false;
            migrated = false;
            pendingOriginal = null;
            blocked = false;
            const target = access();
            let originalError, original, backup;
            try {
                original = target.getItem(SAVE_KEY);
                const saved = parse(original);
                if (saved) {
                    migrated = !sameSaveData(JSON.parse(original), saved);
                    if (migrated) pendingOriginal = original;
                    return saved;
                }
            } catch (error) { originalError = error; }
            // Never silently roll a newer game's progress back to an older copy.
            if (originalError?.code === 'SAVE_NEWER_VERSION') {
                pendingOriginal = original; blocked = true; throw originalError;
            }
            try {
                backup = target.getItem(BACKUP_KEY);
                const saved = parse(backup);
                if (saved) {
                    recovered = true;
                    migrated = !sameSaveData(JSON.parse(backup), saved);
                    pendingOriginal = original || (migrated ? backup : null);
                    return saved;
                }
            } catch (error) { originalError ??= error; }
            if (originalError) { pendingOriginal = original || backup; blocked = !!pendingOriginal; throw originalError; }
            return null;
        },
        write(simulation, { resetBackup = false, replaceUnreadable = false } = {}) {
            if (blocked && !resetBackup && !replaceUnreadable)
                throw new Error('Saving is paused to preserve the unreadable save. Import a save or explicitly reset progress first.');
            // Never replace a reloadable save with data the loader would reject.
            const saved = sealCosmicSave(validateCosmicSave(captureCosmicSave(simulation)));
            const text = JSON.stringify(saved);
            const target = access();
            let previous;
            if (!resetBackup) {
                const old = target.getItem(SAVE_KEY);
                try {
                    const valid = parse(old);
                    if (valid) {
                        previous = old;
                        if (!sameSaveData(JSON.parse(old),valid)) pendingOriginal ??= old;
                    }
                } catch (error) {
                    pendingOriginal ??= old;
                    if (!recovered && !replaceUnreadable) throw error;
                }
            }
            // Keep the byte-for-byte original before the first migrated/recovered
            // write. If this fails, do not overwrite the only recoverable file.
            if (pendingOriginal && !resetBackup) target.setItem(RECOVERY_KEY,pendingOriginal);
            // A backup/quota failure must not prevent the primary save attempt.
            if (previous) try { target.setItem(BACKUP_KEY, previous); } catch {}
            target.setItem(SAVE_KEY, text);
            pendingOriginal = null;
            blocked = false;
            simulation.clockAnchor=Math.max(simulation.clockAnchor??0,saved.savedAt);
            if (!previous) try { target.setItem(BACKUP_KEY, text); } catch {}
            return true;
        },
        legacy() {
            const text = access().getItem(LEGACY_KEY);
            return text ? JSON.parse(text) : null;
        }
    };
}

export function resetCosmicProgress(simulation, store) {
    const fresh = new CosmicSimulation();
    // Persist first so a storage failure leaves the current run intact.
    store.write(fresh, { resetBackup: true });
    simulation.restore(fresh.capture());
    simulation.clockAnchor=fresh.clockAnchor;
}

// Explicit opt-in import. Keep the old storage key and a downloadable original.
// Multiple old counters become throughput; retain the highest discovered product.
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
        const oldLevel = Math.max(entry.levels.product, ...(levels ?? []).map((l => l.product)));
        d.value = migrateProductLevel(oldLevel, legacyDepartmentById[entry.type].catalog, departmentById[entry.type].catalog);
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
    for (const world of planets) if (s.planets[world.id].owned) s.ensureShips(world.id);
    return s;
}
