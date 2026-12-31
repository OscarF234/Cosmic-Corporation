// A continuous price curve, independent of the currently discovered product.
// Between anchors every level multiplies the previous unrounded price by a
// constant factor. Each segment compounds from the exact previous endpoint.
export const DISCOVERY_PACING=Object.freeze({
    postCollectionGrowth:1.001,
    // [level being upgraded, ordinary price before world/research factors]
    levelCostAnchors:[
        [1,2.5],[10,3.05],[25,6.37138],[50,41.0844],
        [75,415.067],[100,2986.13],[150,17683],[200,114703],
        [250,577989],[300,2546810],[375,11665300],[450,53314900],
        [525,308730000],[600,1004250000],[675,2279230000],[750,5338340000],
        [825,12927700000],[900,29928800000],[975,112977000000],[1050,904230000000],
        [1150,4281200000000],[1250,11743000000000],[1350,39023400000000],[1450,99973500000000],
        [1550,229013000000000],[1650,496257000000000],[1750,1025160000000000],[1850,2713150000000000],
        [1950,9884950000000000],[2050,52461500000000000],[2150,171321000000000000],[2250,352606000000000000],
        [2350,1012580000000000000],[2450,3003990000000000000],[2550,5601770000000000000],[2700,11755000000000000000],
        [2850,30030800000000000000],[3000,79030600000000000000],[3150,243088000000000000000],[3300,545725000000000000000],
        [3450,2.19342e+21],[3600,1.31408e+22],[3750,4.09606e+22],[3900,1.01742e+23],
        [4050,2.69718e+23],[4200,7.04819e+23],[4350,1.97239e+24],[4500,5.7993e+24],
        [4650,1.47774e+25],[4800,5.06675e+25]
    ]
});

// Keep the fast introduction, then gradually increase the investment between
// discoveries. Values are interpolated; no price resets or timed unlocks.
export const PACING_REFINEMENT={enabled:true,anchors:[[1,1],[75,1],[300,1.1],[1000,1.18],[4800,1.25]]};
export function pacingPremium(level){
    if(!PACING_REFINEMENT.enabled)return 1;
    const anchors=PACING_REFINEMENT.anchors;
    for(let i=1;i<anchors.length;i++)if(level<=anchors[i][0]){
        const [a,x]=anchors[i-1],[b,y]=anchors[i];return x+(y-x)*Math.max(0,level-a)/(b-a);
    }
    return anchors.at(-1)[1];
}

export function levelInvestmentCost(level) {
    const anchors=DISCOVERY_PACING.levelCostAnchors,last=anchors.at(-1),value=Math.max(1,level);
    if(value>=last[0])return last[1]*DISCOVERY_PACING.postCollectionGrowth**(value-last[0])*pacingPremium(value);
    let low=0,high=anchors.length-1;
    while(low+1<high) {
        const middle=(low+high)>>1;
        if(anchors[middle][0]<=value)low=middle;else high=middle;
    }
    const [startLevel,startCost]=anchors[low],[endLevel,endCost]=anchors[high];
    if(value===startLevel)return startCost*pacingPremium(value);
    return startCost*(endCost/startCost)**((value-startLevel)/(endLevel-startLevel))*pacingPremium(value);
}

// Diagnostic targets only. The simulation never reads these to grant progress.
export function discoveryTarget(number) {
    if(number===2||number===3)return {minimum:15,maximum:15};
    if(number===4||number===5)return {minimum:30,maximum:30};
    if(number<=10)return {minimum:40,maximum:60};
    if(number<=20){const gap=120+(number-11)*20;return {minimum:gap,maximum:gap};}
    // Later discoveries transition from ten toward twenty minutes. Diagnostics
    // only: actual costs are calibrated against earned shipping receipts.
    const gap=600+(number-21)*600/29;
    return {minimum:gap,maximum:gap};
}
