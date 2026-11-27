// A press buys once immediately, then smoothly accelerates while held.
// purchase() must return false when it cannot buy; normal clicks still work.
export function holdToRepeat(button, purchase, {
    delay = 120, interval = 40, minInterval = 5, rampDuration = 240,
    onPurchased = () => {}
} = {}) {
    let timer = null;
    let held = null;
    let suppressPointerClick = false;
    let startedAt = 0;
    let nextPurchaseAt = 0;
    const tickInterval = 20;
    const maxBatch = 16;

    function stop() {
        clearTimeout(timer);
        timer = null;
        held = null;
    }

    function buy() {
        if (button.disabled || purchase() === false) {
            stop();
            return false;
        }
        if (button.disabled) stop();
        return true;
    }

    function purchased(count) {
        if (count) onPurchased(count);
        if (button.disabled) stop();
    }

    function repeat() {
        if (held === null) return;
        const now = Date.now();
        // Don't turn a suspended or stalled tab into a large catch-up purchase.
        if (now - nextPurchaseAt > maxBatch * minInterval) nextPurchaseAt = now;
        let count = 0;
        while (held !== null && nextPurchaseAt <= now && count < maxBatch) {
            if (!buy()) break;
            count++;
            // Acceleration follows hold duration, independent of callback/render speed.
            const progress = Math.min(1, Math.max(0, (nextPurchaseAt - startedAt - delay) / rampDuration));
            nextPurchaseAt += interval * (minInterval / interval) ** progress;
        }
        // Render and save once per tick instead of once per individual upgrade.
        purchased(count);
        if (held !== null) timer = setTimeout(repeat, Math.max(4, tickInterval - (Date.now() - now)));
    }

    function start(source) {
        stop();
        if (button.disabled) return;
        button.focus();
        held = source;
        startedAt = Date.now();
        nextPurchaseAt = startedAt + delay;
        if (buy()) purchased(1);
        if (held !== null) timer = setTimeout(repeat, delay);
    }

    const onDown = event => {
        if (event.button !== 0 || event.isPrimary === false || button.disabled) return;
        event.preventDefault();
        suppressPointerClick = true;
        start(event.pointerId);
    };
    const onUp = event => { if (held === event.pointerId) stop(); };
    const onClick = event => {
        // The release click belongs to the purchase already made on pointerdown.
        const pointerClick = event.detail > 0 || Boolean(event.pointerType);
        if (suppressPointerClick && pointerClick) {
            suppressPointerClick = false;
            return;
        }
        suppressPointerClick = false;
        if (buy()) purchased(1);
    };
    const onKeyDown = event => {
        if (!['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) start(event.key);
    };
    const onKeyUp = event => {
        if (!['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (held === event.key) stop();
    };
    const onVisibility = () => { if (document.hidden) stop(); };
    button.addEventListener('pointerdown', onDown);
    button.addEventListener('pointerleave', stop);
    button.addEventListener('blur', stop);
    button.addEventListener('click', onClick);
    button.addEventListener('keydown', onKeyDown);
    button.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    document.addEventListener('visibilitychange', onVisibility);
    globalThis.addEventListener?.('blur', stop);
    return {
        stop,
        destroy() {
            stop();
            button.removeEventListener('pointerdown', onDown);
            button.removeEventListener('pointerleave', stop);
            button.removeEventListener('blur', stop);
            button.removeEventListener('click', onClick);
            button.removeEventListener('keydown', onKeyDown);
            button.removeEventListener('keyup', onKeyUp);
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', onUp);
            document.removeEventListener('visibilitychange', onVisibility);
            globalThis.removeEventListener?.('blur', stop);
        }
    };
}
