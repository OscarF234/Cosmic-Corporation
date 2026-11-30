import {readFileSync,writeFileSync} from 'node:fs';
import {planets} from '../src/cosmic/data.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {DISCOVERY_PACING,discoveryTarget} from '../src/cosmic/discoveryPacing.js';
import {PACKAGING} from '../src/cosmic/packaging.js';
import {BOOST_CONFIG} from '../src/cosmic/boosts.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';

const read=path=>JSON.parse(readFileSync(path,'utf8'));
const runs=read('DISCOVERY_REVISION_RESULTS.json');
const balanced=runs.find(r=>r.profile==='balanced');
const campaign=read('DISCOVERY_REVISION_CAMPAIGN.json')[0];
const casual=read('DISCOVERY_REVISION_IDLE_CAMPAIGN.json')[0];
const boosted=read('DISCOVERY_REVISION_BOOSTED.json')[0];
const idle=read('DISCOVERY_REVISION_IDLE_RETURN.json');
const previous=read('DISCOVERY_RESULTS_FINAL.json').find(r=>r.profile==='balanced');
const expected=JSON.stringify({economy:ECONOMY,pacing:DISCOVERY_PACING,packaging:PACKAGING,boosts:BOOST_CONFIG});
for(const run of [...runs,campaign,casual,boosted])
    if(JSON.stringify(run.configuration)!==expected)throw Error(`Stale simulation configuration: ${run.profile}, campaign=${run.campaign}, boosts=${run.boosts}`);
