// Presentation only: orbital motion never changes production or travel times.
const TAU = Math.PI * 2;
export const ORBIT_FLATTENING = .87;

export function createOrbits(planets, headquarters) {
    const counts = new Map();
    return new Map(planets.map(planet => {
        const index = counts.get(planet.system) ?? 0;
        counts.set(planet.system, index + 1);
        return [planet.id, {
            radius: 220 + index * 185,
            flattening: ORBIT_FLATTENING,
            phase: Math.atan2((planet.y - headquarters.y) / ORBIT_FLATTENING, planet.x - headquarters.x),
            speed: TAU / (300 + index * 180)
        }];
    }));
}

export function orbitPosition(orbit, seconds, headquarters) {
    const angle = orbit.phase + seconds * orbit.speed;
    return {
        x: headquarters.x + Math.cos(angle) * orbit.radius,
        y: headquarters.y + Math.sin(angle) * orbit.radius * orbit.flattening
    };
}

export function orbitBounds(planets, orbits, headquarters) {
    let x = headquarters.radius * 1.4, y = x;
    for (const planet of planets) {
        const orbit = orbits.get(planet.id);
        // Include the whole texture, not just its opaque surface.
        x = Math.max(x, orbit.radius + planet.radius * 1.4 + 12);
        y = Math.max(y, orbit.radius * orbit.flattening + planet.radius * 1.4 + 12);
    }
    return {x: headquarters.x - x, y: headquarters.y - y, width: x * 2, height: y * 2};
}

export function cargoPoint(source, destination, progress) {
    const t = Math.max(0, Math.min(1, progress));
    const at = t * t * (3 - 2 * t);
    const dx = destination.x - source.x, dy = destination.y - source.y;
    return {
        x: source.x + dx * at,
        y: source.y + dy * at - Math.sin(Math.PI * at) * 35,
        angle: Math.atan2(dy - Math.cos(Math.PI * at) * Math.PI * 35, dx)
    };
}

// Use the simulation's current leg, including the empty trip home.
// Loading ships stay docked; visual movement never schedules a delivery.
export function cargoFlightPoint(planet, headquarters, ship, seconds) {
    if (ship.state !== 'outbound' && ship.state !== 'returning') return null;
    const progress = (seconds - ship.departedAt) / Math.max(1, ship.arrivesAt - ship.departedAt);
    return ship.state === 'returning'
        ? cargoPoint(headquarters, planet, progress)
        : cargoPoint(planet, headquarters, progress);
}
