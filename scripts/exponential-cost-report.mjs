import {readFileSync,writeFileSync} from 'node:fs';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {DISCOVERY_PACING,discoveryTarget} from '../src/cosmic/discoveryPacing.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {PACKAGING} from '../src/cosmic/packaging.js';
import {BOOST_CONFIG} from '../src/cosmic/boosts.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const policies=read('EXPONENTIAL_COST_RESULTS.json');
const balanced=policies.find(r=>r.profile==='balanced');
const campaign=read('EXPONENTIAL_COST_CAMPAIGN.json')[0];
const casual=read('EXPONENTIAL_COST_IDLE_CAMPAIGN.json')[0];
const idle=read('EXPONENTIAL_COST_IDLE_RETURN.json');
const previous=read('DISCOVERY_REVISION_CAMPAIGN.json')[0];
const expected=JSON.stringify({economy:ECONOMY,pacing:DISCOVERY_PACING,packaging:PACKAGING,boosts:BOOST_CONFIG});
for(const run of [...policies,campaign,casual])if(JSON.stringify(run.configuration)!==expected)throw Error('Stale cost simulation data');
const time=seconds=>{
    if(seconds===undefined)return 'not reached';let rest=Math.round(Math.abs(seconds));const parts=[];
    for(const [name,size] of [['d',86400],['h',3600],['m',60],['s',1]]){const n=Math.floor(rest/size);rest%=size;if(n)parts.push(`${n}${name}`);}
    return parts.slice(0,3).join(' ')||'0s';
};
const product=(run,n)=>run.products.find(p=>p.number===n);
const sim=new CosmicSimulation();
const samples=[1,8,9,10,11,24,25,26,28,30,40,49,50,51,74,75,99,100,299,300,999,1000,4799,4800,4801,9999];
const later=campaign.products.filter(p=>p.number>=21).map(p=>p.gap).sort((a,b)=>a-b);
const lateOutside=campaign.products.filter(p=>p.number>=21&&(p.gap<570||p.gap>1230));
const lines=[
    '# Continuous exponential upgrade costs',
    '',
    'Measured candidate, 30 November 2026. This supersedes the previous per-discovery price coefficients. Discovery requirements and income rewards are unchanged.',
    '',
    '## What changed',
    '',
    'The old recurring price was recalculated from the current product, a separately fitted coefficient and milestone rewards. Its first transition went from $3 levels to $1 levels, then $7 at Orange. Those resets are removed. Product Level now follows one continuous, increasing price curve. A discovery or milestone changes income without resetting or multiplying the quoted cost.',
    '',
    'The configurable curve is exponential within each interval. Between anchors `(a, A)` and `(b, B)`, the ordinary price is `A × (B / A)^((level − a) / (b − a))`. Every level in that interval compounds by the same factor. Adjacent intervals share exactly the same endpoint price; later stages use gentler percentage growth so the larger discovery level gaps remain playable. Beyond the final anchor the curve continues at ×1.001 per level.',
    '',
    'The game applies the world factor, industry investment factor and existing research discount, then rounds each individual level cost upward. Integer rounding can leave consecutive small prices equal, but they do not fall or jump merely because a product unlocks. An explicitly purchased research discount can still reduce prices as intended.',
    '',
    'Bulk and MAX quotes sum those exact individual prices. Click/hold uses the same quote and purchase method. Existing funds, levels, discoveries, paid logistics, research and boosts are retained. Stock and outbound cargo keep their saved value. The save schema and offline shipping mechanics are unchanged.',
    '',
    'Hearthwyn still requires Verdara level 300 and $15M. Packaging & Shipping keeps its ten deliberately spaced investments and its existing production/fleet/capacity/speed benefits; its normal sequence was also checked for increasing costs. No artwork, UI layout, effects, animations, camera or sound changed.',
    '',
    '## Actual Verdara quotes',
    '',
    '| Current level | Cost of the next level |',
    '|---|---:|',
    ...samples.map(level=>`| ${level} | ${economyMoney(sim.upgradeCost('venus','fruit','level',level))} |`),
    '',
    '## Measured progression',
    '',
    'The simulation spends only actual cargo-delivery receipts, purchases every level at its actual rounded cost, and includes real production, loading, outbound delivery and return trips. Baselines use no temporary boosts or prestige. The four spending policies cover levels, saving for logistics at their configured anchors, balanced development, and casual five-minute check-ins. Corporation runs allocate shared income across owned worlds.',
    '',
    '| Product | Target gap | Previous corporate gap | New corporate gap | New elapsed | Isolated balanced gap |',
    '|---|---:|---:|---:|---:|---:|',
    ...Array.from({length:49},(_,i)=>{
        const n=i+2,t=discoveryTarget(n),p=product(campaign,n);
        return `| ${n}. ${p?.name??product(balanced,n)?.name} | ${t.minimum===t.maximum?time(t.minimum):`${time(t.minimum)}–${time(t.maximum)}`} | ${time(product(previous,n)?.gap)} | ${time(p?.gap)} | ${time(p?.second)} | ${time(product(balanced,n)?.gap)} |`;
    }),
    '',
    `The median measured later Verdara gap is ${time(later[Math.floor(later.length/2)])}. Gaps outside the requested 10–20 minute band with 30 seconds of diagnostic tolerance: ${lateOutside.map(p=>`Product ${p.number}: ${time(p.gap)}`).join('; ')||'none'}. These are disclosed differences, not hidden timers. Later exact targets remain experimental.`,
    '',
    'Orange can take longer than before because its levels no longer drop to $1 after Banana. This is a deliberate consequence of the requested steadily rising prices. The exact introductory differences appear above. No automatic unlocks, free levels or fictitious income compensate for that change.',
    '',
    '| Policy / scenario | Product 10 elapsed | Product 20 elapsed | Product 50 elapsed | Median purchase gap | Longest purchase gap |',
    '|---|---:|---:|---:|---:|---:|',
    ...[...policies,campaign,casual].map(r=>`| ${r.campaign?'Corporation ':''}${r.profile} | ${[10,20,50].map(n=>time(product(r,n)?.second)).join(' | ')} | ${time(r.purchaseGapMedian)} | ${time(r.longestPurchaseGap)} |`),
    '',
    '## Expansion and logistics',
    '',
    '| Planet | Balanced unlock | Casual unlock |',
    '|---|---:|---:|',
    ...planets.map((p,i)=>`| ${p.name} | ${i?time(campaign.expansions.find(e=>e.planet===p.id)?.second):'start'} | ${i?time(casual.expansions.find(e=>e.planet===p.id)?.second):'start'} |`),
    '',
    '| Verdara packaging milestone | Balanced corporation purchase |',
    '|---|---:|',
    ...Array.from({length:10},(_,i)=>`| ${i+1} | ${time(campaign.packaging.find(p=>p.planet==='venus'&&p.level===i+1)?.second)} |`),
    '',
    `The corporation has ${campaign.final.planets} owned production planets after ${time(campaign.seconds)}. Its busiest minute contains ${campaign.corporateCadence.busiestMinute} discoveries across all planets. New-world catch-up bursts remain possible because the shared wallet can fund earlier products. Level-only players are slower when they omit logistics; casual visits deliberately batch purchases. The twelve-hour campaign does not validate every later world or repeated prestige.`,
    '',
    '## Offline and verification',
    '',
    `An actually developed Product-20 factory earns ${economyMoney(idle.earned)} over eight hours away, enough for ${idle.availableLevels} further levels under the new prices. Reloading the checkpoint grants ${economyMoney(idle.duplicatePayout)} extra. No levels are purchased automatically.`,
    '',
    'Regression coverage checks every ordinary level quote on all thirty planets through level 10,000 for finite, nondecreasing prices; checks constant exponential ratios and continuous endpoints; verifies exact rounded bulk/MAX payments; and preserves saved state, cargo and paid logistics. The regular suite also covers holding, actual deliveries, discovery rewards, prestige, additive boosts and offline equivalence.',
    '',
    'Configuration: `src/cosmic/discoveryPacing.js` contains the price anchors and final growth rate; `src/cosmic/economyConfig.js` contains world/industry/research scaling; `src/cosmic/packaging.js` contains logistics investments. `scripts/calibrate-discovery.mjs` now fits continuous anchors while preserving their increasing order; it cannot restore the old per-product price resets.',
    '',
    'Reproduce:',
    '',
    '```powershell',
    'node scripts/discovery-pacing.mjs 168 --out=EXPONENTIAL_COST_RESULTS.json',
    'node scripts/discovery-pacing.mjs 12 --profile=balanced --campaign --out=EXPONENTIAL_COST_CAMPAIGN.json',
    'node scripts/discovery-pacing.mjs 12 --profile=casual --campaign --out=EXPONENTIAL_COST_IDLE_CAMPAIGN.json',
    'node scripts/discovery-idle-return.mjs --out=EXPONENTIAL_COST_IDLE_RETURN.json',
    'node scripts/exponential-cost-report.mjs',
    'npm test',
    'npm run build-nolog',
    '```',
    ''
];
writeFileSync('DISCOVERY_PACING_REPORT.md',lines.join('\n'));
const csvValue=value=>`"${String(value??'').replaceAll('"','""')}"`;
const rows=Array.from({length:49},(_,i)=>{
    const n=i+2,t=discoveryTarget(n),p=product(campaign,n),desired=(t.minimum+t.maximum)/2;
    return [n,p?.name??product(balanced,n)?.name,t.minimum,t.maximum,p?.gap,p?p.gap-desired:undefined,p?.second,
        ...policies.map(r=>product(r,n)?.gap),product(casual,n)?.gap];
});
writeFileSync('DISCOVERY_PACING_COMPARISON.csv',[
    ['product','name','target_min_seconds','target_max_seconds','corporation_gap_seconds','difference_seconds','corporation_elapsed_seconds',...policies.map(r=>`${r.profile}_gap_seconds`),'casual_corporation_gap_seconds'],...rows
].map(row=>row.map(csvValue).join(',')).join('\n')+'\n');
console.log(`Wrote continuous-cost report and ${rows.length} product comparisons.`);
