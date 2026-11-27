// Shared art rules for every product: 160px canvas, dark outlines, flat cel colors.
export const ICON_OUTLINE = '#302941';

export function iconPalette(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), range = max - min;
    const lightness = (max + min) / 2;
    let hue = range === 0 ? 0 : max === r ? ((g - b) / range) % 6
        : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    hue = (hue * 60 + 360) % 360;
    const saturation = range === 0 ? 0 : range / (1 - Math.abs(2 * lightness - 1));
    const s = Math.max(58, Math.min(88, saturation * 100));
    const l = Math.max(49, Math.min(64, lightness * 100));
    const hsl = (h, sat, light) => `hsl(${Math.round(h)} ${Math.round(sat)}% ${Math.round(light)}%)`;
    return { base: hsl(hue, s, l), shadow: hsl(hue + 7, s, l - 18), light: hsl(hue - 4, s - 10, l + 19) };
}

export function flatPaints(markup, colors) {
    return markup.replaceAll('url(#body)', colors.base).replaceAll('url(#food)', colors.base)
        .replaceAll('url(#contour)', colors.shadow).replaceAll('url(#leaf)', '#76d449');
}

// Give each main component a crisp shadow region, then redraw its outline.
// Explicitly painted details (seeds, bones, cut faces) keep their own simpler colors.
export function celShapes(markup, colors) {
    let piece = 0;
    const paintedGroups = [];
    return flatPaints(markup, colors).replace(/<\/?g\b[^>]*>|<(path|ellipse|circle|rect)\b[^>]*\/>/g, tag => {
        if (tag.startsWith('</g')) { paintedGroups.pop(); return tag; }
        if (/^<g\b/.test(tag)) { paintedGroups.push(/\b(fill|stroke)=/.test(tag)); return tag; }
        if (paintedGroups.some(Boolean) || /\b(fill|stroke)=/.test(tag)) return tag;
        const clip = `cel-piece-${piece++}`;
        return `<g><defs><clipPath id="${clip}">${tag}</clipPath></defs>`
            + tag.replace('/>', ` fill="${colors.base}" stroke="${ICON_OUTLINE}" stroke-width="6.5"/>`)
            + `<path d="M9 99C47 133 108 122 135 55L166 43V165H9Z" fill="${colors.shadow}" stroke="none" clip-path="url(#${clip})"/>`
            + tag.replace('/>', ` fill="none" stroke="${ICON_OUTLINE}" stroke-width="6.5"/>`) + '</g>';
    });
}

export function iconSvg(contents, definitions = '') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs>${definitions}</defs>`
        + `<g fill="none" stroke="${ICON_OUTLINE}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${contents}</g></svg>`;
}

export const svgSource = svg => `data:image/svg+xml,${encodeURIComponent(svg)}`;
