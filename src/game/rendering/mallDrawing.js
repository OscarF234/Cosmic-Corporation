import { projectWorld as p } from './mallProjection.js';

export const mallColors = {
    ink: 0x43556b, cream: 0xf6f5ed, teal: 0x16a67a, tealLight: 0x65d898, tealDark: 0x187b68,
    wood: 0xe4a244, woodLight: 0xffd66c, woodDark: 0xb97936,
    coral: 0xec5966, coralLight: 0xffa194, coralDark: 0xb73f57,
};

export function polygon(g, points, color, outline = true, alpha = 1) {
    g.fillStyle(color, alpha).fillPoints(points, true);
    if (outline) g.lineStyle(0.65, mallColors.ink, 0.2).strokePoints(points, true);
}

export function plane(g, x, y, w, d, z, color, outline = true) {
    polygon(g, [p(x, y, z), p(x + w, y, z), p(x + w, y + d, z), p(x, y + d, z)], color, outline);
}

export function box(g, x, y, w, d, h, top, front, side, base = 0) {
    const a = p(x, y, base + h), b = p(x + w, y, base + h);
    const f = p(x + w, y + d, base + h), e = p(x, y + d, base + h);
    polygon(g, [b, p(x + w, y, base), p(x + w, y + d, base), f], side);
    polygon(g, [e, f, p(x + w, y + d, base), p(x, y + d, base)], front);
    polygon(g, [a, b, f, e], top);
}

export function line(g, a, b, color, width = 1, alpha = 1) {
    g.lineStyle(width, color, alpha).lineBetween(a.x, a.y, b.x, b.y);
}
