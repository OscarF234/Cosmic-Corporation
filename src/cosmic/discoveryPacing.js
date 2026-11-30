// A continuous price curve, independent of the currently discovered product.
// Between anchors every level multiplies the previous unrounded price by a
// constant factor. Each segment compounds from the exact previous endpoint.
export const DISCOVERY_PACING=Object.freeze({
    postCollectionGrowth:1.001,
    // [level being upgraded, ordinary price before world/research factors]
    levelCostAnchors:[
        [1,2.5],[10,3.05],[25,3.6],[50,23.0483],[75,184.413],[100,1402.25],
        [150,8444.77],[200,62127.9],[250,358230],[300,1890750],
        [375,10474800],[450,59634700],[525,431965000],[600,1938230000],
        [675,5967650000],[750,18714400000],[825,63852000000],[900,208046000000],
        [975,965363000000],[1050,8988910000000],[1150,56033900000000],
        [1250,210555000000000],[1350,957908000000000],[1450,3558120000000000],
        [1550,11016200000000000],[1650,32006200000000000],[1750,91279300000000000],
        [1850,333463000000000000],[1950,1680550000000000000],[2050,12352900000000000000],
        [2150,59512100000000000000],[2250,183042000000000000000],[2350,719537000000000000000],
        [2450,2.87002e+21],[2550,8.64633e+21],[2700,2.80167e+22],[2850,9.91788e+22],
        [3000,3.69898e+23],[3150,1.52762e+24],[3300,5.68408e+24],[3450,3.25102e+25],
        [3600,2.33778e+26],[3750,1.10392e+27],[3900,4.15275e+27],[4050,1.58927e+28],
        [4200,6.18718e+28],[4350,2.48181e+29],[4500,9.62038e+29],[4650,3.77156e+30],[4800,2.08787e+31]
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
