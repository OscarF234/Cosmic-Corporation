export const parkingLevels = [{ id: 'ground', name: 'Ground floor', unlocked: true }];

// Scenery and customers share these bays; future levels can supply their own bay set.
export function getParkingSpots(site, levelId = 'ground') {
    if (!parkingLevels.some(level => level.id === levelId && level.unlocked)) return [];
    const { parking, sidewalk, warehouse } = site;
    const entranceX = warehouse.x + warehouse.width / 2;
    const walkY = sidewalk.y + sidewalk.height - 6;
    const colors = [0x79b7df, 0xf29a85, 0xf0ce7a, 0x7dc7b1, 0xb3a1d4];
    const spots = [];
    const columnsPerSide = parking.columnsPerSide ?? Math.floor((parking.width / 2 - 44) / 44);
    for (let row = 0; row < 2; row++) {
        for (let column = 0; column < columnsPerSide * 2; column++) {
            const x = column < columnsPerSide ? entranceX - 28 - columnsPerSide * 44 + column * 44
                : entranceX + 28 + (column - columnsPerSide) * 44;
            const y = parking.y + (row === 0 ? 6 : parking.height - 46);
            const car = { x: x + 10, y: y + 4, color: colors[(column + row * 3) % colors.length] };
            const origin = { x: car.x - 6, y: car.y + 16 };
            const route = row === 0
                ? [origin, { x: origin.x, y: walkY }, { x: entranceX, y: walkY }]
                : [origin, { x: origin.x, y: parking.y + parking.height / 2 },
                    { x: entranceX, y: parking.y + parking.height / 2 }, { x: entranceX, y: walkY }];
            spots.push({ id: spots.length, levelId, x, y, width: 34, height: 40, row, car,
                center: { x: car.x + 8, y: car.y + 15 }, route });
        }
    }
    return spots;
}
