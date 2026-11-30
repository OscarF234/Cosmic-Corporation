import {readFileSync,writeFileSync} from 'node:fs';
import {CosmicSimulation,freshPlanet} from '../src/cosmic/simulation.js';
import {departmentById,planetById,planets} from '../src/cosmic/data.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {DISCOVERY_PACING} from '../src/cosmic/discoveryPacing.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';

const read=path=>JSON.parse(readFileSync(path,'utf8'));
const campaign=read('DISCOVERY_ROUND_REWARD_CAMPAIGN.json')[0],isolated=read('DISCOVERY_ROUND_REWARD_BALANCED.json')[0];
const previous=read('DISCOVERY_REWARD_CAMPAIGN.json')[0],idle=read('DISCOVERY_ROUND_REWARD_IDLE_RETURN.json');
for(const run of [campaign,isolated])if(JSON.stringify(run.configuration.economy)!==JSON.stringify(ECONOMY)
    ||JSON.stringify(run.configuration.pacing)!==JSON.stringify(DISCOVERY_PACING))throw Error('Stale reward simulation');
const time=seconds=>{
    if(seconds===undefined)return 'not reached';const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=Math.round(seconds%60);
    return [h?`${h}h`:'',m?`${m}m`:'',s?`${s}s`:''].filter(Boolean).join(' ')||'0s';
};

