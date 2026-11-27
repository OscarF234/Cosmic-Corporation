// One visible apple per inventory unit; empty slots stay empty until a stocker arrives.
export function drawShelfStock(container, shelf, stock, productId = 'apple', clear = true) {
    if (clear) container.removeAll(true);
    for (let index = 0; index < Math.min(14, stock); index++) {
        const column = Math.floor(index / 7);
        const row = index % 7;
        // Keep the same inventory slots as fixtures grow; fill both display trays.
        const across = shelf.horizontal ? shelf.width : shelf.height;
        const depth = shelf.horizontal ? shelf.height : shelf.width;
        const along = 9 + (row + 0.5) * (across - 22) / 7;
        const cross = 5 + (column + 0.5) * (depth - 12) / 2;
        const x = shelf.x + (shelf.horizontal ? along : cross);
        const y = shelf.y + (shelf.horizontal ? cross : along);
        const item = container.scene.add.image(x, y, `product-${productId}`).setDisplaySize(20, 20);
        container.add(item);
    }
}
