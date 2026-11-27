import { cargoProfiles } from '../data/businessNetwork.js';
import { departments } from '../data/departments.js';

// Assignments are standing export instructions, independent of infrastructure.
export class ShippingAssignments {
    constructor() { this.items=[]; }
    set(network,{factoryId,marketId,department,productId=null,mode='demand',priority=2,allocation=1,unitsPerMinute=12,minProfit=0}) {
        const factory=network.node(factoryId),market=network.node(marketId);
        if(factory?.kind!=='factory'||!network.active(factory)||market?.kind!=='market'||!Object.hasOwn(cargoProfiles,department))return false;
        if(productId&&!departments.find(d=>d.type===department)?.catalog.some(p=>p.id===productId))return false;
        if(!['demand','fixed','excess'].includes(mode)||![priority,allocation,unitsPerMinute,minProfit].every(Number.isFinite))return false;
        const id=`${factoryId}|${marketId}|${department}|${productId??'*'}`;
        const existing=this.items.find(a=>a.id===id);
        const assignment={id,factoryId,marketId,department,productId,mode,priority:Math.max(0,Math.min(5,Math.floor(priority))),
            allocation:Math.max(.01,Math.min(1,allocation)),unitsPerMinute:Math.max(.01,Math.min(1e6,unitsPerMinute)),minProfit:Math.max(0,minProfit),
            window:existing?.window??0,shipped:existing?.shipped??0};
        if(existing)Object.assign(existing,assignment);else this.items.push(assignment);
        return true;
    }
    remove(id) { const length=this.items.length;this.items=this.items.filter(a=>a.id!==id);return this.items.length!==length; }
    matching(item) { return this.items.filter(a=>a.factoryId===item.factoryId&&a.department===item.department&&(!a.productId||a.productId===item.productId)); }
    available(assignment,elapsed,production) {
        const window=Math.floor(elapsed/60);if(assignment.window!==window){assignment.window=window;assignment.shipped=0;}
        if(assignment.mode==='excess')return Infinity;
        const rate=assignment.mode==='fixed'?assignment.unitsPerMinute:production.filter(p=>p.factoryId===assignment.factoryId&&p.department===assignment.department&&(!assignment.productId||p.productId===assignment.productId)).reduce((s,p)=>s+p.rate*60,0)*assignment.allocation;
        return Math.max(0,rate-assignment.shipped);
    }
    capture() { return this.items.map(a=>({...a})); }
    restore(data) { this.items=data.map(a=>({...a})); }
}