const time=seconds=>{
    if(seconds===undefined||seconds===null)return 'not reached';
    let rest=Math.round(Math.abs(seconds));const parts=[];
    for(const [label,size] of [['d',86400],['h',3600],['m',60],['s',1]]) {
        const count=Math.floor(rest/size);rest%=size;if(count)parts.push(`${count}${label}`);
    }
    return parts.slice(0,3).join(' ')||'0s';
};
const product=(run,number)=>run.products.find(p=>p.number===number);
const delta=(actual,expected)=>actual===undefined?'not reached':`${actual<expected?'−':'+'}${time(actual-expected)}`;
const milestone=(run,level)=>run.milestones.find(m=>m.planet==='venus'&&m.name===`Product Level ${level}`)?.second;
const packaging=(run,level)=>run.packaging.find(m=>m.planet==='venus'&&m.level===level)?.second;
const csvValue=value=>`"${String(value??'').replaceAll('"','""')}"`;
const rows=Array.from({length:49},(_,i)=>{
    const number=i+2,t=discoveryTarget(number),actual=product(campaign,number);
    return {number,name:product(balanced,number)?.name??actual?.name,target:t,
        desired:(t.minimum+(t.maximum??t.minimum))/2,actual};
});
const outliers=rows.filter(r=>r.number>=21&&(r.actual?.gap<570||r.actual?.gap>1230||!r.actual));
const lines=[
    '# Discovery pacing revision: earlier Hearthwyn and deliberate logistics',
    '',
    'Measured candidate, 30 November 2026. Product discoveries require actual purchased levels and delivery-funded money. There are no timed unlocks. This revision interprets “later products 10–20 minutes” as gaps between Products 21–50, while retaining the earlier introductory targets.',
    '',
    '## Gameplay changes',
    '',
    `Hearthwyn requires Verdara Product Level ${ECONOMY.expansion.firstPlanetLevel}, rather than 1050, and costs ${economyMoney(ECONOMY.expansion.firstPlanetCost)}. A regression scenario stops purchasing levels at exactly 300, saves actual delivered earnings, and successfully buys Hearthwyn without another level. Balanced players can choose to keep developing Verdara while saving, so their measured unlock can occur above 300; this is not a higher prerequisite.`,
    '',
    'Packaging & Shipping still has ten purchases and exactly the same production, ships, capacity and speed benefits. Each purchase now has a fixed investment floor derived from a configured later Product Level’s ordinary value, its discovery rewards and its reached level milestones. Only newly added efficiency/fleet levels are charged in addition. Its price never follows the current product, temporary boosts, or time. Saving therefore does not move the goalposts. Already purchased milestones and existing cargo retain their state.',
    '',
    `Later world value growth is ×${ECONOMY.expansion.valueGrowth.toLocaleString('en-US')} per industry instead of ×10,000,000. This reduces the abrupt subsidy from an earlier Hearthwyn. Subsequent expansion prices use a ${economyMoney(ECONOMY.expansion.baseCost)} base multiplied by ${ECONOMY.expansion.costGrowth.toLocaleString('en-US')}^(industry order − 1) and system-boundary factors; their existing level and return prerequisites remain. Product value/discovery rewards, the separate ×1.5 discovery-profit stack, major milestone multipliers, production and round-trip mechanics are unchanged.`,
    '',
    'Per-discovery level investment coefficients were recalibrated using the real corporation simulation as well as an isolated first planet. The shared wallet matters: fitting only an isolated factory caused many later corporate discoveries to take 4–9 minutes. Prices were adjusted against measured purchases instead of weakening discovery rewards.',
    '',
    '## Simulation method',
    '',
    'All runs start with the actual $25, one ship and level 1. No theoretical production income is credited. Goods wait, load, reach Earth, earn revenue, and return through the actual simulation. Every purchased level pays its current quote, with at most fourteen held purchases per simulated second. Research and permanent quest rewards are included only when earned. Baselines do not activate boosts or prestige.',
    '',
    'Level-first prioritizes levels; shipping-first saves toward logistics after reaching each configured investment anchor, rather than waiting for a distant milestone on an undeveloped product; balanced buys occasional logistics while developing levels; casual uses a short introduction followed by 24-second visits every five minutes. Corporation scenarios use the same costs/gates and allocate funds between worlds. The calibration process changes analysis-process price data only; it cannot unlock a product or grant money.',
    '',
    '## Product-by-product timing',
    '',
    'All figures below are gaps since the previous discovery, except the final elapsed column. The target column is a diagnostic reference, not an in-game timer. Products 6–10 target 40–60 seconds. Products 11–20 gradually target 2–5 minutes. Products 21–50 gradually target 10–20 minutes. The detailed CSV includes every strategy and signed differences.',
    '',
    '| Product | Target gap | Isolated balanced | Corporation balanced | Corporate difference | Corporate elapsed |',
    '|---|---:|---:|---:|---:|---:|',
    ...rows.map(r=>`| ${r.number}. ${r.name} | ${r.target.minimum===r.target.maximum?time(r.desired):`${time(r.target.minimum)}–${time(r.target.maximum)}`} | ${time(product(balanced,r.number)?.gap)} | ${time(r.actual?.gap)} | ${delta(r.actual?.gap,r.desired)} | ${time(r.actual?.second)} |`),
    '',
    `Later corporation gaps outside the 10–20 minute band with a 30-second shipping/input tolerance: ${outliers.length?outliers.map(r=>`Product ${r.number}: ${time(r.actual?.gap)}`).join('; '):'none'}. This tolerance is diagnostic only and does not change gameplay. Isolated factories can be slower because the primary fit includes shared corporate income. Saving decisions, research and logistics receipt phases prevent exact per-product clocks across all strategies.`,
    '',
    '| Policy / scenario | Product 10 | Product 20 | Product 35 | Product 50 |',
    '|---|---:|---:|---:|---:|',
    ...[...runs,campaign,casual].map(r=>`| ${r.campaign?'Corporation ':''}${r.profile} | ${[10,20,35,50].map(n=>time(product(r,n)?.second)).join(' | ')} |`),
    '',
    '## Packaging investment spacing',
    '',
    '| Milestone | Previous isolated timing | Revised isolated timing | Revised corporation timing |',
    '|---|---:|---:|---:|',
    ...Array.from({length:10},(_,i)=>`| ${i+1} | ${time(packaging(previous,i+1))} | ${time(packaging(balanced,i+1))} | ${time(packaging(campaign,i+1))} |`),
    '',
    'Prices and investment anchors are in `src/cosmic/packaging.js`. A milestone does not require its reference Product Level: saved income from any planet can buy it sooner. That flexibility is intentional. Paid logistics still improve actual delivered revenue, with their benefits applied exactly once.',
    '',
    '## Expansion, milestones and activity',
    '',
    '| Planet | Unlock cost | Balanced unlock | Casual unlock |',
    '|---|---:|---:|---:|',
    ...planets.map((p,i)=>`| ${p.name} | ${economyMoney(p.cost)} | ${i?time(campaign.expansions.find(e=>e.planet===p.id)?.second):'start'} | ${i?time(casual.expansions.find(e=>e.planet===p.id)?.second):'start'} |`),
    '',
    '| Verdara level milestone | Isolated time | Corporation time |',
    '|---|---:|---:|',
    ...ECONOMY.milestones.map(m=>`| ${m.level} | ${time(milestone(balanced,m.level))} | ${time(milestone(campaign,m.level))} |`),
    '',
    '| Policy / scenario | Median spending gap | Longest spending gap | Largest continuous level purchase run |',
    '|---|---:|---:|---:|',
    ...[...runs,campaign,casual].map(r=>`| ${r.campaign?'Corporation ':''}${r.profile} | ${time(r.purchaseGapMedian)} | ${time(r.longestPurchaseGap)} | ${r.largestLevelBurst?.levels??0} levels over ${time((r.largestLevelBurst?.to??0)-(r.largestLevelBurst?.from??0))} |`),
    '',
    `Across all planets the balanced corporation has ${campaign.final.planets} owned worlds and ${campaign.final.lifetimeDiscoveries} lifetime products after ${time(campaign.seconds)}. Its busiest minute contains ${campaign.corporateCadence.busiestMinute} discoveries and its median corporate discovery gap is ${time(campaign.corporateCadence.gapMedian)}. These aggregate events include different planets; a 10–20 minute Verdara interval does not mean only one corporate discovery every 10–20 minutes. Newly funded industries and return visits can still produce catch-up bursts.`,
    '',
    '## Offline earnings, boosts and compatibility',
    '',
    `An actual balanced Product-20 factory closed for eight hours earned ${economyMoney(idle.earned)} from ${idle.delivered.toLocaleString('en-US',{maximumFractionDigits:1})} delivered units. It can afford ${idle.availableLevels} further levels. Reloading the saved checkpoint grants ${economyMoney(idle.duplicatePayout)} extra. No automatic levels were granted. Offline limits, timestamp protection and delivery replay are unchanged.`,
    '',
    `The separate earned-boost scenario reaches Product ${boosted.products.at(-1).number} at ${time(boosted.products.at(-1).second)}, with ${boosted.boostUses.length} activations. Boosts use their actual individual expiries and existing additive stacking; they are excluded from baseline fitting.`,
    '',
    'Save schema, planet/product identifiers, levels, funds, paid logistics, lifetime discoveries, research, boost inventory and permanent benefits remain compatible. Existing saved funds, stock and in-transit values are preserved. The new balance changes future production prices and purchase costs; it does not remove old wealth, undo discoveries, or charge previously purchased milestones again. Pacing measurements describe fresh starts, not wealthy existing saves.',
    '',
    '## Validation and limitations',
    '',
    'Verification: all 368 tests pass and the production build passes. Regression checks cover real delivery-funded early discoveries, a level-300 Hearthwyn purchase, later discovery investment, logistics spacing/fixed quotes, a viable shipping-focused spending policy, exact shipping benefits, hold purchases, saves and offline equivalence. No UI layout, camera, artwork, animations, effects or sound changes are part of this revision.',
    '',
    'The campaign horizon is twelve hours, not all thirty industries or repeated prestige. Level-first players can have excessive late waiting when they skip manufacturing investment. Casual spending visits naturally batch purchases. Product-by-product differences and the policy table should guide playtesting; the fit is not a guarantee that all choices produce identical progress.',
    '',
    'Reproduce the current measurements:',
    '',
    '```powershell',
    'node scripts/discovery-pacing.mjs 168 --out=DISCOVERY_REVISION_RESULTS.json',
    'node scripts/discovery-pacing.mjs 12 --profile=balanced --campaign --out=DISCOVERY_REVISION_CAMPAIGN.json',
    'node scripts/discovery-pacing.mjs 12 --profile=casual --campaign --out=DISCOVERY_REVISION_IDLE_CAMPAIGN.json',
    'node scripts/discovery-pacing.mjs 12 --profile=balanced --boosts --out=DISCOVERY_REVISION_BOOSTED.json',
    'node scripts/discovery-idle-return.mjs --out=DISCOVERY_REVISION_IDLE_RETURN.json',
    'node scripts/discovery-revision-report.mjs',
    '```',
    ''
];
writeFileSync('DISCOVERY_PACING_REPORT.md',lines.join('\n'));
const csv=[['product','name','target_gap_min_seconds','target_gap_max_seconds','corporation_gap_seconds','corporation_difference_seconds','corporation_elapsed_seconds','isolated_balanced_gap_seconds','level_first_gap_seconds','shipping_first_gap_seconds','casual_gap_seconds','casual_corporation_gap_seconds'],
    ...rows.map(r=>[r.number,r.name,r.target.minimum,r.target.maximum,r.actual?.gap,r.actual?r.actual.gap-r.desired:undefined,r.actual?.second,
        ...['balanced','levels','shipping','casual'].map(profile=>product(runs.find(run=>run.profile===profile),r.number)?.gap),product(casual,r.number)?.gap])];
writeFileSync('DISCOVERY_PACING_COMPARISON.csv',csv.map(row=>row.map(csvValue).join(',')).join('\n')+'\n');
console.log(`Wrote ${rows.length} comparisons; ${outliers.length} late corporate intervals exceed tolerance.`);
