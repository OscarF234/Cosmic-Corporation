import { networkRegions } from '../data/businessNetwork.js';

// Dijkstra over infrastructure, never over individual physical cargo entities.
export function cheapestPath(from, to, routes, edgeCost, available = () => true) {
    const distance = new Map([[from, 0]]), paths = new Map([[from, []]]), visited = new Set();
    while (true) {
        const next = [...distance.keys()].filter(id => !visited.has(id)).sort((a,b) => distance.get(a) - distance.get(b) || a.localeCompare(b))[0];
        if (!next) return null;
        if (next === to) return paths.get(next);
        visited.add(next);
        for (const route of routes) {
            if (route.paused || !available(route) || (route.from !== next && route.to !== next)) continue;
            const other = route.from === next ? route.to : route.from;
            const cost = edgeCost(route);
            if (!Number.isFinite(cost) || cost < 0) continue;
            const candidate = distance.get(next) + cost;
            if (candidate < (distance.get(other) ?? Infinity)) {
                distance.set(other, candidate); paths.set(other, [...paths.get(next), route]);
            }
        }
    }
}

export function semanticLevel(zoom) { return zoom >= 1.05 ? 'locations' : zoom >= .48 ? 'regions' : zoom >= .22 ? 'planets' : 'systems'; }
// Cluster membership is derived from the same nodes. No parallel economy or
// copied location graph is created when changing visual scale.
export function aggregateNetwork(nodes, routes, level) {
    const key = node => level === 'locations' ? node.id : level === 'regions' ? (node.kind==='factory'?node.id:`region:${node.region}`) : level === 'planets' ? `system:${node.system}` : `cluster:${node.cluster??node.system}`;
    const groups = new Map(), lookup = new Map();
    for (const node of nodes) {
        const id = key(node); lookup.set(node.id, id);
        if (!groups.has(id)) groups.set(id, { id, members: [], name: node.name, kind: node.kind, x: 0, y: 0 });
        groups.get(id).members.push(node);
    }
    for (const group of groups.values()) {
        const first = group.members[0];
        group.x = group.members.reduce((sum,n) => sum+n.x,0)/group.members.length;
        group.y = group.members.reduce((sum,n) => sum+n.y,0)/group.members.length;
        if (level === 'regions' && first.kind!=='factory') { const region = networkRegions.find(r => r.id === first.region); Object.assign(group, { name: region?.name ?? first.region, x: region?.x ?? group.x, y: region?.y ?? group.y, kind: 'region' }); }
        if (level === 'planets') Object.assign(group, { name: first.system==='lumen-reach'?'Lumen Reach':first.system,kind:'system' });
        if (level === 'systems') Object.assign(group, { name: 'Dawn Reach',kind:'system' });
    }
    const edges = new Map();
    for (const route of routes) {
        const a = lookup.get(route.from), b = lookup.get(route.to);
        if (!a || !b || a === b) continue;
        const id = [a,b].sort().join('|');
        if (!edges.has(id)) edges.set(id, { id, from: a, to: b, routes: [], capacity: 0 });
        const edge = edges.get(id); edge.routes.push(route); edge.capacity += route.capacity;
    }
    return { nodes: [...groups.values()], edges: [...edges.values()] };
}
