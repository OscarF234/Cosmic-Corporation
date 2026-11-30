import {readFileSync,writeFileSync} from 'node:fs';
import {planets,departmentById} from '../src/cosmic/data.js';
import {ECONOMY,milestoneMultiplier} from '../src/cosmic/economyConfig.js';
import {discoveryTarget} from '../src/cosmic/discoveryPacing.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';
const read=name=>JSON.parse(readFileSync(name,'utf8'));
const results=read('DISCOVERY_RESULTS_FINAL.json'),balanced=results.find(r=>r.profile==='balanced');
const campaign=read('DISCOVERY_CAMPAIGN_FINAL.json')[0],idleCampaign=read('DISCOVERY_IDLE_CAMPAIGN.json')[0];
const baseline=read('DISCOVERY_BASELINE.json'),boosted=read('DISCOVERY_BOOSTED.json')[0],idleReturn=read('DISCOVERY_IDLE_RETURN.json');
const time=seconds=>{
    if(seconds===undefined||seconds===null)return 'not reached';
    let remaining=Math.round(Math.abs(seconds)),parts=[];
    for(const [label,size] of [['d',86400],['h',3600],['m',60],['s',1]]) {
        const n=Math.floor(remaining/size);remaining%=size;if(n)parts.push(`${n}${label}`);
    }
    return parts.slice(0,3).join(' ')||'0s';
};
const find=(run,n)=>run.products.find(p=>p.number===n),at=(run,n)=>time(find(run,n)?.second);
const pct=n=>`${(n*100).toFixed(1)}%`;
const signed=n=>`${n<0?'−':'+'}${time(n)}`;
const target=n=>n<=20?discoveryTarget(n):n<=35?{minimum:300,maximum:null}:discoveryTarget(n);
const rows=balanced.products.map(product=>{
    const t=target(product.number),difference=product.gap<t.minimum?product.gap-t.minimum
        :t.maximum!==null&&product.gap>t.maximum?product.gap-t.maximum:t.maximum===null?product.gap-t.minimum:0;
    const corporateGap=find(campaign,product.number)?.gap;
    const corporateDifference=corporateGap===undefined?undefined:corporateGap<t.minimum?corporateGap-t.minimum
        :t.maximum!==null&&corporateGap>t.maximum?corporateGap-t.maximum:t.maximum===null?corporateGap-t.minimum:0;
    return {...product,targetMinimum:t.minimum,targetMaximum:t.maximum,difference,corporateDifference,
        levels:find(results[0],product.number)?.gap,shipping:find(results[1],product.number)?.gap,
        casual:find(results[3],product.number)?.gap,campaign:find(campaign,product.number)?.gap};
});
const firstMilestones=run=>ECONOMY.milestones.map(m=>({level:m.level,second:run.milestones.find(e=>e.planet==='venus'&&e.name===`Product Level ${m.level}`)?.second}));
const corporateTable=run=>Object.entries(run.corporateCadence.productsPerHour).map(([h,n])=>`| ${Number(h)+1} | ${n} |`).join('\n');
const lines=[
'# Product discovery pacing — measured economy candidate',
'',
'30 November 2026. This report records an experimental balance, not a claim that every play style or later planet matches one exact schedule. The game contains no elapsed-time product gates. Discoveries still require earned delivery money, real purchases and the unchanged catalog level thresholds.',
'',
'## What changed and why',
'',
'The previous opening prepaid Banana with the starting budget, then became much slower on an isolated first planet: the level-first baseline discovered Banana immediately, Orange 88 seconds later, and Strawberry another 182 seconds later. Later planetary income could hide those slow costs by funding large batches on earlier worlds. The old level polynomial and special opening discounts did not describe a consistent discovery investment curve.',
'',
'The new curve prices each level in ordinary product-value units, with a configurable coefficient for each discovery interval. It includes regular product growth, the separate discovery-profit stack and reached major milestones exactly once. The first interval costs $3 per level, so the $25 starting budget requires an actual delivery before Banana. Later interval coefficients were fitted with the real simulation, rounded, then tested under other spending policies. They are prices, not timers.',
'',
'A separate portfolio investment factor doubles the investment in Products 21–35 so that extra corporate income does not immediately erase that part of the curve. The first late-product intervals were then raised to avoid a sudden speed-up at Product 36. The value rewards themselves were preserved.',
'',
'Expansion is priced separately. The preceding industry must reach level 1050 initially (Product 20, rather than all 50), with later requirements rising by system. The first expansion costs $10^15; later capital costs and base industry values each grow by ×10^7, with another cost factor at system boundaries. Level investment in advanced industries scales by `1.75^min(order, 8) × 1.12^max(order − 8, 0)`. These prices and prerequisites were tested together; the large nominal prices alone are not a pacing guarantee.',
'',
'A rejected intermediate candidate reached 19 production planets in 12 hours and finished Verdara in about 94 minutes despite having an acceptable isolated-world curve. Increasing industry investment and expansion prerequisites materially reduced that compound acceleration. The final corporation results below are kept separate from the isolated fit.',
'',
'## Simulation assumptions',
'',
'Every policy starts with the real $25, one ship, level 1, no charters and no active temporary boosts. Lifetime quest bonuses and purchased research are included when actually earned. Cargo is produced, loaded, sent to Earth, paid on arrival, and returned before loading again. Stock and outbound goods are never spendable money. Quotes and purchases call the same game methods used by the UI.',
'',
'Active purchase decisions can hold up to 14 individual levels per second; every level pays its own current quote. This is a player-behavior model, not new in-game automation. The input ramp can make a real opening hold slightly slower. In a one-world run, periods without affordable choices reuse the unchanged economic plan while replaying every real one-second shipping tick, stopping on actual affordable receipts. No estimated income is credited.',
'',
'| Policy | Spending behavior |',
'|---|---|',
'| Level-first | Buy affordable Product Levels; fix an affordable transport bottleneck when blocked. Does not proactively buy every manufacturing milestone. |',
'| Shipping-first | Deliberately save for Packaging & Shipping after configured product milestones, even when levels are affordable. |',
'| Balanced | Develop levels and buy occasional logistics milestones after Products 5, 8, 11, 15, 20, 26, 32, 38 and 44. The last milestone is available after the collection. |',
'| Casual | The balanced choices, with a 2m24s introduction and then 24-second spending visits every five minutes. Purchases during visits consume simulated input time. |',
'',
'Research is purchased in its existing order when visible and affordable within the policy budget. The first-planet-only run cannot purchase research requiring three planets. The corporation run develops expansion prerequisites and allocates investments across owned worlds. There is no prestige reset in these comparisons; the existing prestige system and its reset rules remain covered by tests.',
'',
'## First planet: target versus measured discovery gaps',
'',
'This table uses the balanced, one-planet, no-boost policy. A gap means time since the previous discovery; elapsed is time since starting. Products 11–20 use an experimental linear sequence from two to five minutes within your requested range. Products 21–35 compare against your five-minute minimum. Products 36–50 have no user-mandated numeric deadline: their listed lower bounds are this candidate\'s long-term benchmarks. Positive differences against a minimum mean slower than the floor, not a failed deadline.',
'',
'| Product | Target gap | Measured gap | Difference | Elapsed |',
'|---|---:|---:|---:|---:|',
...rows.map(r=>{
    const range=r.targetMaximum!==null&&r.targetMaximum!==r.targetMinimum;
    const label=range?`${time(r.targetMinimum)}–${time(r.targetMaximum)}`:r.targetMaximum===null?`≥ ${time(r.targetMinimum)}`:`≈ ${time(r.targetMinimum)}`;
    return `| ${r.number}. ${r.name} | ${label} | ${time(r.gap)} | ${range&&r.difference===0?'in range':signed(r.difference)} | ${time(r.second)} |`;
}),
'',
'The first shipment/round-trip cadence makes exact 15-second introductory gaps impractical without changing shipping or adding a timer: Banana arrives at 10 seconds and Orange at 23 seconds. Product 4 is four seconds early and Product 5 ten seconds late relative to their individual 30-second gaps. The cumulative first-five timing is within one second of the 90-second target. These deviations are reported rather than hidden with automatic unlocks.',
'',
'## Different strategies',
'',
'| Policy | Product 2 | Product 10 | Product 20 | Product 35 | Product 50 |',
'|---|---:|---:|---:|---:|---:|',
...results.map(r=>`| ${r.profile} | ${at(r,2)} | ${at(r,10)} | ${at(r,20)} | ${at(r,35)} | ${at(r,50)} |`),
'',
'The level-first strategy misses later active-play targets because it leaves most Packaging & Shipping manufacturing improvements unpurchased. In this short Earth route, transport capacity alone rarely forces an upgrade. It remains functional, but takes multiple days for the final products. The balanced and shipping-first strategies are much closer. This is a meaningful strategy difference and a remaining playtest concern if players consistently overlook the logistics card.',
'',
'| Policy | Median successful-purchase gap | Mean purchase gap | Longest purchase gap | Largest consecutive level spending run |',
'|---|---:|---:|---:|---:|',
...results.map(r=>`| ${r.profile} | ${time(r.purchaseGapMedian)} | ${time(r.purchaseGapMean)} | ${time(r.longestPurchaseGap)} | ${r.largestLevelBurst.levels} levels over ${time(r.largestLevelBurst.to-r.largestLevelBurst.from)} |`),
'',
'A successful purchase decision can include several held levels. Casual gaps include deliberate absence. The balanced run has no two-minute gap between affordable spending decisions, even when the next discovery is hours away. Level-first has excessive late waits, including roughly twelve minutes between individual affordable purchases. That should not be mistaken for a healthy baseline for players who never discover logistics.',
'',
'## Corporation expansion and aggregate discovery frequency',
'',
'| Production planet | Active balanced unlock | Casual unlock |',
'|---|---:|---:|',
...planets.map((p,i)=>`| ${i+1}. ${p.name} | ${i===0?'start':time(campaign.expansions.find(e=>e.planet===p.id)?.second)} | ${i===0?'start':time(idleCampaign.expansions.find(e=>e.planet===p.id)?.second)} |`),
'',
'“Not reached” means not observed in the 12-hour campaign horizon; there is no extrapolated promise for those worlds. Existing owned worlds are retained even when they do not satisfy the new prerequisites.',
'',
'| First-planet product | Isolated balanced | Corporation balanced | Corporation casual |',
'|---|---:|---:|---:|',
...[10,20,25,30,35,40,45,50].map(n=>`| ${n} | ${at(balanced,n)} | ${at(campaign,n)} | ${at(idleCampaign,n)} |`),
'',
`The final active campaign has ${campaign.final.planets} production planets and ${campaign.final.lifetimeDiscoveries} lifetime products after 12 hours. Its median corporate discovery gap is ${time(campaign.corporateCadence.gapMedian)}. The isolated first planet has no sub-ten-second discovery gaps; the corporation has ${campaign.corporateCadence.gapsUnderTenSeconds}. The busiest corporate minute still contains ${campaign.corporateCadence.busiestMinute} discoveries. These cluster around newly funded industries and catch-up investments. This remaining burst behavior is not solved by the isolated fit.`,
'',
'| Campaign hour | New products across all worlds |',
'|---|---:|',
corporateTable(campaign),
'',
`The largest campaign spending run is ${campaign.largestLevelBurst.levels} levels over ${time(campaign.largestLevelBurst.to-campaign.largestLevelBurst.from)}, across the corporation. This is substantially different from hundreds of levels bought instantly from a single discovery, but can still produce short clusters of celebrations. Ordinary corporate income also brings the final Verdara products forward compared with an isolated factory. The long-term interval benchmarks therefore are not all met in a corporation run.`,
'',
'The first 20 Verdara discoveries are protected from early expansion and remain close to the introductory targets. Most Products 21–35 remain near or above five-minute gaps in the active campaign; a few are slightly shorter. The exact differences for every product and strategy are included in `DISCOVERY_PACING_COMPARISON.csv`.',
'',
'## Major milestones and delivered income',
'',
'| Product Level milestone | Cumulative value factor | Isolated balanced time | Corporation time |',
'|---|---:|---:|---:|',
...firstMilestones(balanced).map(m=>`| ${m.level} | ×${milestoneMultiplier(m.level)} | ${time(m.second)} | ${time(firstMilestones(campaign).find(x=>x.level===m.level).second)} |`),
'',
'The 5000/7500 milestones are not reached by these policies once the 50-product collection is complete; they remain available in the game. Regular product growth, the separate ×1.5 discovery stack, and cumulative major milestones remain separate factors. Rediscovery restores run bonuses without increasing lifetime discovery counts.',
'',
'Packaging still has ten milestones and targets the existing paid efficiency/fleet levels rather than duplicating them. A real-delivery regression test compares identical factories over ten minutes and verifies that the first packaging purchase improves both delivered quantity and earned money by more than 20%. Existing cargo values and booked travel legs do not change when purchasing upgrades.',
'',
'| Campaign observation | Actual delivered / second | Income from older worlds |',
'|---|---:|---:|',
...[4,8,12].map(hour=>{
    const s=campaign.snapshots.reduce((a,b)=>Math.abs(b.second-hour*3600)<Math.abs(a.second-hour*3600)?b:a);
    return `| ${time(s.second)} | ${economyMoney(s.deliveredRate)}/s | ${pct(s.olderIncomeShare)} |`;
}),
'',
'These are rolling delivered receipts, not immediately spendable production estimates. Shares vary with recent milestones and freight arrivals. Older worlds are useful but are not guaranteed to dominate forever. A regression test verifies that Verdara at level 1999 trails Hearthwyn at level 850, reaching the level-2000 milestone gives Verdara the lead, and Hearthwyn at level 900 subsequently overtakes it.',
'',
'## Idle and boost accounting',
'',
`A factory developed to Product 20 using actual balanced purchases was closed for eight hours. Restore credited ${economyMoney(idleReturn.earned)} from ${idleReturn.delivered.toLocaleString('en-US',{maximumFractionDigits:1})} delivered units. That bank can buy ${idleReturn.availableLevels} further Product Levels. Reloading the checkpoint grants ${economyMoney(idleReturn.duplicatePayout)} extra. No levels or products are granted merely because time passed.`,
'',
'Offline earnings retain the existing 24-hour limit, validated timestamps, backward-clock anchor and checkpoint-before-summary behavior. Replay uses the same one-second production and ship lifecycle as online play. Boost starts, independent expiry times and transport bottlenecks are respected.',
'',
'Temporary bonuses from compatible families add to the same effect, with the strongest applicable member of one family used once. Another copy extends duration. Manufacturing and delivery profit bonuses also add against the same shipment basis: ×2 manufacturing profit plus ×3 delivery profit yields ×4 ordinary value, not ×6. New stock and cargo record their value before temporary profit boosts so expiry never reprices stored goods. Research, milestones and permanent progression retain their existing multiplication rules.',
'',
`The separate earned-boost scenario reaches Product ${boosted.products.at(-1).number} by ${time(boosted.products.at(-1).second)} within its 12-hour horizon. It uses only inventory earned in that run, with ${boosted.boostUses.length} activations. No boosted result is used as a baseline pacing target. Production and cargo bonuses still improve different physical quantities and remain subject to actual shipping capacity.`,
'',
'## Save compatibility, configuration and verification',
'',
'Save keys, catalog thresholds, product identities, owned planets, levels, funds, lifetime collections, research and permanent benefits remain compatible. New goods use the retuned values; already manufactured goods keep their saved monetary value. The optional `unboostedValue` field records temporary-profit accounting. Old inventory without that field treats its preserved value as the known basis; its original temporary bonus cannot be reconstructed. This can preserve the old boost composition for that one legacy shipment, without deleting value or duplicating a delivery.',
'',
'The finite saved-amount guard was expanded to 10^290 to accommodate the larger industry scale. This is representation protection, not a gameplay profit cap. Stress tests combine all worlds, maximum levels, legacy bonuses, charters and temporary boosts and verify finite values and readable scientific currency formatting.',
'',
'| Configuration | Purpose |',
'|---|---|',
'| `src/cosmic/discoveryPacing.js` | Per-interval investment coefficients, opening price, within-interval pressure, portfolio factor, post-collection costs, diagnostic targets |',
'| `src/cosmic/economyConfig.js` | Ordinary product values, discovery thresholds and value/profit factors, production, fleet timing/capacity, industry investment, expansion, research, prestige, offline and numeric guards |',
'| `src/cosmic/packaging.js` | Ten packaging targets, production/cargo/speed benefits, costs, unchanged hold settings |',
'| `src/cosmic/boosts.js` | Gameplay rewards, strengths, durations, additive temporary stacking and delivery-value basis |',
'',
'No UI layout, product illustration, camera framing, visual effect, sound, screen shake or animation was redesigned. Only explanatory boost copy changed. The production build passes. The full suite currently has 364 passing tests, including actual delivery-funded opening discoveries, no timed unlocks, logistics revenue gains, additive cross-stage profit boosts, save migration and live/offline equivalence. Browser checks also exercise the unchanged dock/camera at fullscreen and desktop sizes, real hold purchases, and reload-without-duplicate offline payouts.',
'',
'## Remaining tuning decisions',
'',
'1. New-world catch-up is still the largest source of rapid corporate discoveries. If playtesting finds the short bursts distracting, test an advanced-industry opening investment curve before reducing permanent product rewards or adding time gates. Rerun the corporation policies after every such change.',
'2. Level-only players fall far behind logistics investment in the late game. Check whether the existing quests communicate the milestone card well enough. The task did not change UI hierarchy or add another upgrade category.',
'3. A one-world first collection takes about a day with balanced logistics; a developing corporation finishes Verdara much sooner. Both are measured outcomes. The late-stage long-term benchmarks are not uniformly met once multiple industries fund the same wallet.',
'4. First shipments create several-second rounding/phase differences around the 15/30-second opening targets. The existing physical shipping and actual-money rule were preserved rather than forcing exact clock times.',
'5. The 12-hour campaign does not validate the last 24 industries, repeated prestige cycles, or weeks of permanent reward accumulation. Those are explicitly outside the measured horizon. Further expansion tuning should use longer campaign runs and real playtesting, not extrapolation from the first planet.',
'',
'## Reproduce',
'',
'```powershell',
'node scripts/discovery-pacing.mjs 168 --out=DISCOVERY_RESULTS_FINAL.json',
'node scripts/discovery-pacing.mjs 12 --profile=balanced --campaign --out=DISCOVERY_CAMPAIGN_FINAL.json',
'node scripts/discovery-pacing.mjs 12 --profile=casual --campaign --out=DISCOVERY_IDLE_CAMPAIGN.json',
'node scripts/discovery-pacing.mjs 12 --profile=balanced --boosts --out=DISCOVERY_BOOSTED.json',
'node scripts/discovery-idle-return.mjs',
'node scripts/discovery-report.mjs',
'npm test',
'npm run build-nolog',
'```',
'',
'`scripts/calibrate-discovery.mjs` is an optional developer fitting tool. It changes coefficients only inside its analysis process and writes trial evidence to JSON; the running game never adjusts progress from elapsed-time targets. Simulations inform balancing and do not replace playtesting.'
];
writeFileSync('DISCOVERY_PACING_REPORT.md',lines.join('\n')+'\n');
const csvValue=value=>`"${String(value??'').replaceAll('"','""')}"`;
const csv=[['product','name','target_gap_min_seconds','target_gap_max_seconds','balanced_gap_seconds','difference_seconds','elapsed_seconds','level_first_gap_seconds','shipping_first_gap_seconds','casual_gap_seconds','corporation_gap_seconds','corporation_difference_seconds'],
    ...rows.map(r=>[r.number,r.name,r.targetMinimum,r.targetMaximum,r.gap,r.difference,r.second,r.levels,r.shipping,r.casual,r.campaign,r.corporateDifference])];
writeFileSync('DISCOVERY_PACING_COMPARISON.csv',csv.map(row=>row.map(csvValue).join(',')).join('\n')+'\n');
console.log(`Wrote report and ${rows.length} product comparisons.`);
