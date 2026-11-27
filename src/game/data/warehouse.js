// Simulation coordinates stay top-down. Only the renderer applies the angled view.
// Keep this public name so all existing systems share the same live mall layout.
export function createWarehouseLayout(width = 820, height = 460) {
    const floor = { x: 12, y: 16, width: width - 24, height: height - 32 };
    const center = width / 2;
    const corridor = { x: center - 60, y: 16, width: 120, height: height - 32 };
    const stores = [
        { id: 'fruit', name: 'Fresh Picks', x: 12, y: 16, width: corridor.x - 20, height: floor.height,
            entrance: { x: corridor.x - 18, y: 266 } },
        { id: 'meat', name: 'Primal Cuts', x: corridor.x + corridor.width + 8, y: 16,
            width: width - 12 - corridor.x - corridor.width - 8, height: floor.height,
            entrance: { x: corridor.x + corridor.width + 24, y: 266 } },
    ];
    const storageRooms = stores.map(store => ({ x: store.x, y: 16, width: store.width, height: 88 }));
    const shelf = { x: 36, y: 156, width: 156, height: 42, horizontal: true, type: 'fruit' };
    const meatShelf = { x: stores[1].x + 32, y: 144, width: 172, height: 42, horizontal: true, type: 'meat' };
    const stallShelves = [shelf, meatShelf];
    // Each line owns a separate bay, even after the second server is hired.
    // Do not derive the gap from display width: folded lines must never overlap.
    const lanesFor = stand => [22, 110].map(offset => {
        const lane = { x: stand.x + offset, y: stand.y + stand.height + 16 };
        return { ...lane, slots: Array.from({ length: 24 }, (_, index) => {
            const turn = Math.floor(index / 6);
            const step = turn % 2 ? 5 - index % 6 : index % 6;
            return { x: lane.x + turn * 22, y: lane.y + step * 22 };
        }) };
    });
    const stationFor = (counter, stallIndex = 0, included = false) => {
        const payment = { x: counter.x + counter.width + 12, y: counter.y + 12 };
        const queue = { x: payment.x, y: payment.y + 22 };
        return { stallIndex, included, queue,
            queueSlots: Array.from({ length: 4 }, (_, slot) => ({ x: queue.x, y: queue.y + slot * 22 })),
            payment, approach: [payment], cashier: { x: counter.x - 9, y: payment.y },
            exit: [{ x: payment.x, y: counter.y - 10 }, { x: counter.x - 10, y: counter.y - 10 }] };
    };
    const cashierCounters = Array.from({ length: 4 }, (_, index) => ({
        x: 36 + index * 72, y: 334, width: 18, height: 46, stallIndex: 0,
    }));
    const plannedCheckoutStations = cashierCounters.map(counter => stationFor(counter));
    const meatCounter = { x: stores[1].x + 42, y: 334, width: 18, height: 46, stallIndex: 1 };
    const meatCheckoutStation = stationFor(meatCounter, 1, true);
    const storageCrates = stores.flatMap(store => [92, 132, 172].map(offset => ({
        x: store.x + offset, y: 32, width: 20, height: 17,
    })));
    const walls = [
        { x: 4, y: 8, width: width - 8, height: 8, elevation: 52, back: true },
        { x: 4, y: 16, width: 8, height: height - 16, elevation: 22 },
        { x: width - 12, y: 16, width: 8, height: height - 16, elevation: 22 },
        { x: 4, y: height - 16, width: center - 28, height: 8, elevation: 16 },
        { x: center + 24, y: height - 16, width: center - 28, height: 8, elevation: 16 },
    ];
    // Storefronts face the central corridor; their only openings are these doors.
    for (const x of [corridor.x - 8, corridor.x + corridor.width]) {
        walls.push({ x, y: 16, width: 8, height: 214, elevation: 26, storefront: true });
        walls.push({ x, y: 302, width: 8, height: height - 318, elevation: 16, storefront: true });
    }
    for (const store of stores) {
        walls.push({ x: store.x, y: 108, width: 218, height: 7, elevation: 26, storage: true });
        walls.push({ x: store.x + 264, y: 108, width: store.width - 264, height: 7, elevation: 26, storage: true });
    }
    const decorations = [
        { kind: 'planter', x: center - 43, y: 37, width: 22, height: 22 },
        { kind: 'planter', x: center + 24, y: 37, width: 22, height: 22 },
        { kind: 'bench', x: center - 49, y: 105, width: 15, height: 50 },
        { kind: 'bench', x: center + 35, y: 105, width: 15, height: 50 },
        { kind: 'planter', x: center - 43, y: 375, width: 22, height: 22 },
        { kind: 'planter', x: center + 24, y: 375, width: 22, height: 22 },
    ];
    return {
        floor, stores, corridor, storageRooms, decorations, entranceX: center,
        mallEntry: { x: center, y: height - 32 },
        dividerY: 342, doorWidth: 72, doorCenters: [center], walls,
        rooms: { store: { x: 12, y: 116, width: stores[0].width, height: height - 132 },
            storage: storageRooms[0], checkout: { x: 12, y: 342, width: stores[0].width, height: 102 } },
        departments: stores, shelf, meatShelf, stallShelves, shelves: [shelf],
        stallLanes: stallShelves.map(lanesFor), appleLanes: lanesFor(shelf),
        cashiers: [cashierCounters[0]], cashierCounters, plannedCheckoutStations,
        checkoutStations: [plannedCheckoutStations[0]], meatCounter, meatCheckoutStation,
        secondCounter: cashierCounters[1], secondCheckoutStation: plannedCheckoutStations[1],
        storageCrates, departmentSigns: stores.map(store => ({ x: store.x + store.width / 2, y: 18 })),
        lockedDoor: { x: corridor.x + corridor.width, y: 230, width: 8, height: 72 },
        // Future stores extend the corridor without changing product or save data.
        expansionAnchor: { x: center, y: 16, direction: 'north' },
    };
}
