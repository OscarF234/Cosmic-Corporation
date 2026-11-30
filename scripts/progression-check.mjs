import { pathToFileURL } from 'node:url';
import { runEconomyStrategy } from './economy-strategies.mjs';
export const runProgressionProbe = ({minutes=60,breadth=true,decisionsEvery=10}={}) =>
    runEconomyStrategy({minutes,strategy:breadth?'balanced':'levels',decisionSeconds:decisionsEvery});
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
    const result=runProgressionProbe({minutes:Number(process.argv[2]??60)});
    console.table(result.snapshots);console.log(result.cadence,result.expansion,result.warnings);
}
