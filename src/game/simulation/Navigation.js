const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const contains = (point, rect) => point.x > rect.x && point.x < rect.x + rect.width
    && point.y > rect.y && point.y < rect.y + rect.height;
const expand = (rect, padding) => ({ x: rect.x - padding, y: rect.y - padding,
    width: rect.width + padding * 2, height: rect.height + padding * 2 });

// Test a straight walking segment against a rectangle using its entry/exit times.
function crossesRect(from, to, rect) {
    let entry = 0, exit = 1;
    for (const [axis, size] of [['x', 'width'], ['y', 'height']]) {
        const delta = to[axis] - from[axis];
        if (Math.abs(delta) < 0.00001) {
            if (from[axis] <= rect[axis] || from[axis] >= rect[axis] + rect[size]) return false;
        } else {
            const first = (rect[axis] - from[axis]) / delta;
            const second = (rect[axis] + rect[size] - from[axis]) / delta;
            entry = Math.max(entry, Math.min(first, second));
            exit = Math.min(exit, Math.max(first, second));
            if (entry >= exit) return false;
        }
    }
    return entry < exit;
}

// A small visibility graph: walk directly when possible, otherwise around obstacle corners.
// This is plain JavaScript and needs no tile grid or pathfinding dependency.
export class Navigation {
    constructor(bounds, obstacles, padding = 6) {
        this.bounds = expand(bounds, -3);
        this.padding = padding;
        this.rawObstacles = obstacles;
        this.obstacles = obstacles.map(rect => expand(rect, padding));
    }

    inside(point) { return contains(point, this.bounds); }

    canWalk(from, to, extra = []) {
        return this.inside(from) && this.inside(to)
            && ![...this.obstacles, ...extra.map(rect => expand(rect, this.padding))]
                .some(rect => crossesRect(from, to, rect));
    }

    blockedBy(from, to, extra) {
        return extra.some(rect => crossesRect(from, to, expand(rect, this.padding)));
    }

    canStep(from, to) {
        return !this.rawObstacles.some(rect => crossesRect(from, to, expand(rect, 2.5)));
    }

    findPath(from, to, extra = []) {
        // Rounded corners can enter the generous planning margin. Replan using
        // the same physical clearance as canStep, so a doorway never traps them.
        const obstacles = [...this.rawObstacles, ...extra].map(rect => {
            const padded = expand(rect, this.padding);
            return contains(from, padded) ? expand(rect, 2.5) : padded;
        });
        const clear = (a, b) => !obstacles.some(rect => crossesRect(a, b, rect));
        if (!this.inside(from) || !this.inside(to)) return null;
        if (clear(from, to)) return [{ x: to.x, y: to.y }];
        const nodes = [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];
        for (const rect of obstacles) {
            for (const x of [rect.x - 0.1, rect.x + rect.width + 0.1]) {
                for (const y of [rect.y - 0.1, rect.y + rect.height + 0.1]) {
                    const point = { x, y };
                    if (this.inside(point) && !obstacles.some(other => contains(point, other))) nodes.push(point);
                }
            }
        }
        const costs = nodes.map(() => Infinity), previous = nodes.map(() => -1), visited = new Set();
        costs[0] = 0;
        // A* uses straight-line distance to avoid exploring every corner of the
        // other shop when a queue changes. The heuristic preserves shortest paths.
        while (visited.size < nodes.length) {
            let current = -1;
            for (let index = 0; index < nodes.length; index++) {
                if (!visited.has(index) && (current < 0 || costs[index] + distance(nodes[index], to)
                    < costs[current] + distance(nodes[current], to))) current = index;
            }
            if (current < 0 || !Number.isFinite(costs[current])) return null;
            if (current === 1) break;
            visited.add(current);
            for (let next = 0; next < nodes.length; next++) {
                if (visited.has(next)) continue;
                const cost = costs[current] + distance(nodes[current], nodes[next]);
                if (cost < costs[next] && clear(nodes[current], nodes[next])) { costs[next] = cost; previous[next] = current; }
            }
        }
        const path = [];
        for (let index = 1; index !== 0; index = previous[index]) {
            if (index < 0) return null;
            path.unshift(nodes[index]);
        }
        return path;
    }
}

export function createWarehouseNavigation(layout, world, staff = false) {
    const obstacles = [...layout.walls, ...(layout.shelves ?? [layout.shelf]), ...layout.cashiers,
        ...(layout.decorations ?? [])];
    if (layout.lockedDoor && layout.shelves.length < 2) obstacles.push(layout.lockedDoor);
    if (staff) {
        obstacles.push(...layout.storageCrates);
    } else obstacles.push(...(layout.storageRooms ?? [layout.rooms.storage]));
    const worldRect = rect => ({ ...rect, ...world(rect.x, rect.y) });
    return new Navigation(worldRect(layout.floor), obstacles.map(worldRect));
}
