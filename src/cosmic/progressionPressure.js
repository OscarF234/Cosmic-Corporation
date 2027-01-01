// Fixed investment budgets at normal, unboosted export rates. Interpolation
// keeps prices smooth while the introduction gives way to longer idle goals.
export const PROGRESSION_PRESSURE=Object.freeze({
    levelSeconds:[[1,70],[250,70],[500,240],[800,420],[1250,600],[2000,720],[4800,900],[10000,1200]],
    researchSeconds:[[500,120],[750,180],[1000,240],[1500,300],[3000,450],[10000,600]]
});
export function progressionBudget(anchors,level){
    if(level<=anchors[0][0])return anchors[0][1];
    for(let i=1;i<anchors.length;i++){
        const [b,y]=anchors[i],[a,x]=anchors[i-1];
        if(level<=b)return x+(y-x)*(level-a)/(b-a);
    }
    return anchors.at(-1)[1];
}
export const levelInvestmentSeconds=level=>progressionBudget(PROGRESSION_PRESSURE.levelSeconds,level);
export const recipeResearchSeconds=level=>progressionBudget(PROGRESSION_PRESSURE.researchSeconds,level);
