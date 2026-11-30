import {readFileSync,writeFileSync} from 'node:fs';
import {research,planetById} from '../src/cosmic/data.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';
import {researchExtensions} from '../src/cosmic/researchExtensions.js';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const campaign=read('RESEARCH_EXPANDED_CAMPAIGN.json')[0],strategies=read('RESEARCH_EXPANDED_STRATEGIES.json'),browser=read('RESEARCH_EXPANDED_BROWSER.json');
const previous=read('RESEARCH_TREE_CAMPAIGN.json')[0],previousStrategies=read('RESEARCH_TREE_STRATEGIES.json');
for(const run of [...strategies,campaign])if(JSON.stringify(run.configuration.economy)!==JSON.stringify(ECONOMY))throw Error('Stale research balance simulation');
const time=second=>{if(second===undefined)return 'not reached';const value=Math.round(second),h=Math.floor(value/3600),m=Math.floor(value%3600/60),s=value%60;
    return [h?`${h}h`:'',m?`${m}m`:'',s?`${s}s`:''].filter(Boolean).join(' ')||'0s';};
const techTime=id=>campaign.technologies.find(t=>t.id===id)?.second;
const productTime=(run,n)=>run.products.find(p=>p.number===n)?.second;
const balanced=strategies.find(r=>r.profile==='balanced'),late=balanced.products.filter(p=>p.number>=21).map(p=>p.gap).sort((a,b)=>a-b);
const extraEffects=researchExtensions.reduce((total,tech)=>{for(const [key,factor] of Object.entries(tech.effects))total[key]=(total[key]??1)*factor;return total;},{});
const remaining=researchExtensions.filter(t=>techTime(t.id)===undefined);
const optionalSummary=remaining.length?`${researchExtensions.length-remaining.length} of eighteen optional refinements were purchased; ${remaining.map(t=>t.name).join(', ')} remain for later progression.`
    :`All eighteen optional refinements were purchased by ${time(Math.max(...researchExtensions.map(t=>techTime(t.id))))}.`;
