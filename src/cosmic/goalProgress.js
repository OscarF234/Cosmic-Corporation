const clamp = value => Math.max(0,Math.min(1,Number.isFinite(value)?value:0));

// Read-only goal presentation. No purchases, bonuses or economy changes.
export function goalProgress(simulation, goal = simulation.nextGoal()) {
    const key=goal.id??[goal.kind,goal.planetId,goal.department,goal.targetLevel,goal.research].join(':');
    const planet=simulation.planets[goal.planetId];
    let fraction=0;
    if(Number.isFinite(goal.current)&&Number.isFinite(goal.total))fraction=goal.total>0?goal.current/goal.total:1;
    else if(goal.kind==='value')fraction=goal.fromLevel!==undefined?(planet?.departments[goal.department]?.value-goal.fromLevel)/(goal.targetLevel-goal.fromLevel):planet?.departments[goal.department]?.value/goal.targetLevel;
    else if(goal.kind==='fleet')fraction=simulation.network.assigned(goal.planetId).length/goal.targetLevel;
    else if(goal.kind==='transport')fraction=planet?.transport/goal.targetLevel;
    else if(goal.kind==='department')fraction=simulation.money/simulation.departmentOffer(goal.planetId,goal.department).cost;
    else if(goal.kind==='planet')fraction=simulation.money/simulation.planetOffer(goal.planetId).cost;
    else if(goal.kind==='research')fraction=simulation.money/(simulation.workshop.researchOffer(goal.research).cost??simulation.researchOffer(goal.research).cost);
    else fraction=1;
    return {...goal,key,text:goal.text,fraction:clamp(fraction)};
}
