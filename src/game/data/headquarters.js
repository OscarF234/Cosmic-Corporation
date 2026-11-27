import { shipDeck } from './spaceship.js';

// Keep the simulation's permanent addresses and save format. Only the view uses
// taller floors; the inverse transform is used for every world click.
export const BUILDINGS = [
    { name: 'Foundry House', subtitle: 'Food & provisions', short: 'HQ / 01' },
    { name: 'Atelier Works', subtitle: 'Fashion & footwear', short: 'HQ / 02' },
];
function viewY(y) {
    if (y <= 840) return y * 1.5;
    if (y <= 948) return 1260 + (y - 840) * 48 / 108;
    if (y <= 1010) return 1308 + (y - 948) * 1.5;
    if (y <= 1062) return 1401 + (y - 1010) * .75;
    return 1440 + (y - 1062) * 1.5;
}
function modelY(y) {
    if (y <= 1260) return y / 1.5;
    if (y <= 1308) return 840 + (y - 1260) * 108 / 48;
    if (y <= 1401) return 948 + (y - 1308) / 1.5;
    if (y <= 1440) return 1010 + (y - 1401) / .75;
    return 1062 + (y - 1440) / 1.5;
}
export const buildingPoint = ({ x, y }) => ({ x: x * 0.9, y: viewY(y) });
export const simulationPoint = ({ x, y }) => ({ x: x / 0.9, y: modelY(y) });
export const buildingRect = rect => ({ ...buildingPoint(rect), width: rect.width * 0.9, height: rect.height * 1.5 });
export const buildingView = simulation => ({ x: 0, y: simulation.selectedShip ? 940 : 340,
    width: 2160, height: simulation.selectedShip ? 770 : 1370 });
export const buildingFocus = index => {
    const deck = shipDeck(index);
    return buildingPoint({ x: deck.x + 390, y: deck.walkY - 20 });
};

export const departmentStyles = [
    { accent: 0x41976b, pale: 0xe5edda, dark: 0x2f6655, wall: 0xf0eee1, caption: 'PRODUCE & PANTRY', fixture: 'produce' },
    { accent: 0xc75c65, pale: 0xf3e1de, dark: 0x813e52, wall: 0xeeebe7, caption: 'BUTCHER & COLD STORE', fixture: 'meat' },
    { accent: 0xd6a14b, pale: 0xf4e8cd, dark: 0x996540, wall: 0xf4eddc, caption: 'BAKED HERE DAILY', fixture: 'bakery' },
    { accent: 0x379cb2, pale: 0xdceef0, dark: 0x30647a, wall: 0xe7efed, caption: 'DRINKS & REFRESHMENTS', fixture: 'beverage' },
    { accent: 0xd2844c, pale: 0xf4e7d8, dark: 0x986141, wall: 0xf4ecdf, caption: 'SMALL BITES / BIG IDEAS', fixture: 'snack' },
    { accent: 0x8c7cb8, pale: 0xeae5f1, dark: 0x655780, wall: 0xefedf2, caption: 'FOOTWEAR STUDIO', fixture: 'footwear' },
    { accent: 0xb86e91, pale: 0xf2e2e9, dark: 0x805472, wall: 0xf2edef, caption: 'CLOTHING & TAILORING', fixture: 'clothing' },
];
