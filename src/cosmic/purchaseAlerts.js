import { planets, research } from './data.js';
import { mapPlanetRevealed } from './mapProgression.js';

// Use actual quotes and prerequisites, never cash alone. Aggregate once per UI
// refresh so map badges and department selectors point to the same purchases.
export function purchaseAlerts(simulation) {
    const result = { planets: {}, research: research.some(tech => simulation.researchOffer(tech.id).canBuy) };
    for (const planet of planets) {
        const state = simulation.planets[planet.id];
        const entry = result.planets[planet.id] = { any: false, unlock: false, departments: {} };
        if (!mapPlanetRevealed(simulation, planet.id)) continue;
        if (!state.owned) {
            entry.any = entry.unlock = simulation.planetOffer(planet.id).canBuy;
            continue;
        }
        for (const [id, department] of Object.entries(state.departments)) {
            const available = simulation.departmentVisible(planet.id, id) && (department.owned
                ? ['value', 'speed'].some(kind => simulation.quote(planet.id, id, kind, 1).canBuy)
                : simulation.departmentOffer(planet.id, id).canBuy);
            entry.departments[id] = available;
            entry.any ||= available;
        }
        if (simulation.logisticsVisible(planet.id)) {
            entry.any ||= simulation.quote(planet.id, null, 'transport', 1).canBuy;
            if (state.transport >= 3 || state.engine > 1) entry.any ||= simulation.quote(planet.id, null, 'engine', 1).canBuy;
        }
    }
    return result;
}

export function markAffordable(button, available) {
    button.dataset.affordable = available ? 'true' : 'false';
    button.setAttribute('aria-description', available ? 'Available to buy' : '');
}
