import { freshPlanet } from '../../src/cosmic/simulation.js';
import { planetById } from '../../src/cosmic/data.js';

// Seed ownership for tests of shipping/research rather than replaying a campaign.
// Campaign gates and real purchases have their own behavioral tests.
export function ownWorld(simulation, id) {
    if (!simulation.planets[id].owned) {
        simulation.planets[id] = freshPlanet(planetById[id], true);
        simulation.planets[id].nextDispatch = simulation.elapsed + 4;
        simulation.ensureShips(id);
        const first = planetById[id].departments[0];
        simulation.remember(first, simulation.product(id, first).id);
    }
    return true;
}

export function ownDepartment(simulation, id, department) {
    ownWorld(simulation, id);
    simulation.planets[id].departments[department].owned = true;
    simulation.remember(department, simulation.product(id, department).id);
    return true;
}
