import { meats } from '../data/meats.js';
import { productAtLevel } from '../data/products.js';
import { fruitIcon } from './fruitIcons.js';
import { formatMoney, formatMultiplier } from './formatNumber.js';
import { holdToRepeat } from './holdToRepeat.js';

// A non-modal sidebar: the shop stays visible and its camera remains usable.
export function createBuildScreen(simulation, { beforeOpen = () => {}, onBuilt = () => {}, onChanged = () => {}, onSelect = () => {} } = {}) {
    const trigger = document.getElementById('build-open');
    const panel = document.getElementById('build-screen');
    const close = document.getElementById('build-close');
    const buy = document.getElementById('build-buy');
    const cashierBuy = document.getElementById('build-cashier-buy');
    const advertisingBuy = document.getElementById('advertising-buy');
    const feedback = document.getElementById('build-feedback');
    const flowValue = document.getElementById('customer-flow-value');
    const advertisingLevel = document.getElementById('advertising-level');
    const advertisingCurrent = document.getElementById('advertising-current');
    const advertisingArrow = document.getElementById('advertising-arrow');
    const advertisingNext = document.getElementById('advertising-next');
    const advertisingProgress = document.getElementById('advertising-progress');
    const advertisingFill = document.getElementById('advertising-progress-fill');
    document.getElementById('build-product-image').setAttribute('src', fruitIcon(meats[0]));
    let opened = false;
    let lastState = '';
    let shipButton, dockButton, dockDetail, fleetBuy, fleetDetail;
    if (simulation.isSpaceship) {
        const fleetCard = document.createElement('article'); fleetCard.className = 'build-card fleet-purchase';
        const fleetHeading = document.createElement('h2'); fleetHeading.textContent = simulation.isEmpire?'Expand factory: Atelier Wing':'New building: Atelier Works';
        fleetDetail = document.createElement('p');
        fleetBuy = document.createElement('button'); fleetBuy.type = 'button'; fleetBuy.className = 'upgrade-buy';
        fleetBuy.addEventListener('click', purchaseShip);
        fleetCard.append(fleetHeading, fleetDetail, fleetBuy);
        panel.querySelector('.build-sidebar-content').insertBefore(fleetCard, panel.querySelector('.advertising-card'));
        buy.closest('.build-card').hidden = simulation.getBuildOffer().built;
        cashierBuy.closest('.build-card').hidden = true;
        const card = document.createElement('article'); card.className = 'build-card';
        const heading = document.createElement('h2'); heading.textContent = 'Room fit-out';
        const detail = document.createElement('p'); detail.textContent = 'Open reserved bays inside your existing shop rooms.';
        shipButton = document.createElement('button'); shipButton.type = 'button'; shipButton.className = 'upgrade-buy'; shipButton.textContent = 'Room permits →';
        shipButton.addEventListener('click', selectShip);
        card.append(heading, detail, shipButton);
        panel.querySelector('.build-sidebar-content').insertBefore(card, panel.querySelector('.advertising-card'));
        const docks = document.createElement('article'); docks.className = 'build-card';
        const dockHeading = document.createElement('h2'); dockHeading.textContent = simulation.isEmpire ? 'Market coverage' : 'Public access';
        dockDetail = document.createElement('p');
        dockButton = document.createElement('button'); dockButton.type = 'button'; dockButton.className = 'upgrade-buy'; dockButton.textContent = simulation.isEmpire ? 'Distribution access' : 'Visitor access \u2192';
        dockButton.addEventListener('click', selectDocks);
        docks.append(dockHeading, dockDetail, dockButton);
        panel.querySelector('.build-sidebar-content').insertBefore(docks, panel.querySelector('.advertising-card'));
    }
    function purchaseShip() {
        if (!simulation.buyShip()) return;
        onChanged(); lastState = ''; update();
        feedback.textContent = simulation.isEmpire?'Atelier Wing opened inside the Aster Vale factory. Manage switches wings.':'Atelier Works purchased. Use Manage to switch buildings, then fit out Sole Society.';
        onBuilt('ship');
    }
    function selectShip() { dismiss(false); onSelect('ship'); }
    function selectDocks() { dismiss(false); onSelect('docks'); }

    function buildButton(button, offer, label) {
        button.textContent = offer.built ? `\u2713 ${offer.count}/${offer.max}` : `+  ${formatMoney(offer.cost)}`;
        button.disabled = !offer.canBuy;
        button.className = `upgrade-buy${offer.built ? ' is-maxed' : ''}`;
        button.setAttribute('aria-label', offer.built ? `${offer.max} built: maximum reached`
            : `${label}: $${offer.cost}${offer.canBuy ? '' : ', insufficient funds'}`);
    }

    function update() {
        if (!opened) return;
        const state = `${simulation.money}:${simulation.stalls.length}:${simulation.checkouts.length}:${simulation.advertisingLevel}:${simulation.docks?.length}:${simulation.secondShipOwned}`;
        if (state === lastState) return;
        lastState = state;
        const offer = simulation.getBuildOffer();
        const preview = offer.product ?? { ...productAtLevel(1, meats), price: productAtLevel(1, meats).price * offer.saleMultiplier };
        document.getElementById('build-product-image').setAttribute('src', fruitIcon(preview));
        document.getElementById('build-product-image').setAttribute('alt', preview.name);
        document.getElementById('build-shop-image')?.setAttribute('src', `./icons/industrial/${offer.icon ?? 'meat-stall'}.svg`);
        if (simulation.isSpaceship) buy.closest('.build-card').hidden = offer.built;
        document.getElementById('build-stall-title').textContent = offer.name;
        document.getElementById('build-stall-count').textContent = `${offer.count}/${offer.max}`;
        document.getElementById('build-stall-location').textContent = offer.location
            ?? (offer.built ? 'Primal Cuts · Open' : 'Primal Cuts · Right of corridor');
        document.getElementById('build-sale-badge').textContent = `${formatMultiplier(offer.saleMultiplier)} sales`;
        document.getElementById('build-sale-value').textContent = formatMoney(preview.price);
        buildButton(buy, offer, `Build ${offer.name}`);
        if (offer.locked) { buy.textContent = simulation.isEmpire?'Open Atelier Wing first':'Buy Atelier Works first'; buy.setAttribute('aria-label', 'Purchase Atelier Works to unlock this department'); }
        if (fleetBuy) {
            const ship = simulation.getShipOffer();
            fleetDetail.textContent = ship.built ? simulation.isEmpire?'Part of Aster Vale. Switch wings with Manage.':'Owned. Switch buildings with Manage.' : ship.locked
                ? `Open the first five departments: ${simulation.stalls.length}/5` : simulation.isEmpire?'An atelier wing for Sole Society and Aesthetic Attires inside your existing colony factory.':'A fashion building for Sole Society and Aesthetic Attires. Shared company balance.';
            fleetBuy.textContent = ship.built ? '\u2713 Owned' : ship.locked ? 'Requires five departments' : `${simulation.isEmpire?'Expand wing':'Buy building'} ${formatMoney(ship.cost)}`;
            fleetBuy.disabled = !ship.canBuy;
        }
        const cashier = simulation.getCashierBuildOffer();
        document.getElementById('build-cashier-title').textContent = cashier.built ? 'Cashiers' : cashier.name;
        document.getElementById('build-cashier-count').textContent = `${cashier.count}/${cashier.max}`;
        buildButton(cashierBuy, cashier, `Build ${cashier.name}`);
        const advertising = simulation.getAdvertisingOffer();
        if (dockDetail) {
            const dock = simulation.getDockOffer();
            dockDetail.textContent = dock.locked ? `Headquarters: ${Math.min(5, simulation.stalls.length)}/5 shops to unlock entrances.`
                : `${dock.current}/${dock.maxLevel + 1} access stages \u00b7 +${(dock.current - 1) * 6} ${simulation.isEmpire ? 'demand/min' : 'customers/min'}`;
        }
        const maxed = advertising.level === advertising.maxLevel;
        flowValue.textContent = `${advertising.perMinute}/min`;
        flowValue.setAttribute('aria-label', `${advertising.perMinute} market demand index per minute`);
        advertisingLevel.textContent = `${advertising.level}/${advertising.maxLevel}`;
        advertisingCurrent.textContent = `${advertising.perMinute}/min`;
        advertisingNext.textContent = `${advertising.nextPerMinute}/min`;
        advertisingCurrent.hidden = advertisingArrow.hidden = maxed;
        advertisingFill.style.width = `${advertising.level / advertising.maxLevel * 100}%`;
        advertisingProgress.setAttribute('aria-valuemin', '0');
        advertisingProgress.setAttribute('aria-valuemax', String(advertising.maxLevel));
        advertisingProgress.setAttribute('aria-valuenow', String(advertising.level));
        advertisingBuy.textContent = maxed ? '\u2713 Max' : `+  ${formatMoney(advertising.cost)}`;
        advertisingBuy.disabled = !advertising.canBuy;
        advertisingBuy.className = `upgrade-buy${maxed ? ' is-maxed' : ''}`;
        advertisingBuy.setAttribute('aria-label', maxed ? 'Advertising: maximum reached'
            : `Advertise for $${advertising.cost}, increase traffic to ${advertising.nextPerMinute} ${simulation.isEmpire ? 'demand index per minute' : 'customers per minute'}${advertising.canBuy ? '' : ', insufficient funds'}`);
    }

    function open() {
        beforeOpen();
        opened = true;
        panel.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        feedback.textContent = '';
        lastState = '';
        update();
        close.focus();
    }

    function dismiss(restoreFocus = true) {
        advertisingHold.stop();
        opened = false;
        panel.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        if (restoreFocus) trigger.focus();
    }

    const toggle = () => opened ? dismiss() : open();
    const purchase = () => {
        const name = simulation.getBuildOffer().name;
        if (!simulation.buildStall()) return;
        onChanged();
        feedback.textContent = simulation.isSpaceship ? `${name} opened with a level 1 production line, dispatch scanner and cargo robot.` : 'Meat stall built.';
        update();
        onBuilt('stall');
        close.focus();
    };
    const purchaseCashier = () => {
        if (!simulation.buildCashier()) return;
        onChanged();
        feedback.textContent = `Checkout ${simulation.cashiersBuilt} built in Fresh Picks with its own cashier and queue.`;
        update();
        onBuilt('cashier');
        close.focus();
    };
    const advertise = () => {
        return opened && simulation.buyAdvertising();
    };
    const advertisingHold = holdToRepeat(advertisingBuy, advertise, { onPurchased: () => {
        onChanged();
        update();
        feedback.textContent = `Market demand index is now ${simulation.getCustomerRate()}/min.`;
        if (advertisingBuy.disabled) close.focus();
    } });
    const onKey = event => {
        if (opened && event.key === 'Escape') dismiss();
    };
    const onClose = () => dismiss();
    const stop = event => event.stopPropagation();
    const blockedEvents = ['pointerdown', 'wheel', 'touchstart', 'touchmove'];
    for (const event of blockedEvents) panel.addEventListener(event, stop);
    trigger.addEventListener('click', toggle);
    close.addEventListener('click', onClose);
    buy.addEventListener('click', purchase);
    cashierBuy.addEventListener('click', purchaseCashier);
    document.addEventListener('keydown', onKey);
    return {
        open, close: dismiss, update,
        destroy() {
            panel.hidden = true;
            opened = false;
            trigger.setAttribute('aria-expanded', 'false');
            trigger.removeEventListener('click', toggle);
            close.removeEventListener('click', onClose);
            buy.removeEventListener('click', purchase);
            cashierBuy.removeEventListener('click', purchaseCashier);
            fleetBuy?.removeEventListener('click', purchaseShip);
            shipButton?.removeEventListener('click', selectShip);
            dockButton?.removeEventListener('click', selectDocks);
            advertisingHold.destroy();
            document.removeEventListener('keydown', onKey);
            for (const event of blockedEvents) panel.removeEventListener(event, stop);
        }
    };
}
