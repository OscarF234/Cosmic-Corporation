import { FLEET, departmentShip } from '../data/spaceship.js';
import { BUILDINGS } from '../data/headquarters.js';

const make = (tag, className, text = '') => {
    const node = document.createElement(tag); node.className = className; node.textContent = text; return node;
};

// Switching only changes the view. Both vessels keep trading in ShipSimulation.
export function createFleetScreen(simulation, { beforeOpen = () => {}, onSelected = () => {} } = {}) {
    const trigger = document.getElementById('fleet-open'), game = document.getElementById('game-container');
    const panel = make('section', 'upgrade-screen fleet-screen'); panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'fleet-title');
    const content = make('div', 'upgrade-content'), header = make('div', 'upgrade-header');
    const title = make('h1', '', simulation.isEmpire?'Factory wings':'Manage campus'); title.id = 'fleet-title';
    const close = make('button', '', '\u2190'); close.type = 'button'; close.setAttribute('aria-label', 'Back to building');
    const intro = make('p', 'system-intro', simulation.isEmpire?'Aster Vale has one factory and one spaceport. Switch its working wings; all production continues.':'One company. Shared balance. Both buildings keep trading.');
    const list = make('div', 'fleet-list'); header.append(title, close); content.append(header, intro, list); panel.append(content);
    document.getElementById('app').append(panel);
    let opened = false;
    const cards = FLEET.map(ship => {
        const card = make('article', 'fleet-card'); card.dataset.ship = String(ship.id);
        const preview = make('div', `fleet-mini fleet-mini-${ship.id}`); preview.setAttribute('aria-hidden', 'true');
        const name = make('h2', '', simulation.isEmpire?(ship.id?'Atelier Wing':'Provision Works'):BUILDINGS[ship.id].name), subtitle = make('p', 'fleet-subtitle', BUILDINGS[ship.id].subtitle);
        const shops = make('p', 'fleet-shops'), status = make('span', 'fleet-status');
        const button = make('button', 'upgrade-buy'); button.type = 'button';
        const select = () => {
            if (!simulation.selectShip(ship.id)) return;
            dismiss(false); onSelected(ship.id); game.focus();
        };
        button.addEventListener('click', select);
        card.append(preview, name, subtitle, shops, status, button); list.append(card);
        return { ship, shops, status, button, select };
    });
    function update() {
        if (!opened) return;
        for (const view of cards) {
            const owned = view.ship.id === 0 || simulation.secondShipOwned;
            const count = simulation.stalls.filter((_, i) => departmentShip(i) === view.ship.id).length;
            view.shops.textContent = owned ? `${count}/${view.ship.shops.length} departments open` : 'Footwear + clothing / purchase in Build';
            view.status.textContent = !owned ? 'Not purchased' : simulation.selectedShip === view.ship.id ? 'Viewing' : 'Trading';
            view.button.textContent = !owned ? 'Purchase in Build' : simulation.selectedShip === view.ship.id ? '\u2713 Current building' : simulation.isEmpire?'View wing':'View building';
            view.button.disabled = !owned || simulation.selectedShip === view.ship.id;
        }
    }
    function open() {
        beforeOpen(); opened = true; panel.hidden = false; game.inert = true;
        trigger.setAttribute('aria-expanded', 'true'); update(); close.focus();
    }
    function dismiss(restoreFocus = true) {
        opened = false; panel.hidden = true; game.inert = false; trigger.setAttribute('aria-expanded', 'false');
        if (restoreFocus) trigger.focus();
    }
    const onKey = event => {
        if (!opened) return;
        if (event.key === 'Escape') dismiss();
        if (event.key === 'Tab') {
            const buttons = [close, ...cards.filter(card => !card.button.disabled).map(card => card.button)];
            if (event.shiftKey && document.activeElement === close) { event.preventDefault(); buttons.at(-1).focus(); }
            else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); close.focus(); }
        }
    };
    const toggle = () => opened ? dismiss() : open(), onClose = () => dismiss(), stop = event => event.stopPropagation();
    const blocked = ['pointerdown', 'wheel', 'touchstart', 'touchmove'];
    trigger.addEventListener('click', toggle); close.addEventListener('click', onClose); document.addEventListener('keydown', onKey);
    blocked.forEach(event => panel.addEventListener(event, stop));
    return { open, close: dismiss, update, destroy() {
        dismiss(false); cards.forEach(view => view.button.removeEventListener('click', view.select));
        trigger.removeEventListener('click', toggle); close.removeEventListener('click', onClose); document.removeEventListener('keydown', onKey);
        blocked.forEach(event => panel.removeEventListener(event, stop)); panel.remove();
    } };
}
