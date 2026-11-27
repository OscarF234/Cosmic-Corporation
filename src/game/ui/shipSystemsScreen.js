import { departmentShip } from '../data/spaceship.js';
import { formatMoney } from './formatNumber.js';
import { holdToRepeat } from './holdToRepeat.js';

const make = (tag, className, text = '') => {
    const node = document.createElement(tag); node.className = className; node.textContent = text; return node;
};

// A small reusable console for the lift, cargo crew and ship deck extensions.
// All prices, limits and effects are owned by ShipSimulation.
export function createShipSystemsScreen(simulation, { beforeOpen = () => {}, onChanged = () => {} } = {}) {
    const game = document.getElementById('game-container');
    const panel = make('section', 'upgrade-screen ship-systems-screen'); panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'ship-system-title');
    const content = make('div', 'upgrade-content');
    const header = make('div', 'upgrade-header');
    const title = make('h1', ''); title.id = 'ship-system-title';
    const close = make('button', '', '\u2190'); close.type = 'button'; close.setAttribute('aria-label', 'Back to building');
    const intro = make('p', 'system-intro');
    const list = make('div', 'system-list');
    const feedback = make('p', 'sr-only'); feedback.setAttribute('role', 'status');
    header.append(title, close); content.append(header, intro, list, feedback); panel.append(content); document.getElementById('app').append(panel);
    let selected = null, cards = [], lastState = '';

    function addCard(label, image, getOffer, purchase, describe, suffix = '') {
        const card = make('article', 'system-card');
        const heading = make('div', 'system-card-heading');
        const icon = make('img', 'upgrade-icon'); icon.src = `./icons/industrial/${image}.svg`; icon.alt = '';
        const name = make('h2', '', label), level = make('span', 'upgrade-level');
        heading.append(icon, name, level);
        const effect = make('div', 'system-effect');
        const note = make('p', 'system-note');
        const buy = make('button', 'upgrade-buy'); buy.type = 'button';
        const hold = holdToRepeat(buy, () => selected !== null && purchase(), { onPurchased: () => {
            onChanged(); lastState = ''; update(); feedback.textContent = `${label} upgraded.`;
        } });
        card.append(heading, effect, note, buy); list.append(card);
        cards.push({ card, level, effect, note, buy, hold, getOffer, describe, suffix, label });
    }
    function update() {
        if (!selected) return;
        const state = `${simulation.money}:${JSON.stringify(simulation.captureShipProgress())}`;
        if (state === lastState) return; lastState = state;
        for (const view of cards) {
            const offer = view.getOffer(), maxed = offer.level >= offer.maxLevel;
            view.level.textContent = `${offer.level}/${offer.maxLevel}`;
            view.effect.textContent = offer.current !== undefined ? `${offer.current}${view.suffix}${maxed ? '' : ` \u2192 ${offer.next}${view.suffix}`}` : `Stall slots ${offer.level + 1}${maxed ? '' : ` \u2192 ${offer.level + 2}`}`;
            view.note.textContent = view.describe(offer);
            view.buy.textContent = offer.locked ? 'Locked' : maxed ? '\u2713 Max' : `\u2191 ${formatMoney(offer.cost)}`;
            view.buy.disabled = !offer.canBuy;
            view.buy.className = `upgrade-buy${maxed ? ' is-maxed' : ''}`;
            view.buy.setAttribute('aria-label', maxed ? `${view.label}: maximum reached` : `${view.label}: ${formatMoney(offer.cost)}`);
        }
    }
    function open(kind) {
        if (!['lift', 'wingLift', 'stockroom', 'ship', 'docks'].includes(kind)) return;
        beforeOpen(); cards.forEach(card => card.hold.destroy()); cards = []; list.replaceChildren();
        selected = kind; lastState = ''; feedback.textContent = ''; panel.dataset.department = kind;
        if (kind === 'lift' || kind === 'wingLift') {
            const liftId = kind === 'wingLift' || simulation.selectedShip === 1 ? 'wing' : 'main';
            title.textContent = liftId === 'wing' ? 'Atelier Works elevator' : 'Headquarters elevator';
            intro.textContent = simulation.isEmpire ? 'A cargo lift serves every floor. Speed improves production throughput; capacity increases warehouse space.' : 'Customers and logistics workers share the lift. Capacity widens the cabin inside its fixed shaft.';
            addCard('Travel speed', 'clock', () => simulation.getLiftOffer('speed', liftId), () => simulation.buyLiftUpgrade('speed', liftId), () => 'Faster travel between every level.', ' px/s');
            addCard(simulation.isEmpire ? 'Cargo capacity' : 'Passenger capacity', 'customers', () => simulation.getLiftOffer('capacity', liftId), () => simulation.buyLiftUpgrade('capacity', liftId), () => simulation.isEmpire ? 'Adds five warehouse units per production line and widens the cargo cabin.' : 'Carry several people travelling to the same floor.');
        } else if (kind === 'docks') {
            title.textContent = simulation.isEmpire ? 'Distribution access' : 'Visitor access';
            intro.textContent = simulation.isEmpire ? 'Expand market coverage. Demand increases across connected markets.' : 'Improve reception access to increase visitor flow. Each stage adds room for six more shoppers.';
            addCard(simulation.isEmpire ? 'Market coverage' : 'Public access', 'customers', () => simulation.getDockOffer(), () => simulation.buyDock(),
                offer => offer.locked ? 'Open the first five departments to unlock reception expansion.' : `Each access stage brings +${offer.perMinute} ${simulation.isEmpire ? 'demand/min' : 'customers/min'}.`, ' stages');
        } else if (kind === 'stockroom') {
            title.textContent = 'Logistics & Supply';
            intro.textContent = simulation.isEmpire ? 'Automated cargo equipment supports each department. Upgrades improve throughput and warehouse capacity.' : 'Each shop has its own stocker. They load here, ride the shared elevator and restock missing products.';
            simulation.stalls.forEach((shop, i) => {
                if (departmentShip(i) !== simulation.selectedShip) return;
                const heading = make('h2', 'system-section-title', `${shop.name} ${simulation.isEmpire ? 'cargo robot' : 'stocker'}`); list.append(heading);
                addCard(simulation.isEmpire ? 'Handling speed' : 'Walking speed', 'clock', () => simulation.getStockerOffer(i, 'speed'), () => simulation.buyStockerUpgrade(i, 'speed'), () => simulation.isEmpire ? '+4% base production throughput per level.' : 'Faster cargo collection and delivery.', ' px/s');
                addCard('Carry capacity', 'stock', () => simulation.getStockerOffer(i, 'capacity'), () => simulation.buyStockerUpgrade(i, 'capacity'), () => simulation.isEmpire ? 'Adds ten warehouse units per production line per level.' : 'Products carried in each restocking trip.');
            });
        } else {
            title.textContent = 'Room fit-out permits';
            intro.textContent = 'Open a sealed bay inside an existing room, then buy its stall in the shop menu. Each shop supports five stalls.';
            simulation.stalls.forEach((shop, i) => { if (departmentShip(i) !== simulation.selectedShip) return; addCard(`${shop.name} bays`, shop.icon,
                () => simulation.getExpansionOffer(i), () => simulation.expandShop(i), () => 'Opens one reserved bay. New stalls begin at product level 1.'); });
        }
        panel.hidden = false; game.inert = true; update(); close.focus();
    }
    function dismiss(restoreFocus = true) {
        cards.forEach(card => card.hold.stop()); selected = null; panel.hidden = true; game.inert = false;
        if (restoreFocus) game.focus();
    }
    const onClose = () => dismiss();
    const onKey = event => {
        if (!selected) return;
        if (event.key === 'Escape') dismiss();
        if (event.key === 'Tab') {
            const buttons = [close, ...cards.filter(card => !card.buy.disabled).map(card => card.buy)];
            if (event.shiftKey && document.activeElement === close) { event.preventDefault(); buttons.at(-1).focus(); }
            else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); close.focus(); }
        }
    };
    const stop = event => event.stopPropagation();
    const blocked = ['pointerdown', 'wheel', 'touchstart', 'touchmove'];
    blocked.forEach(event => panel.addEventListener(event, stop));
    close.addEventListener('click', onClose); document.addEventListener('keydown', onKey);
    return { open, close: dismiss, update, destroy() {
        dismiss(false); cards.forEach(card => card.hold.destroy());
        document.removeEventListener('keydown', onKey); close.removeEventListener('click', onClose);
        blocked.forEach(event => panel.removeEventListener(event, stop)); panel.remove();
    } };
}
