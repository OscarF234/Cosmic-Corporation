import { fruits, fruitProgress, FRUIT_SALE_MULTIPLIER } from '../data/products.js';
import { fruitIcon } from './fruitIcons.js';
import { formatMoney, formatMultiplier } from './formatNumber.js';
import { holdToRepeat } from './holdToRepeat.js';

const screens = {
    apple: { title: 'Fruit stand', upgrades: ['product', 'servers', 'workers'], stallIndex: 0 },
    meat: { title: 'Meat stall', upgrades: ['product', 'servers', 'workers'], stallIndex: 1 },
    clothing: { title: 'Clothing stall', upgrades: ['product', 'servers', 'workers'], stallIndex: 6 },
    footwear: { title: 'Footwear stall', upgrades: ['product', 'servers', 'workers'], stallIndex: 5 },
    snack: { title: 'Snack stall', upgrades: ['product', 'servers', 'workers'], stallIndex: 4 },
    beverage: { title: 'Beverage stall', upgrades: ['product', 'servers', 'workers'], stallIndex: 3 },
    bakery: { title: 'Bakery stall', upgrades: ['product', 'servers', 'workers'], stallIndex: 2 },
    cashier: { title: 'Cashier', upgrades: ['cashiers'], stallIndex: 0 }
};
const cardViews = {
    product: { title: 'Value', icon: 'coin' },
    servers: { title: 'Speed', icon: 'clock' },
    workers: { title: 'Workers', icon: 'worker' },
    cashiers: { title: 'Speed', icon: 'clock' }
};

