const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];

// Shared by prices, purchase buttons, the balance, and floating sale text.
export function formatNumber(value) {
    if (Math.abs(value) < 1000) return Math.round(value).toLocaleString('en-US');
    let group = Math.min(suffixes.length - 1, Math.floor(Math.log10(Math.abs(value)) / 3));
    let scaled = value / 1000 ** group;
    if (Math.abs(Number(scaled.toPrecision(3))) >= 1000 && group < suffixes.length - 1) {
        group++;
        scaled /= 1000;
    }
    return Number(scaled.toPrecision(3)).toLocaleString('en-US') + suffixes[group];
}

export const formatMoney = value => `$${formatNumber(value)}`;
export const formatMultiplier = value => `\u00d7${formatNumber(value)}`;