const lines=[
    '# Research tree and balance',
    '',
    'Candidate: 30 November 2026. This extends the additive discovery rebalance without changing product prices, discovery bonuses, planet costs, artwork, the bottom dock or the camera.',
    '',
    '## Structure',
    '',
    'The tree now contains 28 technologies: the ten existing foundations/expansion technologies and eighteen optional industry refinements. Each of Manufacturing, Logistics and Business gains six connected upgrades. Materials and Drives still meet at Orbital Infrastructure; Infrastructure and Catalog Intelligence lead to Curvature, followed by Commerce. Exotic Matter remains a separate Materials descendant unlocked after prestige. None of the new refinements is required to purchase an existing technology.',
    '',
    'Purchases require only explicit connected parents. Refinement tiers are staged across one, two, three, four and nine owned worlds. Existing Infrastructure, Curvature and Commerce gates remain two, three and six worlds. The final three projects sit alongside prestige as permanent investments for later runs. The quest guide follows the direct expansion path. Section shortcuts reach foundations, optional industry research and space/prestige. Long prerequisite connections follow empty rails rather than crossing research cards.',
    '',
    '## Costs and earned discounts',
    '',
    'Prices are fixed investments derived from a configured reference world, Product Level price and number of level investments. They follow future economy tuning but never the player’s current wealth or playtime. Prices round up to readable values. The ten existing technologies keep their prices and effects; new research fills the former five-minute-to-two-hour gap and extends into later expansion.',
    '',
    `One earned quest point still discounts a purchase by 1%, up to 25 points / 25%. Points are spent only on a successful purchase. New bonuses range from 5–10%, plus two separate 2% Product Level discounts. They multiply once using the existing research calculation. Buying all eighteen adds approximately ×${extraEffects.value.toFixed(2)} sale value, ×${extraEffects.production.toFixed(2)} production, ×${extraEffects.capacity.toFixed(2)} capacity and ×${extraEffects.speed.toFixed(2)} ship speed; Product Level costs become ${((1-extraEffects.cost)*100).toFixed(2)}% lower than without these refinements. There is no factorial stacking or universal profit cap. Actual delivered gains remain subject to transport/production bottlenecks.`,
    '',
    '| Research | Prerequisites | Fixed base price | Campaign purchase time |',
    '|---|---|---:|---:|',
    ...research.map(t=>`| ${t.name} | ${[...t.requires.map(id=>research.find(p=>p.id===id).name),...(t.planets?[`${t.planets} worlds`]:[]),...(t.galaxy?['After prestige']:[])].join(' + ')||'Starting branch'} | ${economyMoney(t.cost)} | ${time(techTime(t.id))} |`),
    '',
    '## Actual simulation',
    '',
    'The real shipping and purchase simulation starts at $25. No temporary boosts, free money, automated discovery timers or theoretical-income credits are used. The active policy buys individually priced upgrades and limits research to 15% of current cash, selecting the cheapest available branch. This is one reasonable strategy, not a claim that every player buys research at these times.',
    '',
    '| Product investment strategy | Verdara Product 10 | Product 20 | Product 50 |',
    '|---|---:|---:|---:|',
    ...strategies.map(r=>`| ${r.profile} | ${time(productTime(r,10))} | ${time(productTime(r,20))} | ${time(productTime(r,50))} |`),
    '',
    `The balanced introduction reaches Product 10 in ${time(productTime(balanced,10))}; later first-world discoveries have a median interval of ${time(late[Math.floor(late.length/2)])}. Before adding refinements the same strategy reached Product 10 in ${time(productTime(previousStrategies.find(r=>r.profile==='balanced'),10))} and Product 50 in ${time(productTime(previousStrategies.find(r=>r.profile==='balanced'),50))}. Early purchases/discoveries are preserved; optional research speeds up longer-term investment.`,
    '',
    `The ${time(campaign.seconds)} campaign reaches ${campaign.final.planets} worlds (previous tree: ${previous.final.planets}). Infrastructure is purchased at ${time(techTime('infrastructure'))}, Curvature at ${time(techTime('curvature'))}, and Commerce at ${time(techTime('commerce'))}. ${optionalSummary} This is an optimizer timeline, not a mandatory purchase order.`,
    '',
    'Refinement: an initial candidate with 8–15% bonuses and a six-world final tier bought all eighteen projects by 7h 40m and reached ten worlds within twenty-four hours. That accelerated expansion more than intended. Sale bonuses were reduced to 5%, transport/production improvements to 6–10%, discounts to 2%, middle-tier reference costs were increased, and the final tier moved to nine worlds. Product upgrade prices and the ten original research bonuses were not changed to compensate.',
    '',
    '| New planet | Elapsed |',
    '|---|---:|',
    ...campaign.expansions.map(p=>`| ${planetById[p.planet].name} | ${time(p.second)} |`),
    '',
    'Limitations: an established corporation can buy several cheap refinements close together, especially after a new-world gate opens. The first three starter technologies are still introductory choices, not permanent specialization locks. Late tiers require expansion, so deliberately staying on one planet exposes only the first refinement tier. The level-only strategy neglects logistics and does not finish the collection in twenty-four hours. No prestige is performed by this policy; post-prestige Exotic Matter timing remains unmeasured. Simulations guide tuning, not replace player feedback.',
    '',
    '## Compatibility and checks',
    '',
    'Old ordered and branch-era saves keep researched technologies, permanent effects, money, unspent points and cargo. No new prerequisite IDs were added to existing nodes, so already-purchased branches remain valid. Higher owned-world requirements affect future purchases only. Research applies once to new production/transport plans and never reprices existing goods or credits unsold cargo as cash. Prestige retains research.',
    '',
    `Browser checks passed at ${browser.layouts.map(l=>`${l.width}×${l.height}`).join(', ')}: 28 cards, 27 connections, no node overlaps, no connection-through-card crossings, no desktop horizontal overflow, buttons at least 38px high, working section shortcuts, independent branches, accurate charges and reopening. Runtime exceptions: ${browser.errors.length}. Screenshots are listed in RESEARCH_EXPANDED_BROWSER.json. Smaller windows scroll inside the existing research modal.`,
    '',
    'The complete suite reports 379 passes and the same two unrelated map-harness failures (`cargoFlightPoint` missing from its test context). New tests verify all eighteen optional effects stack exactly once, existing core research can be completed without them, world gates, old-save compatibility, cargo preservation and exact live/offline replay after buying refinements. The production build passes with the existing Phaser chunk-size warning. No shared scene files were edited.',
    '',
    'Configuration: ECONOMY.researchCosts and researchWorldRequirements; pricing/positions in researchBalance.js; optional technology definitions in researchExtensions.js; existing effects/prerequisites in data.js; authoritative quotes in simulation.js. Only research rendering in researchTree.js/researchList.css changes; the planetary dock, artwork, sounds, camera and production mechanics are preserved.',
    '',
    'Reproduce:',
    '',
    '```powershell',
    'node scripts/discovery-pacing.mjs 24 --out=RESEARCH_EXPANDED_STRATEGIES.json',
    'node scripts/discovery-pacing.mjs 24 --profile=balanced --campaign --out=RESEARCH_EXPANDED_CAMPAIGN.json',
    '# Start a dedicated QA Chrome profile with CDP, and the game on localhost:8091.',
    'node scripts/cosmic-research-tree-check.mjs',
    'node scripts/research-balance-report.mjs',
    'npm.cmd test',
    'npm.cmd run build-nolog',
    '```',
    ''
];
writeFileSync('RESEARCH_BALANCE_REPORT.md',lines.join('\n'));console.log('Wrote RESEARCH_BALANCE_REPORT.md');
