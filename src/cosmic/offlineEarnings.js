import { economyMoney as formatMoney } from './economyFormat.js';
import {BOOSTS} from './boosts.js';

export function formatIdleTime(seconds) {
    let remaining = Math.max(0, Math.floor(seconds));
    const parts = [];
    for (const [unit, size] of [['d', 86400], ['h', 3600], ['m', 60], ['s', 1]]) {
        const amount = Math.floor(remaining / size);
        remaining %= size;
        if (amount || (unit === 's' && !parts.length)) parts.push(`${amount}${unit}`);
        if (parts.length === 2) break;
    }
    return parts.join(' ');
}

// Presentation only: restoreCosmicSave has already credited the deliveries.
// Keep this separate from the main UI so it can be polished independently.
export function showOfflineEarnings(report, document = globalThis.document) {
    if (!report || report.seconds < 5) return null;
    const host = document.getElementById('app');
    const previousFocus = document.activeElement;
    const background = [...host.children].map(node => ({ node, inert: node.inert }));
    const element = (tag, className = '', text = '') => {
        const node = document.createElement(tag);
        node.className = className;
        node.textContent = text;
        return node;
    };
    const overlay = element('div', 'modal-backdrop');
    overlay.id = 'offline-earnings';
    const dialog = element('section', 'modal-window');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'offline-earnings-title');
    const header = element('header'), title = element('h2', '', 'Welcome back!');
    title.id = 'offline-earnings-title';
    header.append(title);
    const content = element('div', 'modal-body');
    content.id = 'offline-earnings-body';
    const stat = (label, value, id) => {
        const node = element('div', 'mini-stat'), amount = element('strong', '', value);
        amount.id = id;
        node.append(element('small', '', label), amount);
        return node;
    };
    const earned = report.earned < 1000
        ? report.earned.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
        : formatMoney(report.earned);
    content.append(
        stat('Time away', formatIdleTime(report.awaySeconds ?? report.seconds), 'offline-time-away'),
        stat('Offline earnings', earned, 'offline-earned'),
        element('p', 'panel-note', 'Your factories kept producing and shipping. These earnings have already been added to your funds.')
    );
    if (report.capped) content.append(element('p', 'panel-note', `Offline earnings cover the first ${formatIdleTime(report.seconds)} away (the offline limit).`));
    if(report.delivered!==undefined)content.append(element('p','panel-note',`${report.delivered.toLocaleString('en-US',{maximumFractionDigits:1})} units delivered. Production and ship round trips used the same formulas as live play.`));
    if(report.crafted>0)content.append(element('p','panel-note',`${report.crafted.toLocaleString('en-US')} crafting materials completed. Queues continued using your storage and autosell settings.`));
    if(report.retailEarned>0)content.append(element('p','panel-note',`Retail sales: ${formatMoney(report.retailEarned)} including ${formatMoney(report.retailPremium)} above wholesale. Already included in offline earnings.`));
    if(report.expiredBoosts?.length)content.append(element('p','panel-note',`Boosts finished while away: ${[...new Set(report.expiredBoosts)].map(type=>BOOSTS[type].name).join(', ')}.`));
    if(report.clockAdjusted)content.append(element('p','panel-note','The device clock moved backwards. Progress was preserved; no extra offline time was credited.'));
    if (report.saved === false) content.append(element('p', 'panel-note', 'Browser saving failed. Export a backup from Settings before closing the game.'));
    const actions = element('div', 'data-actions'), next = element('button', 'buy-button', 'Continue');
    next.type = 'button';
    actions.append(next);
    content.append(actions);
    dialog.append(header, content);
    overlay.append(dialog);
    let closed = false;
    function destroy() {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', keydown);
        overlay.remove();
        for (const { node, inert } of background) node.inert = inert;
        previousFocus?.focus?.();
    }
    function keydown(event) {
        if (event.key === 'Escape') { event.preventDefault(); destroy(); }
        if (event.key === 'Tab') { event.preventDefault(); next.focus(); }
    }
    next.addEventListener('click', destroy);
    document.addEventListener('keydown', keydown);
    for (const { node } of background) node.inert = true;
    host.append(overlay);
    next.focus();
    return { destroy };
}
