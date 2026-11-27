import { departments } from '../data/departments.js';
import { upgrades } from '../data/upgrades.js';
import { cashierBuilds } from '../data/builds.js';
import { customerFlow } from '../data/customerFlow.js';
import { SHELF_CAPACITY } from './StoreOperations.js';
import { EXTRA_DOCKS } from '../data/spaceship.js';
import { validateNetworkSave } from './networkSave.js';

export const SAVE_KEY = 'idle-empire-save';
const VERSION = 1;
const integer = (value, min, max, fallback = min) => Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.floor(value))) : fallback;

// Only lasting progress is saved. Customers and driving routes restart on load.
export function captureSave(simulation) {
    return {
        version: VERSION,
        money: simulation.money,
        sales: simulation.sales,
        advertisingLevel: simulation.advertisingLevel,
        cashiers: simulation.cashiersBuilt,
        checkoutLevel: simulation.upgradeLevels.cashiers,
        ...(simulation.isSpaceship ? { ship: simulation.captureShipProgress() } : {}),
        ...(simulation.isEmpire ? { network: simulation.network.capture() } : {}),
        stalls: simulation.stalls.map(stall => ({
            type: stall.type,
            levels: { ...stall.upgradeLevels },
            stock: stall.operations.inventory.apples
        }))
    };
}

export function validateSave(data) {
    if (!data || data.version !== VERSION) throw new Error('Unsupported save file.');
    if (!Number.isFinite(data.money) || data.money < 0) throw new Error('Invalid saved balance.');
    if (!Array.isArray(data.stalls) || data.stalls.length < 1 || data.stalls.length > departments.length
        || data.stalls.some((stall, index) => stall?.type !== departments[index].type)) {
        throw new Error('Invalid saved shop.');
    }
    const ship = data.ship ? {
        ...((data.ship.secondShip === true && data.stalls.length >= 5) || data.stalls.length >= 6 ? { secondShip: true } : {}),
        ...(data.ship.selectedShip === 1 && ((data.ship.secondShip === true && data.stalls.length >= 5) || data.stalls.length >= 6) ? { selectedShip: 1 } : {}),
        ...(data.ship.docks ? { docks: integer(data.ship.docks, 0, data.stalls.length >= 5 ? EXTRA_DOCKS.length : 0) } : {}),
        ...(data.ship.wingLift ? { wingLift: { speed: integer(data.ship.wingLift.speed, 0, 3), capacity: integer(data.ship.wingLift.capacity, 0, 3) } } : {}),
        lift: { speed: integer(data.ship.lift?.speed, 0, 3), capacity: integer(data.ship.lift?.capacity, 0, 3) },
        shops: data.stalls.map((_, index) => {
            const shop = data.ship.shops?.[index];
            const expansion = integer(shop?.expansion, 0, 4);
            const displays = integer(shop?.displays, 1, expansion + 1, 1);
            return { expansion, displays,
                ...(Array.isArray(shop?.displayLevels) ? { displayLevels: Array.from({ length: displays }, (_, i) => ({
                    product: integer(shop.displayLevels[i]?.product, 1, upgrades[0].maxLevel, 1),
                    servers: integer(shop.displayLevels[i]?.servers, 0, 3)
                })) } : {}),
                cashiers: integer(shop?.cashiers, 1, 4, index ? 1 : integer(data.cashiers, 1, 4)),
                stocker: { speed: integer(shop?.stocker?.speed, 0, 4), capacity: integer(shop?.stocker?.capacity, 0, 4) } };
        })
    } : null;
    return {
        version: VERSION,
        money: data.money,
        sales: data.network && Number.isFinite(data.sales) && data.sales >= 0 ? data.sales : integer(data.sales, 0, Number.MAX_SAFE_INTEGER),
        advertisingLevel: integer(data.advertisingLevel, 0, customerFlow.maxAdvertisingLevel),
        cashiers: integer(data.cashiers, 1, cashierBuilds.length + 1),
        checkoutLevel: integer(data.checkoutLevel, 0, upgrades.find(item => item.id === 'cashiers').maxLevel),
        ...(ship ? { ship } : {}),
        ...(data.network ? { network: validateNetworkSave(data.network) } : {}),
        stalls: data.stalls.map((stall, index) => ({
            type: stall.type,
            levels: Object.fromEntries(upgrades.map(upgrade => [upgrade.id,
                integer(stall.levels?.[upgrade.id], upgrade.startLevel ?? 0, upgrade.maxLevel)])),
            stock: integer(stall.stock, 0, SHELF_CAPACITY * (ship?.shops[index].displays ?? 1), SHELF_CAPACITY)
        }))
    };
}

// Restore into a fresh simulation, rebuilding real fixtures, queues, and workers.
export function restoreSave(simulation, data) {
    const save = validateSave(data);
    if (simulation.isSpaceship) {
        simulation.restoreShipProgress(save);
        simulation.money = save.money;
        simulation.sales = save.sales;
        simulation.advertisingLevel = save.advertisingLevel;
        if (simulation.isEmpire) simulation.restoreNetworkProgress(save.network);
        return save;
    }
    simulation.money = Number.MAX_VALUE;
    if (save.stalls.length === 2) simulation.buildStall();
    while (simulation.cashiersBuilt < save.cashiers) simulation.buildCashier();
    save.stalls.forEach((saved, index) => {
        const stall = simulation.stalls[index];
        Object.assign(stall.upgradeLevels, saved.levels);
        while (stall.operations.servers.length < saved.levels.workers + 1) simulation.hireStandWorker(index);
        Object.assign(stall.operations.inventory, {
            apples: saved.stock, taken: SHELF_CAPACITY - saved.stock, delivered: 0
        });
    });
    simulation.upgradeLevels.cashiers = save.checkoutLevel;
    simulation.advertisingLevel = save.advertisingLevel;
    simulation.sales = save.sales;
    simulation.money = save.money;
    return save;
}

// Use only our own storage key. Storage can be unavailable in restricted browsers.
export function createSaveStore(getStorage = () => window.localStorage) {
    return {
        load() {
            try {
                const text = getStorage().getItem(SAVE_KEY);
                return { data: text === null ? null : validateSave(JSON.parse(text)), error: null };
            } catch {
                return { data: null, error: 'Save could not be loaded. Import a backup or reset the save.' };
            }
        },
        write(data) {
            try {
                getStorage().setItem(SAVE_KEY, JSON.stringify(validateSave(data)));
                return true;
            } catch { return false; }
        },
        reset() {
            try {
                getStorage().removeItem(SAVE_KEY);
                return true;
            } catch { return false; }
        }
    };
}
