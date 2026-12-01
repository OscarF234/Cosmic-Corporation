// Uses real production, integral ship cycles, delivery policies, queues and orders.
// Fixed progression fixtures isolate this optional loop's opportunity cost.
import {writeFile,readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,departmentById,research} from '../src/cosmic/data.js';
import {RAW_PRODUCTS,RECIPE_BY_ID,RECIPES} from '../src/cosmic/manufacturingRecipes.js';
import {MANUFACTURING as M} from '../src/cosmic/manufacturingConfig.js';
import {PACKAGING} from '../src/cosmic/packaging.js';
import {amount} from '../src/cosmic/manufacturingInventory.js';
import {captureCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {ownWorld} from '../tests/helpers/cosmic-fixtures.js';
const seconds=Number(process.env.COSMIC_MANUFACTURING_SECONDS??21600);
function fixture(worlds){const s=new CosmicSimulation();if(worlds>1)s.researched=research.filter(r=>['production','capacity','charter','materials','drives','catalog'].includes(r.id)).map(r=>r.id);
    for(const [i,p] of planets.slice(0,worlds).entries()){
        ownWorld(s,p.id);const d=s.planets[p.id].departments[p.department];d.value=worlds===1?500:900-i*150;
        for(const r of departmentById[p.department].catalog)if(r.unlockLevel<=d.value)s.remember(p.department,r.id);
        if(worlds>1){s.planets[p.id].packaging=2;s.planets[p.id].transport=PACKAGING.fleetTargets[2];d.speed=PACKAGING.efficiencyTargets[2];s.ensureShips(p.id);}
    }s.factory.ensureUnlocked();return s;}
function queueChain(s,id,quantity){
    for(const i of RECIPE_BY_ID[id].ingredients)if(RECIPE_BY_ID[i.id])queueChain(s,i.id,i.quantity*quantity);
    const queued=s.manufacturing.queue.filter(j=>j.recipe===id).reduce((n,j)=>n+j.quantity,0);
    const missing=Math.max(0,Math.ceil(quantity-amount(s.manufacturing.inventory,id)-queued));if(missing)s.factory.enqueue(id,Math.min(M.maxBatch,missing));
}
function resetSupply(s){s.manufacturing.supply={};for(const p of planets.filter(p=>s.planets[p.id].owned))s.factory.resetAllocations(p.id);
    for(const id of Object.keys(s.manufacturing.policies))if(RAW_PRODUCTS[id])s.factory.setPolicy(id,'sell');}
function steerProduction(s){
    const needs={};
    for(const job of s.manufacturing.queue.filter(j=>j.status==='waiting'))for(const i of RECIPE_BY_ID[job.recipe].ingredients)
        if(RAW_PRODUCTS[i.id])needs[i.id]=(needs[i.id]??0)+i.quantity*job.quantity;
    for(const p of planets.filter(p=>s.planets[p.id].owned)){
        const next=Object.entries(needs).find(([id,n])=>RAW_PRODUCTS[id].planetId===p.id&&s.factory.pipeline(id)<n);
        if(next){s.factory.selectProduction(p.id,next[0]);s.factory.setPolicy(next[0],'excess',next[1]);}
        else s.factory.resetAllocations(p.id);
    }
}
function run(worlds,strategy){const s=fixture(worlds),start=performance.now();let active=null,firstCraft=null,firstOrder=null,actions=0,diverted=0;
    const cadence=strategy==='active'?15:300;
    for(let at=0;at<seconds;at+=15){
        if(strategy!=='autosell'&&at%cadence===0){
            if(strategy==='managed')for(const id of ['planner','orders','workshop','repeat'])if(!s.manufacturing.automation.includes(id)&&s.factory.buyAutomation(id))actions++;
            if(active&&!s.manufacturing.orders.some(o=>o.id===active)){resetSupply(s);active=null;}
            for(const order of [...s.manufacturing.orders])if(s.factory.fulfill(order.id)){actions++;resetSupply(s);active=null;}
            if(!active){const order=[...s.manufacturing.orders].sort((a,b)=>s.factory.estimate(a.recipe,a.quantity).seconds-s.factory.estimate(b.recipe,b.quantity).seconds)[0];
                if(order){s.factory.planSupply(order.recipe,order.quantity,strategy==='managed'&&s.factory.enabled('planner'));queueChain(s,order.recipe,order.quantity);active=order.id;actions++;}}
            if(s.factory.enabled('planner')&&active){const order=s.manufacturing.orders.find(o=>o.id===active);if(order)s.factory.planSupply(order.recipe,order.quantity,true);}
            if(!s.factory.enabled('planner'))steerProduction(s);
        }
        if(active)diverted+=15;s.advance(Math.min(15,seconds-at),{emitEvents:false});s.drainEvents();
        if(firstCraft===null&&s.manufacturing.crafted)firstCraft=s.elapsed;
        if(firstOrder===null&&s.manufacturing.fulfilled)firstOrder=s.elapsed;
    }
    validateCosmicSave(captureCosmicSave(s));
    return {worlds,strategy,seconds,earned:s.stats.earned,orders:s.manufacturing.fulfilled,crafted:s.manufacturing.crafted,tokens:s.manufacturing.tokens,
        firstCraft,firstOrder,planningActions:actions,divertedSeconds:diverted,queue:s.manufacturing.queue.length,managers:s.manufacturing.automation,runMilliseconds:Math.round(performance.now()-start)};
}
const results=[];
for(const worlds of [1,3])for(const strategy of ['autosell','active','casual','managed']){
    const result=run(worlds,strategy);results.push(result);console.log(JSON.stringify(result));
}
for(const r of results){const baseline=results.find(b=>b.worlds===r.worlds&&b.strategy==='autosell');r.incomeRatio=r.earned/baseline.earned;}
const balance={config:M,recipeCount:RECIPES.length,results};await writeFile('MANUFACTURING_BALANCE.json',JSON.stringify(balance,null,2));
const time=value=>value===null?'—':`${value}s`;
const rows=results.map(r=>`| ${r.worlds} | ${r.strategy} | ${r.orders} | ${r.crafted} | ${r.tokens} | ${r.incomeRatio.toFixed(2)}× | ${time(r.firstCraft)} | ${time(r.firstOrder)} | ${r.planningActions} |`).join('\n');
let report=`# Manufacturing & Earth market\n\nOptional system, unlocked at Verdara Product Level ${M.unlockLevel}. ${RECIPES.length} playable recipes use stable catalog IDs. Products and crafted goods have separate ID namespaces.\n\n## Simulation\n\n${seconds/3600}-hour fixed-development fixtures, no temporary boosts, no free ingredients or token grants, no planetary purchases during the run. One-world fixture: Verdara level 500, original fleet. Three-world fixture: levels 900/750/600, Packaging & Shipping 2, six early research nodes. All strategies use actual deliveries and the same crafting/order code as the game. Active checks every 15 seconds; casual checks every five minutes. Both plan ingredients, queue dependency chains, fulfill orders and return capacity to the newest product. The managed strategy checks every five minutes and hires managers using only earned tokens; no automation is granted free. Autosell ignores manufacturing. These isolate contract economics; they are not full campaign pacing forecasts.\n\n| Worlds | Strategy | Orders | Crafted | Tokens | Income vs autosell | First craft | First order | Planning actions |\n|---|---|---:|---:|---:|---:|---:|---:|---:|\n${rows}\n\n## Rules and tuning\n\n- Each planet produces one discovered product at 100% capacity. Default production follows the newest discovery; clicking the product artwork selects an older product. Legacy split-allocation saves select the largest effective share. Production and cargo are never duplicated. Previously discovered products on owned planets remain available, including lifetime knowledge after prestige. Historical product valuation is preserved.\n- Delivered units are either sold or stocked. Inventory retains weighted delivery book value, including boosts applied at production/delivery exactly once. Manual selling never reprices goods at a later product tier. Excess targets reserve stock from sales; crafting may consume reserved ingredients.\n- Batches consume all ingredients when a workshop starts. One workshop initially; an independent second workshop costs 12 tokens. Missing jobs wait without consuming stock and allow ready jobs to run. Completed goods store automatically unless an explicit autosell policy is set. Cancellation applies only to jobs that have not started.\n- Craft durations range from 20 seconds to 70 minutes per unit. Batch duration scales linearly. Craft book value is ingredient book value ×1.15; chains add value only through actual workshop time.\n- Three order slots, refreshed every 30 minutes. Orders never expire, and full boards remain stable. Dismissal is free but does not trigger immediate rerolls. Deterministic selection cannot be rerolled by reloading. Only recipes with all supplying planets owned and ingredients discovered are eligible.\n- Payout quotes are fixed at offer time: baseline delivered-capacity income ×90–600 seconds (estimated chain work ×0.8, bounded to that range), plus ingredient reference value ×1.5. Baseline uses full newest-product autosell production constrained by real shipping throughput. It does not assume stockpiled goods are spendable money. Quotes cannot be raised by switching allocations; ordinary temporary boosts are included if active at quotation.\n- Order quantities 3/5/8 and base token rewards 3/5/8, modified by contract type. Achievements award 2/5/12 tokens at 1/25/250 crafted units, plus 10 for ten orders. Automation costs: repeat manager 6, second workshop 12, supply manager 15, automatic orders 18 tokens. Managers are permanent and each purchases once. No paid or randomized rewards.\n- Supply automation switches between missing raw ingredients sequentially and crafts necessary intermediate goods. A manual product selection takes priority and clears raw manager targets on that planet. Repeats yield to queued jobs; automatic orders respect reserved crafted stock. All can run offline.\n- Save data is additive and optional for older saves. Strict validation rejects invalid IDs, quantities, overallocated production, duplicate jobs/orders, and inconsistent job times. Saves keep allocations, inventory book values, jobs, orders, managers and tokens. Existing clock protections, checkpointing and 24-hour offline limit remain in force. Offline simulation uses the existing one-second economic network ticks, not rendering frames; crafting work is processed only at job start/completion boundaries.\n- Prestige retains tokens, managers, achievements, lifetime manufacturing totals and lifetime discoveries. Inventories, queues, production policies, allocations and orders reset, and manufacturing reopens at level 500. The prestige panel states this explicitly.\n\n## Limitations and playtesting\n\nNo baseline progression formulas, product lists, artwork, planetary dock layout or camera behavior were changed. All 54 recipes are reachable and exercised by tests. Recipe ingredient quantities, durations, queue limits, order refresh/rewards and manager costs remain candidate settings in the manufacturing configuration/catalog. Human playtesting should judge the planning workload, reward cadence and late-chain durations. Fixed fixtures cannot establish long-term campaign pacing. The maximum-load 24-hour offline replay is still a performance stress case; see its measured runtime below. Automation intentionally arrives gradually; advanced token uses such as shipyards are future extensions.\n`;

report += `
## Refinements and findings

The current UI uses one product per planet, replacing the earlier split-allocation prototype. Manual strategies switch to the next missing ingredient on their next check; the supply manager switches automatically. The timings and ratios below reflect this sequential production model. Earth only hosts Custom Orders; the Manufacturing button below Research opens recipes and queues. Product selection and stock policies are available by clicking a planet's product illustration.

Configured manufacturing planets use fair cargo loading so small ingredient lots cannot starve behind a huge latest-product backlog. Untouched planets retain their original loading behavior. A regression test verifies identical normal production, cargo timing and cash when manufacturing is ignored.

One-world cash relative to autosell: active ${results.find(r=>r.worlds===1&&r.strategy==='active').incomeRatio.toFixed(2)}x, casual ${results.find(r=>r.worlds===1&&r.strategy==='casual').incomeRatio.toFixed(2)}x, managed ${results.find(r=>r.worlds===1&&r.strategy==='managed').incomeRatio.toFixed(2)}x. Three-world cash relative to autosell: active ${results.find(r=>r.worlds===3&&r.strategy==='active').incomeRatio.toFixed(2)}x, casual ${results.find(r=>r.worlds===3&&r.strategy==='casual').incomeRatio.toFixed(2)}x, managed ${results.find(r=>r.worlds===3&&r.strategy==='managed').incomeRatio.toFixed(2)}x. Corporate Tokens are additional to these cash results. The managed strategy attempts manager purchases using earned rewards; the JSON lists managers actually obtained.

Four selected one-time manufacturing quests contribute 1/2/5/8 tokens for opening the division, the first order, 50 crafted goods and 25 orders. The first order and trade quests also reward 3/2 research points. Quest claims and achievements survive prestige, so these cannot be farmed repeatedly through resets. Repeating, supply and market managers can be paused independently; running batches continue.

Risks for human playtesting: late multi-stage batches can take several sessions, the 30-minute board refresh may feel sparse after the introductory order, and fixed global-income quotes deliberately make old, simple recipes useful even after expanding. Base time-based fees are bounded to 600 seconds of corporate income before contract type. Wholesale contracts double cash and award no tokens; Corporate commissions exchange cash for triple tokens; supply contracts award both. Ingredient-value compensation is separate. This budgets optional rewards rather than limiting production or profit multipliers. Very long recipes primarily offer manufacturing goals and token progression rather than guaranteed best cash per workshop-minute. Tune durations, quantities, board cadence and quote weights if later chains are rarely chosen.
`;
for(const [file,title] of [['MANUFACTURING_OFFLINE.json','Offline stress check'],['MANUFACTURING_VERIFICATION.json','Verification']]) {
    try {const result=JSON.parse(await readFile(file,'utf8'));report+=`
## ${title}

\`\`\`json
${JSON.stringify(result,null,2)}
\`\`\`
`;} catch(error) {if(error.code!=='ENOENT')throw error;}
}
report += `
Reproduce with:

- \`node scripts/manufacturing-balance.mjs\`
- \`node scripts/manufacturing-offline-benchmark.mjs\`
- \`node scripts/cosmic-manufacturing-check.mjs\` (dedicated QA profile, CDP 9229, local server 8091)
- \`node --test tests/cosmic-manufacturing.test.js\`
- \`npm.cmd test\` and \`npm.cmd run build-nolog\`
`;
await writeFile('MANUFACTURING_REPORT.md',report);
