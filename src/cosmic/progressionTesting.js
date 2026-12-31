import {CosmicSimulation} from './simulation.js';
import {planets,departmentById,research} from './data.js';
import {CRAFTING_RESEARCH} from './craftingResearch.js';
import {LOGISTICS_RECIPES} from './logisticsRecipes.js';
import {addMaterial} from './craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from './save.js';
import {availableTutorials} from './tutorialProgress.js';

// These fixtures are deliberately separate from progression/economy formulas.
// They operate only in the temporary test run, never in the player's save.
export const TEST_MILESTONES=[
    {name:'New corporation',level:1,worlds:1,cash:25,show:['welcome']},
    {name:'First discovery & delivery',level:10,worlds:1,cash:200,show:['products','discovery','deliveries']},
    {name:'Global fleet',level:100,worlds:1,cash:5000,show:['fleet']},
    {name:'First expansion',level:300,worlds:2,cash:1e6,show:['expansion']},
    {name:'Inventory, crafting & research',level:500,worlds:2,cash:1e8,show:['inventory','crafting','research','demands']},
    {name:'Split production',level:2000,worlds:3,cash:1e10,show:['split']},
    {name:'Retail distribution',level:2000,worlds:5,cash:1e12,show:['retail']},
    {name:'Specialized logistics',level:2000,worlds:9,cash:1e15,show:['equipment','demands']},
    {name:'Curvature freight',level:4000,worlds:16,cash:1e30,show:['curvature']}
];

export function createTestMilestone(index){
    const stage=TEST_MILESTONES[index];if(!stage)throw Error('Unknown test milestone.');
    const s=new CosmicSimulation();s.money=stage.cash;
    for(const p of planets.slice(0,stage.worlds)){
        const world=s.planets[p.id],d=world.departments[p.department];world.owned=d.owned=true;
        d.value=p.order===0?stage.level:index>=7?1500:Math.min(stage.level,500);
        d.mastery=s.productMastery(p.id,p.department);
        for(const product of departmentById[p.department].catalog)if(product.unlockLevel<=d.value)s.remember(p.department,product.id);
    }
    s.workshop.unlock(false);
    if(index>=7){
        const pending=CRAFTING_RESEARCH.filter(t=>t.level<=stage.level&&(index===8||t.id!=='network-curvature'));
        while(pending.length){const ready=pending.findIndex(t=>t.requires.every(id=>s.crafting.researched.includes(id)));if(ready<0)break;s.crafting.researched.push(pending.splice(ready,1)[0].id);}
        for(const p of planets.slice(0,stage.worlds)){
            const product=departmentById[p.department].catalog[0],id=`product:${p.department}:${product.id}`;
            if(s.workshop.accessible(id))addMaterial(s.crafting.inventory,id,500,50);
        }
        for(const recipe of LOGISTICS_RECIPES)if(s.workshop.accessible(recipe.id))addMaterial(s.crafting.inventory,recipe.id,200,50);
    }else if(s.crafting.unlocked)addMaterial(s.crafting.inventory,'product:fruit:apple',200,50);
    if(index===8)s.researched=research.slice(0,research.findIndex(t=>t.id==='curvature')+1).map(t=>t.id);
    const budget=s.money;s.money=1e60;
    for(const p of planets.slice(1,stage.worlds)){
        s.network.purchase(p.order>=15?'curvature':'courier');
        s.network.assign(s.logistics.ships.at(-1).id,{source:p.id,destination:'earth'});
    }
    if(index===2){s.network.purchase('courier');s.network.assign(s.logistics.ships.at(-1).id,{source:'venus',destination:'earth'});}
    if(index>=7){s.network.purchase('tanker');s.network.purchase('reefer');s.network.purchase('hauler');}
    s.money=budget;s.evaluateQuests();if(index>0)s.advance(16,{emitEvents:false});s.drainEvents();
    s.tutorial.seen=availableTutorials(s).filter(t=>!stage.show.includes(t.id)).map(t=>t.id);
    return s;
}

export class ProgressionTester {
    constructor(sim,{checkpoint=()=>{},now=()=>Date.now()}={}){this.sim=sim;this.checkpoint=checkpoint;this.now=now;this.active=false;this.index=0;this.original=null;}
    start(){
        if(this.active)return this.move(0);
        const candidate=validateCosmicSave(captureCosmicSave(this.sim,this.now()));
        this.checkpoint();this.original=candidate;this.active=true;
        try{return this.move(0);}catch(error){this.active=false;this.original=null;throw error;}
    }
    move(index){
        if(!this.active)throw Error('Start temporary test mode first.');
        const next=Math.max(0,Math.min(TEST_MILESTONES.length-1,index));
        const candidate=createTestMilestone(next);validateCosmicSave(captureCosmicSave(candidate,this.now()));
        this.sim.restore(candidate.capture());this.sim.clockAnchor=this.now();this.index=next;
        return TEST_MILESTONES[next];
    }
    finish(){
        if(!this.active)return;
        // Time spent testing still earns ordinary offline progress on the real run.
        const result=restoreCosmicSave(this.sim,this.original,this.now());
        this.active=false;this.original=null;return result;
    }
}
