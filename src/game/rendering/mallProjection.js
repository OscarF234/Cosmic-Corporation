// Same parallel axes as Market Hall. The simulation never sees this transform.
const X_AXIS = 0.866, Y_AXIS = 0.46;
export function projectWorld(x, y, height = 0) {
    return { x: 1000 + (x - y) * X_AXIS, y: 60 + (x + y) * Y_AXIS - height };
}

export function unprojectWorld(point, height = 0) {
    const difference = (point.x - 1000) / X_AXIS;
    const sum = (point.y - 60 + height) / Y_AXIS;
    return { x: (sum + difference) / 2, y: (sum - difference) / 2 };
}

export function projectedBounds(rect, height = 80) {
    const points = [projectWorld(rect.x, rect.y), projectWorld(rect.x + rect.width, rect.y),
        projectWorld(rect.x, rect.y + rect.height), projectWorld(rect.x + rect.width, rect.y + rect.height)];
    const x = Math.min(...points.map(point => point.x)) - 18;
    const y = Math.min(...points.map(point => point.y)) - height - 10;
    return { x, y, width: Math.max(...points.map(point => point.x)) - x + 18,
        height: Math.max(...points.map(point => point.y)) - y + 18 };
}

export function fixturePolygon(rect, height) {
    const { x, y, width: w, height: d } = rect;
    return [projectWorld(x, y, height), projectWorld(x + w, y, height),
        projectWorld(x + w, y), projectWorld(x + w, y + d),
        projectWorld(x, y + d), projectWorld(x, y + d, height)];
}

export function polygonContains(point, polygon) {
    let sign = 0;
    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length];
        const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
        if (Math.abs(cross) < 0.001) continue;
        if (sign && Math.sign(cross) !== sign) return false;
        sign = Math.sign(cross);
    }
    return true;
}

// A long fixture's center is not a reliable depth for someone beside its edge.
// Use the ground footprint to keep nearby people on the correct side of it.
export function personDrawDepth(person, fixtures = []) {
    const at = projectWorld(person.x, person.y);
    let front = -Infinity, back = Infinity;
    for (const fixture of fixtures) {
        const { rect, height } = fixture;
        const hull = fixturePolygon(rect, height);
        const left = Math.min(...hull.map(point => point.x));
        const right = Math.max(...hull.map(point => point.x));
        const top = Math.min(...hull.map(point => point.y));
        const bottom = Math.max(...hull.map(point => point.y));
        // Only constrain objects whose illustrations can actually overlap.
        if (at.x + 11 < left || at.x - 11 > right || at.y + 3 < top || at.y - 34 > bottom) continue;
        const depth = projectWorld(rect.x + rect.width / 2, rect.y + rect.height).y;
        if (person.x >= rect.x + rect.width || person.y >= rect.y + rect.height) {
            front = Math.max(front, depth + 0.1);
        } else if (person.x <= rect.x || person.y <= rect.y) {
            back = Math.min(back, depth - 0.1);
        }
    }
    return Math.max(front, Math.min(at.y, back));
}
