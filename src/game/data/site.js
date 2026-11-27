// Ordinary floor coordinates; the mall and parking share one angled projection.
export const site = {
    width: 1360,
    height: 1020,
    warehouse: { x: 280, y: 140, width: 820, height: 460 },
    sidewalk: { x: 280, y: 600, width: 820, height: 26 },
    // Retain 24 parking reservations so advertising and busy saves keep working.
    parking: { x: 280, y: 646, width: 820, height: 200, columnsPerSide: 6 },
    driveway: { x: 1148, width: 64 },
    road: { y: 878, height: 64 },
    view: { x: 268, y: 130, width: 850, height: 734 }
};
