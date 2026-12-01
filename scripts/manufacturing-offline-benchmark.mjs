import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {writeFile} from 'node:fs/promises';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,departmentById,research} from '../src/cosmic/data.js';
import {rawId} from '../src/cosmic/manufacturingRecipes.js';
import {amount} from '../src/cosmic/manufacturingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {ownWorld} from '../tests/helpers/cosmic-fixtures.js';
const seconds=Number(process.env.COSMIC_MANUFACTURING_BENCH_SECONDS??86400);
const simulation=new CosmicSimulation();simulation.researched=research.filter(r=>!r.galaxy).map(r=>r.id);
for(const p of planets){ownWorld(simulation,p.id);const world=simulation.planets[p.id];world.transport=24;world.packaging=10;world.departments[p.department].value=4800;world.departments[p.department].speed=50;simulation.ensureShips(p.id);
    for(const r of departmentById[p.department].catalog)simulation.remember(p.department,r.id);}
simulation.factory.ensureUnlocked(false);
for(const p of planets){const [a,b]=departmentById[p.department].catalog;
    simulation.factory.selectProduction(p.id,rawId(p.department,a.id));
    simulation.factory.setPolicy(rawId(p.department,a.id),'excess',100);simulation.factory.setPolicy(rawId(p.department,b.id),'store');}
simulation.advance(120,{emitEvents:false});
for(const p of planets)simulation.factory.selectProduction(p.id,rawId(p.department,departmentById[p.department].catalog[1].id));
simulation.factory.enqueue('crafted:orchard-salad',40);
const save=validateCosmicSave(captureCosmicSave(simulation,100000)),start=performance.now();
const report=restoreCosmicSave(simulation,save,100000+seconds*1000),milliseconds=Math.round(performance.now()-start);
validateCosmicSave(captureCosmicSave(simulation));
const waiting=Object.values(simulation.planets).flatMap(p=>Object.values(p.departments).flatMap(d=>d.stock)).reduce((n,i)=>n+i.quantity,0);
const inTransit=simulation.cargo.reduce((n,c)=>n+c.quantity,0);
assert.ok(Math.abs(simulation.stats.produced-waiting-inTransit-simulation.stats.delivered)<simulation.stats.produced*1e-9);
assert.equal(amount(simulation.manufacturing.inventory,'crafted:orchard-salad'),40);
const result={seconds:report.seconds,milliseconds,planets:planets.length,ships:simulation.nextCargoId-1,
    inventoryProducts:Object.keys(simulation.manufacturing.inventory).length,crafted:report.manufacturing.crafted,
    earned:report.earned,conservedUnits:true,savedAndValidated:true};
await writeFile('MANUFACTURING_OFFLINE.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
