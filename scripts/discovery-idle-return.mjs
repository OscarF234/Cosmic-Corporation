import {writeFileSync} from 'node:fs';
import {discoveryProbe} from './discovery-pacing.mjs';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';
const run=discoveryProbe({profile:'balanced',seconds:86400,stopAtProduct:20,captureEnd:true});
const returning=new CosmicSimulation(),report=restoreCosmicSave(returning,run.endSave,run.endSave.savedAt+8*3600000);
const quote=returning.quote('venus','fruit','level','max');
const checkpoint=captureCosmicSave(returning,run.endSave.savedAt+8*3600000),again=new CosmicSimulation();
const duplicate=restoreCosmicSave(again,checkpoint,checkpoint.savedAt);
const result={fromProduct:20,departureSecond:run.products.at(-1).second,awaySeconds:8*3600,
    earned:report.earned,delivered:report.delivered,availableLevels:quote.count,availableLevelCost:quote.cost,
    levelBefore:returning.planets.venus.departments.fruit.value,cash:returning.money,duplicatePayout:duplicate.earned};
const out=process.argv.find(arg=>arg.startsWith('--out='))?.slice(6)??'DISCOVERY_IDLE_RETURN.json';
writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
