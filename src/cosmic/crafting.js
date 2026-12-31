import {ECONOMY} from './economyConfig.js';
import {planetById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';
import {materialBandsForPlanet} from './planetMaterialCosts.js';
import {recipeLevelReached,recipeProgressAccessible} from './craftingAccess.js';
import {RAW_MATERIALS,MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES,CRAFTING_RECIPE_DEPTH,rawId} from './craftingRecipes.js';
import {inventoryAmount as held,addMaterial,canConsumeMaterials,consumeMaterials} from './craftingInventory.js';
import {deliveryRevenue} from './boosts.js';
import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,RECIPE_RESEARCH,craftingBonuses,craftingSeconds} from './craftingResearch.js';
import {migrateResearchTree} from './researchTreeMigration.js';
export const createCraftingState=()=>({version:1,researchVersion:1,researchTreeVersion:2,retainedResearch:[],recipeUnlockVersion:1,researched:[],legacyRecipes:[],unlocked:false,autosellDefault:null,allocations:{},profiles:{},policies:{},inventory:{},queue:[],targets:{},nextJob:1,crafted:0});
export class Crafting {
    constructor(simulation){this.sim=simulation;}
    get state(){return this.sim.crafting;}
    get bonuses(){return craftingBonuses(this.state.researched);}
    get slots(){return this.bonuses.stations;}
    seconds(id){return craftingSeconds(RECIPES[id],this.state.researched);}
    researchComplete(id){if(id==='network-curvature'&&this.sim.researched.includes('curvature'))return true;const tech=CRAFTING_RESEARCH_BY_ID[id];return this.state.researched?.includes(id)||!!tech?.recipe&&this.state.legacyRecipes?.includes(tech.recipe);}
    recipeUnlocked(id){const tech=RECIPE_RESEARCH[id];return this.state.legacyRecipes?.includes(id)||!!tech&&this.state.researched?.includes(tech);}
    migrateResearch(){
        migrateResearchTree(this.state);
        if(this.state.researchVersion===undefined){
            const known=(id,seen=new Set())=>{if(seen.has(id))return false;if(RAW_MATERIALS[id])return this.known(id);const r=RECIPES[id];return !!r&&recipeLevelReached(this.sim,r,{legacy:true})&&r.ingredients.every(i=>known(i.id,new Set(seen).add(id)));};
            this.state.legacyRecipes=Object.keys(RECIPES).filter(id=>known(id));
            this.state.researched=[];this.state.researchVersion=1;
        }
        for(const job of this.state.queue)if(job.status==='running'&&job.secondsPerBatch===undefined)
            job.secondsPerBatch=(job.endsAt-job.startedAt)/job.batches;
        for(const job of this.state.queue)if(job.status==='running'&&!job.recipeSnapshot){
            const recipe=RECIPES[job.recipe];
            job.recipeSnapshot={output:recipe.output,ingredients:job.refunds
                ?job.refunds.map(i=>({id:i.id,quantity:i.quantity/job.batches}))
                :recipe.ingredients.map(i=>({...i}))};
        }
    }
    researchOffer(id){
        const tech=CRAFTING_RESEARCH_BY_ID[id];if(!tech)return {canBuy:false};
        const done=!!this.researchComplete(id);
        const missing=tech.requires.find(parent=>!this.researchComplete(parent));
        const level=this.sim.planets[C.planet].departments[C.department].value;
        const world=tech.recipe?(RECIPES[tech.recipe].planetId??C.planet):C.planet;
        const ingredient=tech.recipe?RECIPES[tech.recipe].ingredients.find(i=>RAW_MATERIALS[i.id]&&!this.known(i.id)):null;
        const raw=ingredient&&RAW_MATERIALS[ingredient.id];
        const parent=missing&&CRAFTING_RESEARCH_BY_ID[missing],parentName=parent?.recipe?RECIPES[parent.recipe].name:parent?.name;
        const requirement=!this.state.unlocked?'Open crafting at Verdara level 500':missing?`Research ${parentName}`:!this.sim.planets[world].owned?`Establish ${planetById[world].name}`:raw?`Discover ${raw.name} on ${planetById[raw.planetId].name} (Level ${raw.unlockLevel})`:!tech.recipe&&level<tech.level?`Verdara level ${tech.level}`:'';
        const requirements=this.describe(tech.materials,'crafting'),points=Math.min(this.sim.researchPoints,Math.floor(tech.cost*ECONOMY.quests.researchDiscountCap/ECONOMY.quests.researchPointValue)),cost=tech.cost-points*ECONOMY.quests.researchPointValue;
        return {...tech,cost,points,baseCost:tech.cost,done,requirement,requirements,available:!done&&!requirement,
            canBuy:!done&&!requirement&&this.sim.money>=cost&&requirements.every(i=>!i.missing)&&this.canConsume(tech.materials,'crafting')};
    }
    buyResearch(id){
        const offer=this.researchOffer(id);if(!offer.canBuy||!this.consume(offer.materials,'crafting'))return false;
        this.sim.money-=offer.cost;this.sim.researchPoints-=offer.points;this.state.researched.push(id);
        this.start();this.sim.emit({kind:'research',research:id,workshop:true});return true;
    }
    researchOffers(){return CRAFTING_RESEARCH.map(tech=>this.researchOffer(tech.id));}
    unlock(announce=true){if(this.state.unlocked||this.sim.planets[C.planet].departments[C.department].value<C.unlockLevel)return false;this.state.unlocked=true;if(announce)this.sim.emit({kind:'craftingUnlocked'});return true;}
    known(id){const r=Object.hasOwn(RAW_MATERIALS,id)?RAW_MATERIALS[id]:null;return !!r&&this.sim.planets[r.planetId]?.owned&&(this.sim.planets[r.planetId].departments[r.department].value>=r.unlockLevel||this.sim.discoveries.includes(`${r.department}:${r.productId}`));}
    accessible(id,seen=new Set()){
        if(!this.state.unlocked||seen.has(id)||!Object.hasOwn(MATERIALS,id))return false;if(RAW_MATERIALS[id])return this.known(id);
        const r=RECIPES[id];return recipeProgressAccessible(this.sim,this.state,r,RECIPE_RESEARCH[id]);
    }
    product(id,levelOverride){const r=RAW_MATERIALS[id],level=levelOverride??this.sim.planets[r.planetId].departments[r.department].value;
        const current=this.sim.product(r.planetId,r.department,level);if(current.id===r.productId)return current;
        const tier=this.sim.product(r.planetId,r.department,current.unlockLevel),past=this.sim.product(r.planetId,r.department,Math.min(level,r.unlockLevel));
        const price=Math.min(current.price,past.price*(current.price/tier.price));return {...past,...r,id:r.productId,price,unboostedPrice:price/this.sim.boostBonuses(r.planetId).profit};
    }
    canSplit(world){const p=planetById[world];return !!p&&this.state.unlocked&&this.sim.planets[world]?.owned&&this.sim.planets[world].departments[p.department].value>=C.splitProductionLevel;}
    setAllocations(world,entries){
        if(!this.state.unlocked||!this.sim.planets[world]?.owned||!entries||Array.isArray(entries)||Object.keys(entries).length>50)return false;
        if(!Object.entries(entries).every(([id,p])=>this.known(id)&&RAW_MATERIALS[id].planetId===world&&Number.isFinite(p)&&p>=0&&p<=100)||Object.values(entries).reduce((a,b)=>a+b,0)>100)return false;
        const positive=Object.entries(entries).filter(([,p])=>p>0);
        if(!this.canSplit(world)&&positive.length&&(positive.length!==1||positive[0][1]!==100))return false;
        this.state.allocations[world]=Object.fromEntries(positive);return true;
    }
    reset(world){if(!this.sim.planets[world]?.owned)return false;delete this.state.allocations[world];return true;}
    saveProfile(world){if(!this.sim.planets[world]?.owned)return false;this.state.profiles[world]={...this.state.allocations[world]};return true;}
    restoreProfile(world){return this.setAllocations(world,this.state.profiles[world]??{});}
    allocation(world,level){const d=planetById[world].department,latest=rawId(d,this.sim.product(world,d,level).id),entries={...this.state.allocations[world]};entries[latest]=(entries[latest]??0)+Math.max(0,100-Object.values(entries).reduce((a,b)=>a+b,0));if(!this.canSplit(world)&&Object.keys(entries).length>1){const [id]=Object.entries(entries).sort((a,b)=>b[1]-a[1])[0];return {[id]:100};}return entries;}
    selectProduct(world,id){return this.setAllocations(world,{[id]:100});}
    primaryProduct(world,level){const [id,share]=Object.entries(this.allocation(world,level)).sort((a,b)=>b[1]-a[1])[0];return {id,share,product:this.product(id,level)};}
    outputs(world,base){if(!this.state.allocations[world])return [base];return Object.entries(this.allocation(world)).filter(([,p])=>p>0).map(([id,p])=>({...base,product:this.product(id),quantity:base.quantity*p/100}));}
    saleValue(world,level){if(!this.state.allocations[world]&&!Object.keys(this.state.policies).length&&this.state.autosellDefault!==false)return this.sim.deliveryUnitValue(world,this.sim.product(world,planetById[world].department,level));return Object.entries(this.allocation(world,level)).reduce((n,[id,p])=>{const policy=this.policy(id);return n+(policy.mode==='sell'||policy.mode==='excess'&&held(this.state.inventory,id)>=policy.target?this.sim.deliveryUnitValue(world,this.product(id,level))*p/100:0);},0);}
    policy(id){return this.state.policies[id]??{mode:(this.state.autosellDefault??!!RAW_MATERIALS[id])?'sell':'store',target:0};}
    availableMaterials(){return Object.values(MATERIALS).filter(r=>this.accessible(r.id));}
    autosellSummary(){const items=this.availableMaterials(),selling=items.filter(r=>this.policy(r.id).mode!=='store').length,all=items.length>0&&selling===items.length&&this.state.autosellDefault===true,none=selling===0&&this.state.autosellDefault===false;return {total:items.length,selling,all,mixed:items.length>0&&!all&&!none};}
    toggleAutosell(id,enabled){return typeof enabled==='boolean'&&this.setPolicy(id,enabled?'sell':'store',this.policy(id).target);}
    toggleAllAutosell(enabled){
        if(!this.state.unlocked||typeof enabled!=='boolean')return false;
        this.state.autosellDefault=enabled;
        for(const policy of Object.values(this.state.policies))policy.mode=enabled?'sell':'store';
        this.sim.retailNetwork.invalidate();
        return true;
    }
    settleAutosell(){for(const id of Object.keys(this.state.inventory)){const policy=this.policy(id);if(policy.mode==='store')continue;const quantity=held(this.state.inventory,id)-Math.max(policy.mode==='excess'?policy.target:0,this.sim.retailNetwork.holdTarget(id));if(quantity>0)this.sell(id,quantity);}}
    setPolicy(id,mode,target=0){if(!this.accessible(id)||!['sell','store','excess'].includes(mode)||!Number.isFinite(target)||target<0||target>C.maximumInventory)return false;this.state.policies[id]={mode,target};this.sim.retailNetwork.invalidate();return true;}
    receive(ship,world){let cash=0;for(const item of ship.items){const id=rawId(item.department,item.productId),value=deliveryRevenue(item.value,item.unboostedValue??item.value,this.sim.boostBonuses(world).delivery),p=this.policy(id);
        const target=Math.max(p.mode==='excess'?p.target:0,this.sim.retailNetwork.holdTarget(id));
        const keep=!this.state.unlocked?0:p.mode==='store'?item.quantity:Math.min(item.quantity,Math.max(0,target-held(this.state.inventory,id))),book=value*(keep/item.quantity);
        cash+=keep>0&&addMaterial(this.state.inventory,id,keep,book)?value-book:value;}return cash;}
    sellable(id){return Math.max(0,held(this.state.inventory,id)-Math.max(this.policy(id).mode==='excess'?this.policy(id).target:0,this.sim.retailNetwork.protectedFloor(id)));}
    sell(id,quantity){if(!this.state.unlocked||!canConsumeMaterials(this.state.inventory,[{id,quantity}])||quantity>this.sellable(id))return false;
        const value=consumeMaterials(this.state.inventory,[{id,quantity}]);this.sim.money+=value;this.sim.stats.earned+=value;this.sim.stats.runEarned+=value;if(this.sim.recent.length)this.sim.recent.at(-1).earned+=value;return true;}
    pipeline(id){const r=RAW_MATERIALS[id];if(!r)return held(this.state.inventory,id);const world=this.sim.planets[r.planetId];return held(this.state.inventory,id)+world.departments[r.department].stock.filter(l=>l.productId===r.productId).reduce((n,l)=>n+l.quantity,0)+world.ships.flatMap(s=>s.items).filter(i=>i.department===r.department&&i.productId===r.productId).reduce((n,i)=>n+i.quantity,0);}
    band(level,world=C.planet){return materialBandsForPlanet(world).find(b=>level>=b.from&&level<=b.to);}
    upcoming(level,world=C.planet){level??=this.sim.planets[world].departments[planetById[world].department].value;return materialBandsForPlanet(world).find(b=>b.from>level+1)??null;}
    upgradeMaterials(world,department,level){return this.sim.materialUpgrades&&planetById[world]?.department===department?(this.band(level,world)?.materials??[]):[];}
    describe(needs,use='upgrade'){return needs.map(i=>{const amount=this.sim.retailNetwork.available(i.id,use);return {...i,name:MATERIALS[i.id].name,held:amount,stored:held(this.state.inventory,i.id),reserved:held(this.state.inventory,i.id)-amount,missing:Math.max(0,i.quantity-amount),accessible:this.accessible(i.id)};});}
    canConsume(needs,use='upgrade'){return canConsumeMaterials(this.state.inventory,needs)&&this.sim.retailNetwork.canUse(needs,use);}
    consume(needs,use='upgrade'){return !needs.length||this.canConsume(needs,use)&&consumeMaterials(this.state.inventory,needs)!==null;}
    requirements(id,batches=1){return this.describe((RECIPES[id]?.ingredients??[]).map(i=>({...i,quantity:i.quantity*batches})),'crafting');}
    enqueue(id,batches=1,automatic=false){if(!this.accessible(id)||!RECIPES[id]||!Number.isSafeInteger(batches)||batches<1||batches>C.maxBatch||this.state.queue.length>=C.maxQueue)return false;
        this.state.queue.push({id:this.state.nextJob++,recipe:id,batches,...(automatic?{automatic:true}:{}),status:'waiting',startedAt:0,endsAt:0,value:0});this.start();return true;}
    cancel(id){
        const index=this.state.queue.findIndex(j=>j.id===id);if(index<0)return false;
        const job=this.state.queue[index];
        if(job.status==='running'){
            // Older jobs saved only the combined book value. Preserve that total
            // when returning their inputs; new jobs retain each original lot.
            const needs=(job.recipeSnapshot??RECIPES[job.recipe]).ingredients.map(i=>({...i,quantity:i.quantity*job.batches})),total=needs.reduce((n,i)=>n+i.quantity,0);
            const refunds=job.refunds??needs.map(i=>({...i,value:job.value*(i.quantity/total)}));
            const inventory={...this.state.inventory};
            for(const i of refunds)if(!addMaterial(inventory,i.id,i.quantity,i.value))return false;
            this.state.inventory=inventory;
        }
        // Otherwise a maintain-stock target would recreate the cancelled job.
        delete this.state.targets[job.recipe];
        this.state.queue.splice(index,1);this.start();return true;
    }
    setTarget(id,target){if(!this.accessible(id)||!RECIPES[id]||!Number.isSafeInteger(target)||target<0||target>C.maximumInventory)return false;if(target===0){delete this.state.targets[id];this.state.queue=this.state.queue.filter(j=>!(j.recipe===id&&j.automatic&&j.status==='waiting'));}else this.state.targets[id]=target;this.setPolicy(id,'store');return true;}
    start(){let free=this.slots-this.state.queue.filter(j=>j.status==='running').length;if(free<=0)return;for(const job of this.state.queue){if(free<=0)break;if(job.status!=='waiting'||!this.accessible(job.recipe))continue;const r=RECIPES[job.recipe],needs=r.ingredients.map(i=>({...i,quantity:i.quantity*job.batches}));if(!this.canConsume(needs,'crafting'))continue;
        const estimate=needs.reduce((n,i)=>n+this.state.inventory[i.id].value*(i.quantity/this.state.inventory[i.id].quantity),0);if(estimate>C.maximumValue)continue;
        const refunds=needs.map(i=>({...i,value:this.state.inventory[i.id].value*(i.quantity/this.state.inventory[i.id].quantity)}));
        const value=consumeMaterials(this.state.inventory,needs);job.refunds=refunds;job.recipeSnapshot={output:r.output,ingredients:r.ingredients.map(i=>({...i}))};job.value=value;job.status='running';job.startedAt=this.sim.elapsed;job.secondsPerBatch=this.seconds(job.recipe);job.endsAt=this.sim.elapsed+job.secondsPerBatch*job.batches;free--;}}
    tick(){this.unlock();if(!this.state.unlocked)return;
        for(const job of [...this.state.queue]){
            if(job.status!=='running')continue;
            // A paid batch keeps its original output, inputs and duration even
            // when an update changes the recipe used by future batches.
            const r={...RECIPES[job.recipe],...job.recipeSnapshot};
            // batches, value and refunds describe only the unfinished work.
            // Keeping endsAt as the final deadline also preserves older saves.
            while(job.startedAt+job.secondsPerBatch<=this.sim.elapsed){
                const value=job.value/job.batches;
                if(!addMaterial(this.state.inventory,r.id,r.output,value))break;
                this.state.crafted+=r.output;
                this.sim.retailNetwork.recordCraft(r.id);
                if(job.batches===1){this.state.queue.splice(this.state.queue.indexOf(job),1);break;}
                const remaining=job.batches-1;
                if(job.refunds)job.refunds=job.refunds.map((refund,index)=>({
                    ...refund,quantity:r.ingredients[index].quantity*remaining,
                    value:refund.value-refund.value/job.batches
                }));
                job.value=Math.max(0,job.value-value);job.batches=remaining;
                job.startedAt+=job.secondsPerBatch;
            }
        }
        this.settleAutosell();
        // Deep cross-planet chains can have more recipes than queue slots.
        // Reserve automatic jobs for prerequisites first, so waiting assemblies
        // cannot occupy every slot and prevent their ingredients being queued.
        const targets=Object.entries(this.state.targets).sort(([a],[b])=>CRAFTING_RECIPE_DEPTH[a]-CRAFTING_RECIPE_DEPTH[b]);
        for(const [id,target] of targets){
            const r=RECIPES[id],pending=this.state.queue.filter(j=>j.recipe===id).reduce((n,j)=>n+j.batches*(j.recipeSnapshot?.output??r.output),0),missing=target-held(this.state.inventory,id)-pending;
            if(!r.ingredients.every(i=>this.accessible(i.id)))continue;
            if(missing<=0||this.state.queue.some(j=>j.recipe===id&&j.status==='waiting'))continue;
            if(this.state.queue.length>=C.maxQueue){
                // A player can add an ingredient target after assemblies have
                // already filled the queue. Defer an unstarted automatic job;
                // it consumed nothing and its target will recreate it later.
                const deferred=this.state.queue.filter(j=>j.automatic&&j.status==='waiting'&&CRAFTING_RECIPE_DEPTH[j.recipe]>CRAFTING_RECIPE_DEPTH[id])
                    .sort((a,b)=>CRAFTING_RECIPE_DEPTH[b.recipe]-CRAFTING_RECIPE_DEPTH[a.recipe])[0];
                if(deferred)this.state.queue.splice(this.state.queue.indexOf(deferred),1);
            }
            if(this.state.queue.length<C.maxQueue)this.enqueue(id,Math.min(C.maxBatch,C.repeatBatchLimit,Math.ceil(missing/r.output)),true);
        }
        this.start();
    }
}
