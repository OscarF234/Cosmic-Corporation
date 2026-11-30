// A continuous price curve, independent of the currently discovered product.
// Between anchors every level multiplies the previous unrounded price by a
// constant factor. Each segment compounds from the exact previous endpoint.
export const DISCOVERY_PACING=Object.freeze({
    postCollectionGrowth:1.001,
    // [level being upgraded, ordinary price before world/research factors]
    levelCostAnchors:[
        [1,2.5],[10,3.05],[25,6.40995],[50,77.4804],
        [75,1910.44],[100,50614.3],[150,1303420],[200,45553500],
        [250,1509490000],[300,49592700000],[375,1858560000000],[450,80083400000000],
        [525,4610760000000000],[600,198500000000000000],[675,6028680000000000000],[750,190071000000000000000],
        [825,7.02616e+21],[900,2.66549e+23],[975,1.43156e+25],[1050,1.59512e+27],
        [1150,1.44101e+29],[1250,8.13759e+30],[1350,5.26834e+32],[1450,3.18423e+34],
        [1550,1.62155e+36],[1650,8.01541e+37],[1750,4.01906e+39],[1850,2.57799e+41],
        [1950,2.37795e+43],[2050,3.29158e+45],[2150,3.42349e+47],[2250,2.30693e+49],
        [2350,1.86374e+51],[2450,1.67346e+53],[2550,1.19874e+55],[2700,8.93427e+56],
        [2850,7.62415e+58],[3000,7.05305e+60],[3150,7.36501e+62],[3300,7.32053e+64],
        [3450,1.06438e+67],[3600,2.08844e+69],[3750,2.93492e+71],[3900,3.2476e+73],
        [4050,3.65317e+75],[4200,4.30606e+77],[4350,5.32449e+79],[4500,6.5531e+81],
        [4650,8.27378e+83],[4800,1.45172e+86]
    ]
});

export function levelInvestmentCost(level) {
    const anchors=DISCOVERY_PACING.levelCostAnchors,last=anchors.at(-1),value=Math.max(1,level);
    if(value>=last[0])return last[1]*DISCOVERY_PACING.postCollectionGrowth**(value-last[0]);
    let low=0,high=anchors.length-1;
    while(low+1<high) {
        const middle=(low+high)>>1;
        if(anchors[middle][0]<=value)low=middle;else high=middle;
    }
    const [startLevel,startCost]=anchors[low],[endLevel,endCost]=anchors[high];
    if(value===startLevel)return startCost;
    return startCost*(endCost/startCost)**((value-startLevel)/(endLevel-startLevel));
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
