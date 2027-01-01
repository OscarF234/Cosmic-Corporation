import {writeFileSync} from 'node:fs';
import {probe} from './sustained-crafting-balance.mjs';

const goal=Number(process.argv.find(a=>a.startsWith('--goal='))?.split('=')[1])||1500;
const hours=Number(process.argv.find(a=>a.startsWith('--hours='))?.split('=')[1])||12;
const results=[];
for(const profile of ['money-only','prepared','reactive','casual']){
    const {diagnostics,...result}=probe(profile,goal,hours*3600);
    if(diagnostics)result.blocked={reason:diagnostics.quote.reason,level:result.level};
    results.push(result);console.log(JSON.stringify(result));
}
// The before file is an archived pre-change observation, never regenerated
// using new formulas. This command updates only the current-economy report.
const output=process.argv.find(a=>a.startsWith('--output='))?.slice('--output='.length)??'docs/progression-pressure-after.json';
writeFileSync(output,JSON.stringify({
    assumptions:`Fresh corporation, one planet, real delivered money, production, shipping, material deductions and research purchases. No boosts, gifted resources or gifted cash. Active policies plan each minute; money-only disables material fees as a cash-curve reference. ${hours}-hour observation cap. Uses the existing sustained-crafting probe.`,results
},null,2)+'\n');