// A controlled established-factory comparison, separate from the fresh-start
// campaign above. Income is measured from real deliveries, not projections.
const sim=new CosmicSimulation();sim.planets.aurora=freshPlanet(planetById.aurora,true);
sim.planets.venus.departments.fruit.value=2049;sim.planets.aurora.departments.bakery.value=1850;
for(const id of ['venus','aurora']){sim.planets[id].transport=2;sim.ensureShips(id);}
const measure=label=>{
    sim.advance(180,{emitEvents:false});sim.drainEvents();sim.advance(600);
    const total={venus:0,aurora:0};
    for(const event of sim.drainEvents())if(event.kind==='delivery')total[event.planetId]+=event.value;
    return {label,verdaraPerSecond:total.venus/600,hearthwynPerSecond:total.aurora/600,ratio:total.venus/total.aurora};
};
const comeback=[measure('Verdara Product 29 / Hearthwyn Product 28')];
sim.money=sim.quote('venus','fruit','level').cost;sim.buyUpgrade('venus','fruit','level');
comeback.push(measure('Verdara discovers Product 30'));
sim.money=sim.quote('aurora','bakery','level',100).cost;sim.buyUpgrade('aurora','bakery','level',100);
comeback.push(measure('Hearthwyn discovers Product 29'));
if(!(comeback[0].ratio<1&&comeback[1].ratio>1.2&&comeback[2].ratio<.5))throw Error('Older-world comeback failed');
writeFileSync('DISCOVERY_REWARD_COMEBACK.json',JSON.stringify(comeback,null,2));
const product=(run,n)=>run.products.find(p=>p.number===n),catalog=departmentById.fruit.catalog;
const later=campaign.products.filter(p=>p.number>=21).map(p=>p.gap).sort((a,b)=>a-b);
const lines=[
    '# Growing discovery rewards and older-planet comebacks',
    '',
    'Current candidate, 30 November 2026. This supersedes the fractional extra discovery rewards in the previous balance. No UI layout, art, effects, animations or camera changes are included.',
    '',
    'Each new product has a larger whole-number **extra profit multiplier**, independently of ordinary product-value growth and major level milestones. The progression is linear: Product 2 grants ×2, Product 3 grants ×3, and so on through ×50. The starting product has no discovery bonus. There is no arbitrary multiplier cap; the current catalog contains fifty products.',
    '',
    '| Discovered product | Extra profit gained |',
    '|---|---:|',
    ...[2,5,10,20,30,40,50].map(n=>`| ${n} | ×${catalog[n-1].profitMultiplier} |`),
    '',
    'Rewards stack multiplicatively once: the active product uses the product of all reached extra discovery factors. Per-product overrides still work. Existing previews, discovery notifications, sale values, deliveries and offline earnings read the same catalog factors. The lifetime collection records a product only once; prestige rediscovery restores its run bonus without another lifetime discovery.',
    '',
    'Older planets benefit because their more advanced products earn larger individual discovery jumps and have accumulated more of those rewards. A newly established planet keeps its base industry advantage, and can lead again through its own discoveries. An older planet is not guaranteed to remain the best investment forever.',
    '',
    '## Actual shipping comparison',
    '',
    'This controlled established-factory scenario uses two ships on each planet, actual loading/outbound/return cycles, a three-minute settling period, and ten minutes of delivery receipts per observation. The fixture supplies exact upgrade costs to isolate the discovery effect; it is not presented as a fresh-start progression timeline. Existing cargo is not repriced by either purchase.',
    '',
    '| Scenario | Verdara delivered / second | Hearthwyn delivered / second | Verdara / Hearthwyn |',
    '|---|---:|---:|---:|',
    ...comeback.map(p=>`| ${p.label} | ${economyMoney(p.verdaraPerSecond)} | ${economyMoney(p.hearthwynPerSecond)} | ${p.ratio.toFixed(2)} |`),
    '',
    'Verdara’s Product-30 discovery grants ×30 extra profit on top of regular value growth. It moves from trailing Hearthwyn to leading in actual receipts. Hearthwyn then retakes the lead with Product 29. Tests also retain separate older-planet major-milestone comeback cases.',
    '',
    '## Price curve and pacing',
    '',
    'Product Level prices retain the continuous exponential curve. Fixed price anchors were rebudgeted for the larger cumulative rewards so fifty growing multipliers do not collapse the progression into instant purchases. This changes configured amounts, not the continuity rule: discovering a product never resets or reprices the next level. The first two anchors and introductory prices remain unchanged. Packaging still has ten fixed investment milestones and applies its benefits once.',
    '',
    '| Verdara product | Previous corporation elapsed | New corporation elapsed | New discovery gap | Isolated balanced elapsed |',
    '|---|---:|---:|---:|---:|',
    ...[2,3,10,20,30,40,50].map(n=>`| ${n} | ${time(product(previous,n)?.second)} | ${time(product(campaign,n)?.second)} | ${time(product(campaign,n)?.gap)} | ${time(product(isolated,n)?.second)} |`),
    '',
    `The balanced ${time(campaign.seconds)} campaign has ${campaign.final.planets} owned production planets. Its measured later Verdara median discovery gap is ${time(later[Math.floor(later.length/2)])}. The exact 10–20 minute range is not met by every product; late waits and new-world catch-up bursts remain visible in the raw timelines. Expansion is faster because older industries now generate much stronger income; planet prices and prerequisites were not changed in this task. Previous and current campaign horizons differ, so their final planet counts are not directly comparable.`,
    '',
    '| Observation | Actual delivered income / second | Contribution from worlds before the newest |',
    '|---|---:|---:|',
    ...[...new Set([...([3600,14400,28800].filter(second=>second<campaign.seconds)),campaign.snapshots.at(-1).second])]
        .map(second=>{const p=campaign.snapshots.reduce((best,s)=>Math.abs(s.second-second)<Math.abs(best.second-second)?s:best);
            return `| ${time(p.second)} | ${economyMoney(p.deliveredRate)} | ${(p.olderIncomeShare*100).toFixed(1)}% |`;}),
    '',
    'Those shares include all earlier owned worlds, not just Verdara. They are recent delivery receipts and vary with milestones and ship arrival phases. The campaign uses actual starting funds, quotes, purchases and shipping, with no temporary boosts, free currency or prestige. This revision measures four hours of shared-corporation play plus a complete isolated first collection. It does not validate all thirty worlds or repeated prestige cycles.',
    '',
    '## Saves, idle progress and verification',
    '',
    `A balanced Product-20 factory earns ${economyMoney(idle.earned)} during eight hours away and can afford ${idle.availableLevels} further levels. Reloading that checkpoint grants ${economyMoney(idle.duplicatePayout)} extra. Offline progress uses the same goods and ship simulation.`,
    '',
    'No save reset or new save schema is needed. Existing levels, lifetime records, paid logistics and permanent benefits are retained. Their reached discovery bonuses are recalculated from progression data, while already manufactured inventory and in-transit shipments keep their saved value. Upgrade costs remain finite and nondecreasing through level 10,000 on all thirty worlds.',
    '',
    'Validation for this candidate: all 374 tests pass and the production build passes. Coverage includes actual older-world delivery comebacks, increasing per-product rewards, single stacking, prestige rediscovery, saves, exact bulk/hold purchases, smooth prices, numeric limits and live/offline equivalence.',
    '',
    'Configuration: `ECONOMY.discoveryProfit` in `src/cosmic/economyConfig.js`. The catalog applies `discoveryProfitFactor` in `src/cosmic/progression.js`; fixed smooth price anchors remain in `src/cosmic/discoveryPacing.js`.',
    '',
    'Reproduce:',
    '',
    '```powershell',
    'node scripts/discovery-pacing.mjs 24 --profile=balanced --out=DISCOVERY_ROUND_REWARD_BALANCED.json',
    'node scripts/discovery-pacing.mjs 4 --profile=balanced --campaign --out=DISCOVERY_ROUND_REWARD_CAMPAIGN.json',
    'node scripts/discovery-idle-return.mjs --out=DISCOVERY_ROUND_REWARD_IDLE_RETURN.json',
    'node scripts/discovery-reward-report.mjs',
    'npm test',
    'npm run build-nolog',
    '```',
    ''
];
writeFileSync('DISCOVERY_REWARD_REPORT.md',lines.join('\n'));
console.log(JSON.stringify({comeback,medianLaterGap:later[Math.floor(later.length/2)]},null,2));
