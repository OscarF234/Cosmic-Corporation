import { planets } from './data.js';
import { returnPreparations } from './campaign.js';
import { planetById, departmentById } from './data.js';

// Automatic rewards: no claim button, repeated click tasks, or timed chores.
export const quests = planets.flatMap((planet, index) => [
    { id: `${planet.id}:discovery`, planet: planet.id, kind: 'value', target: 10,
        title: `${planet.title}: discover your second product`, reward: { research: 2 } },
    { id: `${planet.id}:milestone`, planet: planet.id, kind: 'value', target: 50 + planet.milestoneOffset,
        title: `${planet.name}: reach the first major level milestone`, reward: { research: 3 } },
    { id: `${planet.id}:fleet`, planet: planet.id, kind: 'transport', target: 2,
        title: `${planet.name}: operate two independent ships`, reward: { permanentIncome: 1 } },
    { id: `${planet.id}:expansion`, planet: planet.id, kind: 'planet', target: 1,
        title: `Establish ${planet.name}`, reward: { research: index === 0 ? 0 : 2 } }
]).concat(Object.entries(returnPreparations).flatMap(([frontier,requirements])=>requirements.map(r=>({
    id:r.questId,planet:r.planet,kind:'return',target:r.level,afterPlanet:r.afterPlanet,
    frontier,product:r.product,
    title:`Return to ${planetById[r.planet].name}: discover ${departmentById[r.department].catalog.find(p=>p.id===r.product).name} (Lv ${r.level})`,
    reward:r.anchor?{permanentIncome:1}:{research:3}
}))),[
    { id: 'research:production', kind: 'research', research: 'production', title: 'Research Precision Assembly', reward: { research: 3 } },
    { id: 'research:curvature', kind: 'research', research: 'curvature', title: 'Open interstellar freight', reward: { permanentIncome: 2 } },
    { id: 'prestige:first', kind: 'prestige', target: 1, title: 'Begin a new galaxy charter', reward: { permanentIncome: 5 } }
]);

export function questMet(simulation, quest, upgrade) {
    if (quest.kind === 'research'||quest.kind === 'prestige') return false;
    if (quest.kind === 'prestige') return simulation.galaxy >= quest.target;
    if (quest.kind === 'return'&&!simulation.planets[quest.afterPlanet]?.owned) return false;
    const planet = simulation.planets[quest.planet];
    if (!planet?.owned) return false;
    if (quest.kind === 'planet') return true;
    const level=upgrade?.planetId===quest.planet&&upgrade.kind==='value'?upgrade.level
        :planet.departments[Object.keys(planet.departments)[0]].value;
    const fleet=upgrade?.planetId===quest.planet&&upgrade.kind==='transport'?upgrade.level:
        simulation.network?simulation.network.assigned(quest.planet).length:planet.transport;
    if (quest.kind === 'transport') return fleet >= quest.target;
    return level >= quest.target;
}
