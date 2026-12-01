const clamp = value => Math.max(0,Math.min(1,Number.isFinite(value)?value:0));

// Read-only goal presentation. No purchases, bonuses or economy changes.
export function goalProgress(simulation, goal = simulation.nextGoal()) {
    const key=[goal.kind,goal.planetId,goal.department,goal.targetLevel,goal.research].join(':');
    const planet=simulation.planets[goal.planetId];
    let fraction=0;
    if(goal.kind==='value')fraction=planet?.departments[goal.department]?.value/goal.targetLevel;
    else if(goal.kind==='transport')fraction=planet?.transport/goal.targetLevel;
    else if(goal.kind==='department')fraction=simulation.money/simulation.departmentOffer(goal.planetId,goal.department).cost;
    else if(goal.kind==='planet')fraction=simulation.money/simulation.planetOffer(goal.planetId).cost;
    else if(goal.kind==='research')fraction=simulation.money/(simulation.workshop.researchOffer(goal.research).cost??simulation.researchOffer(goal.research).cost);
    else fraction=1;
    return {key,text:goal.text,fraction:clamp(fraction)};
}
