// Developer-only candidate fitting. This adjusts price data in this process,
// never game progress or elapsed-time unlock gates. Copy reviewed coefficients
// into configuration only after inspecting independent strategy results.
import {writeFileSync} from 'node:fs';
import {DISCOVERY_PACING,discoveryTarget} from '../src/cosmic/discoveryPacing.js';
import {discoveryProbe} from './discovery-pacing.mjs';
const rounds=Number(process.argv[2]??3),results=[];
const out=process.argv.find(arg=>arg.startsWith('--out='))?.slice(6)??'DISCOVERY_CALIBRATION.json';
const campaign=process.argv.includes('--campaign');
const bands=process.argv.includes('--bands');
for(let round=0;round<rounds;round++) {
    const run=discoveryProbe({profile:'balanced',seconds:campaign?12*3600:3*86400,campaign,finishCollection:true});
    const anchors=DISCOVERY_PACING.levelCostAnchors;
    results.push({round,costAnchors:anchors.map(anchor=>[...anchor]),run});
    writeFileSync(out,JSON.stringify(results,null,2));
    console.log(JSON.stringify({round,seconds:run.seconds,gaps:run.products.map(p=>[p.number,p.gap])}));
    const adjustments=anchors.map(()=>[]);
    for(const product of run.products) {
        if(product.number<=(bands?10:3))continue; // preserve the physical opening shipment cadence
        const target=discoveryTarget(product.number);
        const desired=bands?Math.max(product.number<=20?120:600,Math.min(product.number<=20?300:1200,product.gap))
            :target.maximum===null?target.minimum:(target.minimum+target.maximum)/2;
        const index=product.number-1;
        const correction=Math.max(.5,Math.min(4,(desired/Math.max(1,product.gap))**(bands ? .5 : 1)));
        // Both interval endpoints influence its spending. Blend neighboring
        // corrections gently; never introduce a discovery-driven price reset.
        adjustments[index-1].push(Math.log(correction));
        adjustments[index].push(Math.log(correction));
    }
    for(let index=3;index<anchors.length;index++) {
        const changes=adjustments[index],adjustment=changes.length?changes.reduce((a,b)=>a+b,0)/changes.length*.5:0;
        const candidate=anchors[index][1]*Math.exp(adjustment);
        const [previousLevel,previousCost]=anchors[index-1],gap=anchors[index][0]-previousLevel;
        anchors[index][1]=Number(Math.max(previousCost*1.001,Math.min(previousCost*1.099**gap,candidate)).toPrecision(6));
    }
}
writeFileSync(out.replace(/\.json$/,'.anchors.json'),JSON.stringify(DISCOVERY_PACING.levelCostAnchors,null,2));