function element(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

function icon(name) {
    const image = element('img', 'upgrade-icon');
    image.setAttribute('src', `./icons/industrial/${name}.svg`);
    image.setAttribute('alt', '');
    return image;
}

// The simulation owns prices and effects; this screen shows their visual previews.
export function createUpgradeScreen(simulation, { onChanged = () => {}, onSystem = () => {} } = {}) {
    const panel = document.getElementById('upgrade-screen');
    const title = document.getElementById('upgrade-title');
    const close = document.getElementById('upgrade-close');
    const list = document.getElementById('upgrade-list');
    const feedback = document.getElementById('upgrade-feedback');
    const game = document.getElementById('game-container');
    const productPanel = document.getElementById('upgrade-product');
    const productImage = document.getElementById('product-image');
    const productName = document.getElementById('product-name');
    const productLevel = document.getElementById('product-level');
    const productPrice = document.getElementById('product-price');
    const productMultiplier = document.getElementById('product-multiplier');
    const stallBonus = document.getElementById('product-stall-bonus');
    const description = document.getElementById('product-description');
    const progress = document.getElementById('product-progress');
    const progressFill = document.getElementById('product-progress-fill');
    const progressLabel = document.getElementById('product-progress-label');
    const collectionOpen = document.getElementById('fruit-collection-open');
    const nextImage = document.getElementById('next-fruit-image');
    const nextLevel = document.getElementById('next-fruit-level');
    const nextMultiplier = document.getElementById('next-fruit-multiplier');
    const reward = document.getElementById('fruit-reward');
    const rewardName = document.getElementById('fruit-reward-name');
    const rewardBefore = document.getElementById('fruit-reward-before');
    const rewardAfter = document.getElementById('fruit-reward-after');
    const collection = document.getElementById('fruit-collection');
    const collectionClose = document.getElementById('fruit-collection-close');
    const collectionCount = document.getElementById('fruit-collection-count');
    const collectionList = document.getElementById('fruit-collection-list');
    const stockStat = document.getElementById('stock-stat');
    const stockValue = document.getElementById('stock-value');
    const serviceValue = document.getElementById('service-value');
    const workersStat = document.getElementById('workers-stat');
    const workersValue = document.getElementById('workers-value');
    let selected = null;
    let displayIndex = 0;
    let lastState = '';
    let lastProductArt = null;

    // Keep locked names out of visible copy, tooltips, and accessibility labels.
    let catalog = fruits;
    function createTiles(products) {
        return products.map(fruit => {
            const tile = element('li', 'fruit-tile');
            tile.setAttribute('data-tier', fruit.unlockLevel >= products[35].unlockLevel ? 'cosmic' : fruit.sparkle ? 'enchanted' : 'orchard');
            const image = element('img', 'collection-fruit-image');
            image.setAttribute('src', fruitIcon(fruit));
            image.setAttribute('alt', '');
            image.setAttribute('width', '64');
            image.setAttribute('height', '64');
            const status = element('span', 'fruit-status');
            const lock = icon('lock');
            const check = element('span', '', '\u2713');
            status.setAttribute('aria-hidden', 'true');
            status.append(lock, check);
            const multiplier = element('span', 'fruit-tile-multiplier', formatMultiplier(fruit.multiplier));
            multiplier.setAttribute('aria-label', `${fruit.multiplier} times product profit bonus`);
            const name = element('span', 'fruit-tile-name', '???');
            tile.append(status, image, name, multiplier, element('span', 'fruit-unlock-level', `Lv. ${fruit.unlockLevel.toLocaleString('en-US')}`));
            return { tile, name, lock, check };
        });
    }
    let fruitTiles = createTiles(catalog);
    collectionList.replaceChildren(...fruitTiles.map(({ tile }) => tile));
    list.replaceChildren();
    const cards = simulation.getUpgrades().map(upgrade => {
        const view = cardViews[upgrade.id];
        const card = element('article', 'upgrade-card');
        card.setAttribute('data-upgrade', upgrade.id);
        const header = element('div', 'upgrade-card-header');
        const level = element('span', 'upgrade-level');
        header.append(icon(view.icon), element('h2', '', simulation.isSpaceship && upgrade.id === 'cashiers' ? (simulation.isEmpire ? 'Dispatch speed' : 'Checkout speed') : view.title), level);
        const effect = element('div', 'upgrade-effect');
        const before = element('span', 'effect-before');
        const arrow = element('span', 'effect-arrow', '\u2192');
        arrow.setAttribute('aria-hidden', 'true');
        const after = element('strong', 'effect-after');
        effect.append(before, arrow, after);
        const visual = element('div', 'upgrade-visual');
        const gain = element('span', 'upgrade-gain');
        const lanes = (upgrade.id === 'workers' ? [0, 1] : []).map(() => {
            const lane = element('div', 'worker-line');
            lane.setAttribute('aria-hidden', 'true');
            lane.append(icon('worker'));
            for (let person = 0; person < 3; person++) lane.append(element('i', 'queue-dot'));
            return lane;
        });
        if (upgrade.id === 'workers') visual.append(...lanes);
        else visual.append(gain);
        const buy = element('button', 'upgrade-buy');
        buy.type = 'button';
        const symbol = element('span', 'buy-symbol', upgrade.id === 'workers' ? '+' : '\u2191');
        symbol.setAttribute('aria-hidden', 'true');
        const cost = element('span', 'buy-cost');
        buy.append(symbol, cost);
        let productBeforeBatch = null;
        const hold = holdToRepeat(buy, () => {
            if (!selected || card.hidden || !collection.hidden) return false;
            const stallIndex = screens[selected].stallIndex;
            const oldProduct = simulation.getProduct(stallIndex, undefined, displayIndex);
            if (!simulation.buyUpgrade(upgrade.id, stallIndex, displayIndex)) return false;
            productBeforeBatch ??= oldProduct;
            return true;
        }, { onPurchased: count => {
            const stallIndex = screens[selected].stallIndex;
            const oldProduct = productBeforeBatch;
            productBeforeBatch = null;
            onChanged({purchase:true,kind:upgrade.id,stallIndex,displayIndex,count});
            update();
            const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.getElementById('app')?.dataset?.effects==='reduced';
            if (oldProduct.id !== simulation.getProduct(stallIndex, undefined, displayIndex).id && !reduced) {
                productImage.animate?.([{ transform: 'scale(1)', opacity: .85 },{ transform: 'translateY(3px) scale(.9)',offset:.2 }, { transform: 'translateY(-4px) scale(1.1)', opacity: 1,offset:.65 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,.8,.25,1)' });
            }
            // Detailed confirmation remains available to screen readers, without extra on-screen copy.
            feedback.textContent = upgrade.id === 'product'
                ? `${simulation.getProduct(stallIndex, undefined, displayIndex).name}, level ${(simulation.isSpaceship ? simulation.getDisplayLevels(stallIndex, displayIndex).product : simulation.stalls[stallIndex].upgradeLevels.product)}, $${simulation.getProduct(stallIndex, undefined, displayIndex).price} per sale.`
                : upgrade.id === 'workers' ? 'Second server hired. Both lines are open.' : `${upgrade.name} upgraded.`;
            if (count === 1&&!reduced) card.animate?.([{ transform: 'scale(0.98)' }, { transform: 'scale(1)' }], { duration: 180 });
        } });
        card.append(header, effect, visual, buy);
        list.append(card);
        return { card, level, effect, before, arrow, after, gain, lanes, buy, symbol, cost, hold };
    });

    // Ship-specific construction stays beside that shop's product upgrades.
    const shopControls = simulation.isSpaceship ? ['cashier', 'display'].map(kind => {
        const card = element('article', 'shop-build-card');
        const heading = element('h2', '', kind === 'cashier' ? (simulation.isEmpire ? 'Dispatch scanners' : 'Checkout stations') : (simulation.isEmpire ? 'Production lines' : 'Product stalls'));
        const count = element('span', 'upgrade-level');
        const detail = element('p', 'shop-build-detail');
        const buy = element('button', 'upgrade-buy'); buy.type = 'button';
        const purchase = () => {
            const index = screens[selected]?.stallIndex;
            if (index === undefined) return;
            const offer = kind === 'cashier' ? simulation.getCashierBuildOffer(index) : simulation.getDisplayOffer(index);
            if (kind === 'display' && offer.locked && !offer.built) { onSystem('ship'); return; }
            if (!(kind === 'cashier' ? simulation.buildCashier(index) : simulation.buildDisplay(index))) return;
            lastState = ''; onChanged(); update();
        };
        buy.addEventListener('click', purchase);
        card.append(heading, count, detail, buy); list.append(card);
        return { card, count, detail, buy, purchase, kind };
    }) : [];

    function update() {
        if (!selected) return;
        const stallIndex = screens[selected].stallIndex;
        const stall = simulation.stalls[stallIndex];
        if (catalog !== stall.catalog) {
            catalog = stall.catalog;
            lastProductArt = null;
            fruitTiles = createTiles(catalog);
            collectionList.replaceChildren(...fruitTiles.map(({ tile }) => tile));
        }
        const noun = stall.type === 'clothing' ? 'garment' : stall.type === 'footwear' ? 'pair of shoes' : stall.type === 'snack' ? 'snack' : stall.type === 'beverage' ? 'drink' : stall.type === 'bakery' ? 'baked good' : stall.type === 'meat' ? 'meat' : 'fruit';
        const plural = stall.type === 'clothing' ? 'garments' : stall.type === 'footwear' ? 'pairs of shoes' : stall.type === 'snack' ? 'snacks' : stall.type === 'beverage' ? 'drinks' : stall.type === 'bakery' ? 'baked goods' : stall.type === 'meat' ? 'meat products' : 'fruits';
        document.getElementById('collection-label').textContent = stall.type === 'clothing' ? 'Clothing' : stall.type === 'footwear' ? 'Footwear' : stall.type === 'snack' ? 'Snacks' : stall.type === 'beverage' ? 'Drinks' : stall.type === 'bakery' ? 'Bakery' : stall.type === 'meat' ? 'Meat' : 'Fruits';
        collectionList.setAttribute('aria-label', `${noun} unlock order`);
        const levels = simulation.isSpaceship ? simulation.getDisplayLevels(stallIndex, displayIndex) : stall.upgradeLevels;
        const operations = stall.operations;
        const stock = operations.inventory;
        const product = simulation.getProduct(stallIndex, undefined, displayIndex);
        const state = `${selected}:${simulation.money}:${stock.apples}:${Object.values(levels).join(',')}:${simulation.isSpaceship ? JSON.stringify(simulation.captureShipProgress()) : ''}`;
        if (state === lastState) return;
        lastState = state;
        productPanel.hidden = selected === 'cashier';
        stockStat.hidden = workersStat.hidden = selected === 'cashier';
        list.className = selected !== 'cashier' ? 'stand-upgrades' : '';
        stockValue.textContent = `${stock.apples}/${stock.capacity}`;
        stockValue.setAttribute('aria-label', `${stock.apples} of ${stock.capacity} ${noun} in stock`);
        if(simulation.isEmpire){const total=simulation.network.summary();const capacity=simulation.productionLines().reduce((sum,p)=>sum+p.capacity,0);stockValue.textContent=`${total.stock.toFixed(1)}/${capacity}`;stockValue.setAttribute('aria-label','Shared factory warehouse inventory and capacity');}
        serviceValue.textContent = `${simulation.serviceSeconds(selected !== 'cashier' ? 'servers' : 'cashiers', undefined, stallIndex, displayIndex).toFixed(2)}s`;
        serviceValue.setAttribute('aria-label', `${serviceValue.textContent} per ${selected !== 'cashier' ? noun : 'checkout'}`);
        if(simulation.isEmpire){const line=simulation.productionLines().find(p=>p.shopIndex===stallIndex&&p.displayIndex===displayIndex);serviceValue.textContent=`${((line?.rate??0)*60).toFixed(1)}/min`;serviceValue.setAttribute('aria-label','Actual manufacturing output per minute');}
        const lineCount = simulation.isSpaceship ? simulation.pickupPositions[stallIndex].length : operations.servers.length;
        workersValue.textContent = String(lineCount);
        workersValue.setAttribute('aria-label', `${simulation.isEmpire ? stall.displaysBuilt : lineCount} production lines`);
        if(simulation.isEmpire) workersValue.textContent=String(stall.displaysBuilt);
        if (selected !== 'cashier') {
            title.textContent = simulation.isSpaceship ? `${stall.name}${displayIndex ? ` / Stall ${displayIndex + 1}` : ''}` : screens[selected].title;
            stallBonus.hidden = stall.saleMultiplier === 1;
            stallBonus.textContent = `${formatMultiplier(stall.saleMultiplier)} sales`;
            const productChanged = lastProductArt !== product.id;
            if (productChanged) {
                lastProductArt = product.id;
                productImage.setAttribute('src', fruitIcon(product));
                productImage.setAttribute('alt', product.name);
                productName.textContent = product.name;
                productMultiplier.textContent = formatMultiplier(product.multiplier);
                productMultiplier.setAttribute('aria-label', `${product.multiplier} times product profit bonus`);
                productPanel.setAttribute('data-tier', product.sparkle ? 'enchanted' : 'orchard');
                description.textContent = product.description;
            }
            productLevel.textContent = `Lv. ${levels.product}`;
            productPrice.textContent = formatMoney(product.price);
            productPrice.setAttribute('aria-label', `$${product.price} per sale`);
            const level = levels.product;
            const { next, fraction } = fruitProgress(level, catalog);
            const target = next ?? product;
            progressFill.style.width = `${fraction * 100}%`;
            progress.setAttribute('aria-valuemin', next ? String(product.unlockLevel) : '0');
            progress.setAttribute('aria-valuemax', String(target.unlockLevel));
            progress.setAttribute('aria-valuenow', String(level));
            progress.setAttribute('aria-valuetext', next ? `Level ${level}. Next ${noun} at level ${next.unlockLevel}.` : `Level ${level}. All ${plural} unlocked.`);
            progressLabel.textContent = next ? `${level.toLocaleString('en-US')} / ${next.unlockLevel.toLocaleString('en-US')}` : '\u2713';
            if (productChanged) nextImage.setAttribute('src', fruitIcon(target));
            nextLevel.textContent = next ? `Lv. ${next.unlockLevel.toLocaleString('en-US')}` : '\u2713';
            nextMultiplier.textContent = next ? formatMultiplier(FRUIT_SALE_MULTIPLIER) : '\u2713';
            collectionOpen.className = `next-fruit${next ? ' is-locked' : ''}`;
            collectionOpen.setAttribute('aria-label', next ? `Undiscovered ${noun} at level ${next.unlockLevel}, ${FRUIT_SALE_MULTIPLIER} times sale value. Show all ${plural}.` : `All ${plural} unlocked. Show ${noun} collection.`);
            collectionOpen.setAttribute('title', `${stall.type === 'clothing' ? 'Clothing' : stall.type === 'footwear' ? 'Footwear' : stall.type === 'snack' ? 'Snacks' : stall.type === 'beverage' ? 'Drinks' : stall.type === 'bakery' ? 'Bakery' : stall.type === 'meat' ? 'Meat' : 'Fruit'} collection`);
            reward.hidden = !next;
            if (next) {
                const beforeUnlock = simulation.getProduct(stallIndex, next.unlockLevel - 1, displayIndex);
                const afterUnlock = simulation.getProduct(stallIndex, next.unlockLevel, displayIndex);
                rewardName.textContent = stall.type === 'clothing' ? 'Next garment' : stall.type === 'footwear' ? 'Next shoes' : stall.type === 'snack' ? 'Next snack' : stall.type === 'beverage' ? 'Next drink' : stall.type === 'bakery' ? 'Next bake' : stall.type === 'meat' ? 'Next meat' : 'Next fruit';
                rewardBefore.textContent = formatMoney(beforeUnlock.price);
                rewardAfter.textContent = formatMoney(afterUnlock.price);
                reward.setAttribute('aria-label', `Product discovery multiplies profit per sale by ${FRUIT_SALE_MULTIPLIER}, from $${beforeUnlock.price} to $${afterUnlock.price}.`);
            }
            if (productChanged) {
                collectionCount.textContent = `${catalog.filter(fruit => fruit.unlockLevel <= level).length}/${catalog.length}`;
                fruitTiles.forEach(({ tile, name, lock, check }, index) => {
                    const fruit = catalog[index];
                    const unlocked = fruit.unlockLevel <= level;
                    tile.className = `fruit-tile${unlocked ? ' unlocked' : ' locked'}${fruit.id === product.id ? ' current' : ''}`;
                    tile.setAttribute('aria-current', fruit.id === product.id ? 'true' : 'false');
                    name.textContent = unlocked ? fruit.name : '???';
                    tile.setAttribute('aria-label', `${unlocked ? fruit.name : `Undiscovered ${noun}`}, level ${fruit.unlockLevel}, ${unlocked ? 'unlocked' : 'locked'}`);
                    lock.hidden = unlocked;
                    check.hidden = !unlocked;
                });
            }
        }
        simulation.getUpgrades(stallIndex, displayIndex).forEach((upgrade, index) => {
            const { card, level, effect, before, arrow, after, gain, lanes, buy, symbol, cost } = cards[index];
            card.hidden = simulation.isSpaceship ? upgrade.id === 'workers' : !screens[selected].upgrades.includes(upgrade.id);
            const maxed = upgrade.level === upgrade.maxLevel;
            level.textContent = upgrade.id === 'workers' ? `${operations.servers.length}/2` : `${upgrade.level}/${upgrade.maxLevel}`;
            if (upgrade.id === 'product') {
                const next = simulation.getProduct(stallIndex, Math.min(upgrade.maxLevel, upgrade.level + 1), displayIndex);
                before.textContent = formatMoney(product.price);
                after.textContent = formatMoney(next.price);
                const evolution = next.id !== product.id;
                gain.textContent = maxed ? '\u2713' : evolution ? formatMultiplier(FRUIT_SALE_MULTIPLIER) : `+${formatMoney(next.price - product.price)}`;
                gain.className = `upgrade-gain${evolution ? ' evolution-gain' : ''}`;
                card.className = `upgrade-card${evolution ? ' evolution-ready' : ''}`;
                effect.setAttribute('aria-label', maxed ? `$${product.price} per sale` : `Sale value: $${product.price} to $${next.price}`);
            } else if (upgrade.id === 'workers') {
                before.textContent = String(operations.servers.length);
                after.textContent = '2';
                lanes.forEach((lane, laneIndex) => { lane.className = `worker-line${laneIndex >= operations.servers.length ? ' inactive' : ''}`; });
                effect.setAttribute('aria-label', `${operations.servers.length} of 2 staffed customer lines`);
            } else {
                const nextLevel = Math.min(upgrade.maxLevel, upgrade.level + 1);
                const currentTime = simulation.serviceSeconds(upgrade.id, undefined, stallIndex, displayIndex);
                const nextTime = simulation.serviceSeconds(upgrade.id, nextLevel, stallIndex, displayIndex);
                before.textContent = `${currentTime.toFixed(2)}s`;
                after.textContent = `${nextTime.toFixed(2)}s`;
                gain.textContent = maxed ? '\u2713' : `\u2212${Math.round((1 - nextTime / currentTime) * 100)}%`;
                effect.setAttribute('aria-label', `Processing time: ${before.textContent} to ${after.textContent}`);
            }
            before.hidden = arrow.hidden = maxed;
            symbol.textContent = maxed ? '\u2713' : upgrade.id === 'workers' ? '+' : '\u2191';
            cost.textContent = maxed ? '' : formatMoney(upgrade.cost);
            buy.className = `upgrade-buy${maxed ? ' is-maxed' : ''}`;
            buy.disabled = !upgrade.canBuy;
            buy.setAttribute('aria-label', maxed ? `${upgrade.name}: maximum reached` : `${upgrade.name}: $${upgrade.cost}${upgrade.canBuy ? '' : ', insufficient funds'}`);
        });
        shopControls.forEach(({ kind, count, detail, buy }) => {
            const offer = kind === 'cashier' ? simulation.getCashierBuildOffer(stallIndex) : simulation.getDisplayOffer(stallIndex);
            count.textContent = `${offer.count}/${offer.max}`;
            detail.textContent = kind === 'cashier' ? (simulation.isEmpire ? 'Automated scanning adds 8% production throughput.' : 'A cashier and a separate checkout line.')
                : 'Starts at level 1 with its own product and speed upgrades.';
            buy.textContent = offer.built ? '✓ Max' : offer.locked ? 'Open bay →' : `+ ${formatMoney(offer.cost)}`;
            buy.disabled = offer.built || (!offer.locked && !offer.canBuy);
            buy.setAttribute('aria-label', kind === 'cashier' ? `Build ${simulation.isEmpire ? 'dispatch scanner' : 'cashier'} in ${title.textContent}` : offer.locked ? 'Open room fit-out permits' : `Build product stall in ${title.textContent}`);
        });
    }

    function openCollection() {
        cards.forEach(({ hold }) => hold.stop());
        if (!selected || selected === 'cashier') return;
        collection.hidden = false;
        panel.inert = true;
        collectionClose.focus();
    }

    function closeCollection(restoreFocus = true) {
        collection.hidden = true;
        panel.inert = false;
        if (restoreFocus) collectionOpen.focus();
    }

    function open(fixture) {
        const [kind, display] = fixture.split(':');
        fixture = kind;
        displayIndex = simulation.isSpaceship ? Number(display ?? 0) : 0;
        if (simulation.isSpaceship && !simulation.stalls[screens[fixture]?.stallIndex]?.displayLevels[displayIndex]) return;
        if (simulation.isSpaceship && fixture === 'cashier') fixture = 'apple';
        if (!screens[fixture] || !simulation.stalls[screens[fixture].stallIndex]) return;
        cards.forEach(({ hold }) => hold.stop());
        closeCollection(false);
        selected = fixture;
        panel.setAttribute('data-department', fixture === 'clothing' ? 'clothing' : fixture === 'footwear' ? 'footwear' : fixture === 'snack' ? 'snack' : fixture === 'beverage' ? 'beverage' : fixture === 'bakery' ? 'bakery' : fixture === 'meat' ? 'meat' : fixture === 'cashier' ? 'checkout' : 'fruit');
        title.textContent = screens[fixture].title;
        feedback.textContent = '';
        lastState = '';
        panel.hidden = false;
        game.inert = true;
        update();
        close.focus();
    }

    function dismiss() {
        cards.forEach(({ hold }) => hold.stop());
        closeCollection(false);
        selected = null;
        panel.hidden = true;
        game.inert = false;
        game.focus();
    }
    const onKey = event => {
        if (!selected) return;
        if (event.key === 'Escape') {
            if (!collection.hidden) closeCollection();
            else dismiss();
            return;
        }
        if (event.key === 'Tab') {
            const buttons = !collection.hidden ? [collectionClose, collectionList]
                : [close, ...(selected !== 'cashier' ? [collectionOpen] : []), ...cards.filter(({ card, buy }) => !card.hidden && !buy.disabled).map(({ buy }) => buy), ...shopControls.filter(({ buy }) => !buy.disabled).map(({ buy }) => buy)];
            const first = buttons[0];
            const last = buttons.at(-1);
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    };
    const stop = event => event.stopPropagation();
    const onBackdrop = event => { if (event.target === collection) closeCollection(); };
    const onCollectionClose = () => closeCollection();
    const blockedEvents = ['pointerdown', 'wheel', 'touchstart', 'touchmove'];
    for (const event of blockedEvents) {
        panel.addEventListener(event, stop);
        collection.addEventListener(event, stop);
    }
    collectionOpen.addEventListener('click', openCollection);
    collectionClose.addEventListener('click', onCollectionClose);
    collection.addEventListener('click', onBackdrop);
    close.addEventListener('click', dismiss);
    document.addEventListener('keydown', onKey);
    return {
        open, close: dismiss, update,
        destroy() {
            cards.forEach(({ hold }) => hold.destroy());
            shopControls.forEach(({ buy, purchase }) => buy.removeEventListener('click', purchase));
            closeCollection(false);
            selected = null;
            panel.hidden = true;
            game.inert = false;
            close.removeEventListener('click', dismiss);
            collectionOpen.removeEventListener('click', openCollection);
            collectionClose.removeEventListener('click', onCollectionClose);
            collection.removeEventListener('click', onBackdrop);
            document.removeEventListener('keydown', onKey);
            for (const event of blockedEvents) {
                panel.removeEventListener(event, stop);
                collection.removeEventListener(event, stop);
            }
            list.replaceChildren();
            collectionList.replaceChildren();
        }
    };
}
