// Use camera geometry so clicks also work immediately after a pan or zoom.
export function pointerToWorld(camera, pointer) {
    return {
        x: camera.scrollX + camera.width / 2 + (pointer.x - camera.x - camera.width / 2) / camera.zoom,
        y: camera.scrollY + camera.height / 2 + (pointer.y - camera.y - camera.height / 2) / camera.zoom
    };
}

export function fixtureAt(layout, point) {
    const contains = (rect, margin = 8) => point.x >= rect.x - margin
        && point.x <= rect.x + rect.width + margin && point.y >= rect.y - margin
        && point.y <= rect.y + rect.height + margin;
    const shelfIndex = (layout.shelves ?? [layout.shelf]).findIndex(shelf => contains(shelf)
        || contains(shelf.horizontal
            ? { x: shelf.x, y: shelf.y - 30, width: shelf.width, height: 30 }
            : { x: shelf.x - 15, y: shelf.y, width: 15, height: shelf.height }));
    if (shelfIndex >= 0) return shelfIndex === 0 ? 'apple' : 'meat';
    if (layout.cashiers.some(counter => contains(counter)
        || contains({ x: counter.x - 16, y: counter.y - 5, width: 16, height: 30 }))) return 'cashier';
    return null;
}

export function isFixtureClick(gesture, pointer) {
    return Boolean(gesture && !gesture.dragged && gesture.id === pointer.id
        && Math.hypot(pointer.x - gesture.downX, pointer.y - gesture.downY) <= (gesture.tolerance ?? 6));
}
