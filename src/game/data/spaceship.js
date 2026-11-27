// Stable room addresses. Only the selected vessel is rendered; progress is fleet-wide.
export const BASE_LIFT_WIDTH = 42;
export const MAX_LIFT_WIDTH = 102;
export const MAX_SHOP_EXPANSIONS = 4;
export const MAX_SHOP_STALLS = 5;
export const DISPLAY_SPACING = 136;
export const WING_LIFT_X = 1260;
export const TRANSFER_FLOOR = 7;
export const CLOTHING_CARGO_FLOOR = 8;
export const SECOND_CARGO_FLOOR = 9;
export const FLEET = [
    { id: 0, name: 'Starling', subtitle: 'Provisioning cruiser', shops: [0, 1, 2, 3, 4], accent: 0x73cbd5 },
    { id: 1, name: 'Aurora', subtitle: 'Fashion transport', shops: [5, 6], accent: 0xc5a2e8 },
];
export const departmentShip = index => index >= 5 ? 1 : 0;
const room = (id, shopIndex, name, number, side, y) => {
    const x = side === 'left' ? 250 : 1352;
    return { id, shopIndex, shipId: departmentShip(shopIndex), name, number, side, x, y,
        width: 928, height: 136, walkY: y + 128,
        display: { x: x + 188, y: y + 80, width: 120, height: 48 } };
};
export const spaceship = {
    liftX: 1260, airlockX: 182, dockX: 94,
    decks: [
        room('fruit', 0, 'Fresh Picks', '01L', 'left', 702),
        room('meat', 1, 'Primal Cuts', '01R', 'right', 702),
        room('bakery', 2, 'Golden Crust', '02L', 'left', 522),
        room('beverage', 3, 'Cosmic Sips', '02R', 'right', 522),
        room('snack', 4, 'Crunch Central', '03L', 'left', 342),
        room('footwear', 5, 'Sole Society', '01L', 'left', 702),
        room('clothing', 6, 'Aesthetic Attires', '01R', 'right', 702),
    ],
};
export const EXTRA_DOCKS = [
    { floor: 11, cost: 5000, perMinute: 6 },
    { floor: 12, cost: 15000, perMinute: 6 },
    { floor: 13, cost: 45000, perMinute: 6 },
    { floor: 7, cost: 90000, perMinute: 6 },
    { floor: 'cargo', cost: 180000, perMinute: 6 },
];
export const shipWingOffset = () => 0;
export const shipWingRoomOffset = () => 0;
export const shipWingLiftX = () => WING_LIFT_X;
export const shipTowerHeight = () => 0;
export const shipAddedHeight = () => 0;
export const shipDeck = index => ({ ...spaceship.decks[index] });
export const shipStockroom = (simulation, shipId = simulation?.selectedShip ?? 0) => ({
    id: 'stockroom', shipId, name: 'Cargo & Supply', number: 'C1', side: 'left',
    x: 250, y: 1062, width: 928, height: 136, walkY: 1190,
});
export const shipCockpit = () => ({ id: 'cockpit', name: 'Flight Deck', number: 'C',
    x: 1352, y: 1062, width: 928, height: 136, walkY: 1190, access: 'corridor' });
export const shipWalkway = () => ({ id: 'walkway', x: 188, y: 948, width: 2092, walkY: 1010, side: 'left' });
export const shipBoosters = simulation => [simulation?.selectedShip === 1 ? 602 : 110, 1252];
export function shipHullSections(simulation) {
    return [{ x: 174, y: simulation?.selectedShip === 1 ? 646 : 224, right: 2304, bottom: 1226, prow: true }];
}
export const shipFloors = simulation => [
    ...spaceship.decks.filter(deck => deck.shipId === (simulation?.selectedShip ?? 0)), shipStockroom(simulation),
].sort((a, b) => a.y - b.y);
export function shipDisplay(shopIndex, index = 0) {
    const display = spaceship.decks[shopIndex].display;
    return { ...display, x: display.x + index * DISPLAY_SPACING };
}
export function shipCheckout(stallIndex, index = 0) {
    const deck = spaceship.decks[stallIndex];
    return { x: deck.x + 18 + index * 46, y: deck.walkY - 28, width: 26, height: 28, stallIndex, index };
}
export const shipView = simulation => ({ x: -20, y: simulation?.selectedShip === 1 ? 454 : 36,
    width: 2550, height: simulation?.selectedShip === 1 ? 972 : 1390 });
export const shipStartingView = () => ({ x: 156, y: 626, width: 1260, height: 660 });
