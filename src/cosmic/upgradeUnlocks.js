// Presentation-only discovery of upgrade controls. Seed on load so existing
// options never replay their celebration when opening a different planet.
function availableOptions(simulation) {
    const options=new Set();
    for(const [planetId,planet] of Object.entries(simulation.planets)) {
        if(!planet.owned)continue;
        if(simulation.logisticsVisible(planetId)) {
            options.add(`${planetId}:cargo`);
            if(planet.transport>=3||planet.engine>1)options.add(`${planetId}:engine`);
        }
        for(const [department,state] of Object.entries(planet.departments)) {
            if(state.owned&&state.value>=25)options.add(`${planetId}:${department}:bulk`);
        }
    }
    return options;
}

export class UpgradeUnlockTracker {
    constructor(simulation) { this.reset(simulation); }
    reset(simulation) { this.seen=availableOptions(simulation); }
    collect(simulation) {
        const unlocked=[];
        for(const key of availableOptions(simulation)) {
            if(this.seen.has(key))continue;
            this.seen.add(key);
            unlocked.push(key);
        }
        return unlocked;
    }
}
