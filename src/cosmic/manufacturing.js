import {planets,planetById,departmentById} from './data.js';
import {MANUFACTURING as M} from './manufacturingConfig.js';
import {RAW_PRODUCTS,RECIPES,RECIPE_BY_ID,RESOURCES,rawId} from './manufacturingRecipes.js';
import {amount,addInventory,canTakeInventory,takeInventory,stockPolicy} from './manufacturingInventory.js';
import {deliveryRevenue} from './boosts.js';

export const createManufacturingState=()=>({version:1,unlocked:false,tokens:0,automation:[],paused:[],
    allocations:{},policies:{},inventory:{},queue:[],repeats:[],supply:{},orders:[],
    completedRecipes:[],nextJob:1,nextOrder:1,nextMarket:0,crafted:0,fulfilled:0,achievements:[]});

export class Manufacturing {
    constructor(simulation){this.sim=simulation;}
    get state(){return this.sim.manufacturing;}
    get slots(){return this.state.automation.includes('workshop')?2:1;}
    enabled(id){return this.state.automation.includes(id)&&!this.state.paused.includes(id);}
    pauseManager(id,paused){
        if(id==='workshop'||!this.state.automation.includes(id))return false;
        this.state.paused=this.state.paused.filter(key=>key!==id);if(paused)this.state.paused.push(id);return true;
    }
    ensureUnlocked(announce=true){
        const s=this.state;
        if(s.unlocked||this.sim.planets[planets[0].id].departments[planets[0].department].value<M.unlockLevel)return false;
        s.unlocked=true;s.nextMarket=this.sim.elapsed+M.market.interval;
        this.generateOrder(RECIPE_BY_ID['crafted:orchard-salad'],true);
        this.sim.evaluateQuests();
        if(announce)this.sim.emit({kind:'manufacturingUnlocked'});
        return true;
    }
    known(id){
        const r=Object.hasOwn(RAW_PRODUCTS,id)?RAW_PRODUCTS[id]:null;
        return !!r&&this.sim.planets[r.planetId]?.owned&&this.sim.discoveries.includes(`${r.department}:${r.productId}`);
    }
    accessible(id,seen=new Set()){
        if(!this.state.unlocked||!Object.hasOwn(RESOURCES,id)||seen.has(id))return false;
        if(RAW_PRODUCTS[id])return this.known(id);
        const recipe=RECIPE_BY_ID[id];if(!recipe)return false;
        const next=new Set(seen).add(id);
        return recipe.ingredients.every(i=>this.accessible(i.id,next));
    }
    resources(){return Object.values(RAW_PRODUCTS).filter(r=>this.sim.discoveries.includes(`${r.department}:${r.productId}`));}
    product(id,levelOverride){
        const r=Object.hasOwn(RAW_PRODUCTS,id)?RAW_PRODUCTS[id]:null;if(!r)return null;
        const level=levelOverride??this.sim.planets[r.planetId].departments[r.department].value;
        const current=this.sim.product(r.planetId,r.department,level);
        if(r.productId===current.id)return current;
        // Upgrades still improve legacy production. Historical product value is
        // discounted against the current tier; lifetime knowledge after prestige
        // never lets a future ingredient sell for more than the current product.
        const tierLevel=departmentById[r.department].catalog.find(p=>p.id===current.id).unlockLevel;
        const tier=this.sim.product(r.planetId,r.department,tierLevel);
        const historical=this.sim.product(r.planetId,r.department,Math.min(level,r.unlockLevel));
        const price=Math.min(current.price,historical.price*current.price/tier.price);
        return {...historical,...r,id:r.productId,price,unboostedPrice:price/this.sim.boostBonuses(r.planetId).profit};
    }
    setAllocations(planetId,allocations){
        if(!this.state.unlocked||!this.sim.planets[planetId]?.owned||!allocations||Array.isArray(allocations))return false;
        const entries=Object.entries(allocations);
        if(entries.length>50||!entries.every(([id,n])=>this.known(id)&&RAW_PRODUCTS[id].planetId===planetId&&Number.isFinite(n)&&n>=0&&n<=100)
            ||entries.reduce((n,[,v])=>n+v,0)>100)return false;
        this.state.allocations[planetId]=Object.fromEntries(entries.filter(([,n])=>n>0));return true;
    }
    resetAllocations(planetId){if(!this.sim.planets[planetId]?.owned)return false;delete this.state.allocations[planetId];return true;}
    selectProduction(planetId,id=null){
        if(!this.sim.planets[planetId]?.owned||id!==null&&(!this.known(id)||RAW_PRODUCTS[id].planetId!==planetId))return false;
        for(const key of Object.keys(this.state.supply))if(RAW_PRODUCTS[key]?.planetId===planetId)delete this.state.supply[key];
        if(id===null)this.resetAllocations(planetId);else this.state.allocations[planetId]={[id]:100};
        return true;
    }
    producing(planetId){return Object.keys(this.allocation(planetId))[0];}
    currentProduct(planetId,level){return this.product(Object.keys(this.allocation(planetId,level))[0],level);}
    allocation(planetId,level,currentProductId){
        const latest=rawId(planetById[planetId].department,currentProductId??this.sim.product(planetId,planetById[planetId].department,level).id);
        const allocation={...this.state.allocations[planetId]};
        if(this.enabled('planner')&&!Object.keys(allocation).length){
            const targets=Object.entries(this.state.supply).filter(([id,n])=>RAW_PRODUCTS[id]?.planetId===planetId&&n>0&&this.known(id)
                &&this.pipeline(id)<n);
            if(targets.length)return {[targets[0][0]]:100};
        }
        const used=Object.values(allocation).reduce((a,b)=>a+b,0);
        allocation[latest]=(allocation[latest]??0)+Math.max(0,100-used);
        // Older split-allocation saves retain their data, but operate one line:
        // the largest effective share wins, including the old unused remainder.
        const selected=Object.entries(allocation).sort((a,b)=>b[1]-a[1])[0]?.[0]??latest;
        return {[selected]:100};
    }
    saleAverage(planetId,level){
        if(!this.state.unlocked&&!this.state.allocations[planetId])return this.sim.deliveryUnitValue(planetId,this.sim.product(planetId,planetById[planetId].department,level));
        return Object.entries(this.allocation(planetId,level)).reduce((sum,[id,share])=>{
            const policy=this.state.policies[id]??{mode:'sell',target:0};
            const sells=policy.mode==='sell'||policy.mode==='excess'&&amount(this.state.inventory,id)>=policy.target;
            return sum+(sells?this.sim.deliveryUnitValue(planetId,this.product(id,level))*share/100:0);
        },0);
    }
    outputs(planetId,base,cache=new Map()){
        if(!this.state.allocations[planetId]&&!this.enabled('planner'))return [base];
        return Object.entries(this.allocation(planetId,undefined,base.product.id)).filter(([,percent])=>percent>0).map(([id,percent])=>{
            if(!cache.has(id))cache.set(id,this.product(id));
            return {...base,product:cache.get(id),quantity:base.quantity*percent/100};
        });
    }
    productionCache(planetId){
        if(!this.state.unlocked&&!this.state.allocations[planetId])return new Map();
        const current=this.sim.product(planetId,planetById[planetId].department);
        const ids=new Set([rawId(planetById[planetId].department,current.id),...Object.keys(this.state.allocations[planetId]??{}),
            ...Object.keys(this.state.supply).filter(id=>RAW_PRODUCTS[id]?.planetId===planetId)]);
        // Snapshot at the same second boundary as the base production plan.
        // Computing a price after tick() increments elapsed would apply expiring
        // boosts differently to live single ticks and long offline advances.
        return new Map([...ids].map(id=>[id,this.product(id)]));
    }
    dynamicAllocation(planetId){return this.enabled('planner')&&Object.keys(this.state.supply).some(id=>RAW_PRODUCTS[id]?.planetId===planetId);}
    setPolicy(id,mode,target=0){
        if(!this.accessible(id)||!['sell','store','excess'].includes(mode)||!Number.isFinite(target)||target<0||target>M.maxInventory)return false;
        this.state.policies[id]={mode,target};
        const excess=amount(this.state.inventory,id)-target;
        if(mode==='excess'&&excess>0)this.sell(id,excess);
        return true;
    }
    credit(value){
        this.sim.money+=value;this.sim.stats.earned+=value;this.sim.stats.runEarned+=value;
        if(this.sim.recent.length)this.sim.recent.at(-1).earned+=value;
    }
    receive(ship,planetId){
        const boost=this.sim.boostBonuses(planetId).delivery;
        if(!this.state.unlocked)return deliveryRevenue(ship.value,ship.items.reduce((n,i)=>n+(i.unboostedValue??i.value),0),boost);
        let revenue=0;
        for(const item of ship.items){
            const id=rawId(item.department,item.productId),value=deliveryRevenue(item.value,item.unboostedValue??item.value,boost);
            const split=stockPolicy(this.state.policies[id],amount(this.state.inventory,id),item.quantity);
            const storeValue=value*(split.stored/item.quantity);
            // Storage saturation falls back to a sale; no cargo is duplicated or lost.
            const stored=split.stored>0&&addInventory(this.state.inventory,id,split.stored,storeValue);
            revenue+=stored?value-storeValue:value;
        }
        return revenue;
    }
    sell(id,quantity){
        if(!this.state.unlocked)return false;
        const policy=this.state.policies[id],held=amount(this.state.inventory,id);
        // An excess target is also a reserve against manual/automatic sales.
        if(quantity>held-(policy?.mode==='excess'?policy.target:0))return false;
        const heldLot=this.state.inventory[id];
        if(!heldLot||!this.canCredit(heldLot.value*(quantity/heldLot.quantity)))return false;
        const lot=takeInventory(this.state.inventory,id,quantity);if(!lot)return false;
        this.credit(lot.value);this.sim.emit({kind:'inventorySale',value:lot.value});return true;
    }
    pipeline(id){
        const r=Object.hasOwn(RAW_PRODUCTS,id)?RAW_PRODUCTS[id]:null;if(!r)return amount(this.state.inventory,id);
        const p=this.sim.planets[r.planetId];
        return amount(this.state.inventory,id)+p.departments[r.department].stock.filter(l=>l.productId===r.productId).reduce((n,l)=>n+l.quantity,0)
            +p.ships.flatMap(s=>s.items).filter(i=>i.productId===r.productId&&i.department===r.department).reduce((n,i)=>n+i.quantity,0);
    }
    requirements(id,quantity=1){
        const recipe=Object.hasOwn(RECIPE_BY_ID,id)?RECIPE_BY_ID[id]:null;if(!recipe)return [];
        return recipe.ingredients.map(i=>{const required=i.quantity*quantity,held=amount(this.state.inventory,i.id);
            return {...i,name:RESOURCES[i.id].name,required,held,missing:Math.max(0,required-held),planetId:RAW_PRODUCTS[i.id]?.planetId};});
    }
    enqueue(id,quantity=1){
        if(!this.accessible(id)||!RECIPE_BY_ID[id]||!Number.isInteger(quantity)||quantity<1||quantity>M.maxBatch||this.state.queue.length>=M.maxQueue)return false;
        this.state.queue.push({id:this.state.nextJob++,recipe:id,quantity,status:'waiting',startedAt:0,endsAt:0,value:0});
        this.startJobs();return true;
    }
    cancel(id){
        const index=this.state.queue.findIndex(j=>j.id===id&&j.status==='waiting');
        if(index<0)return false;this.state.queue.splice(index,1);return true;
    }
    startJobs(){
        let free=this.slots-this.state.queue.filter(j=>j.status==='running').length;
        for(const job of this.state.queue){
            if(free<=0)break;if(job.status!=='waiting')continue;
            const req=this.requirements(job.recipe,job.quantity);
            if(!this.accessible(job.recipe)||req.some(i=>i.missing>0||!canTakeInventory(this.state.inventory,i.id,i.required)))continue;
            const cost=req.reduce((n,i)=>n+(this.state.inventory[i.id].value*(i.required/i.held)),0)*M.craftedValueGain;
            if(!Number.isFinite(cost)||cost>M.maximumValue)continue;
            for(const i of req)takeInventory(this.state.inventory,i.id,i.required);
            job.status='running';job.startedAt=this.sim.elapsed;job.endsAt=this.sim.elapsed+RECIPE_BY_ID[job.recipe].seconds*job.quantity;job.value=cost;free--;
        }
    }
    setRepeat(id,enabled){
        if(!this.state.automation.includes('repeat')||!this.accessible(id)||!RECIPE_BY_ID[id])return false;
        this.state.repeats=this.state.repeats.filter(r=>r!==id);if(enabled)this.state.repeats.push(id);return true;
    }
    rawRequirements(id,quantity=1,out={}){
        if(!Object.hasOwn(RESOURCES,id))return out;
        if(RAW_PRODUCTS[id])out[id]=(out[id]??0)+quantity;
        else for(const i of RECIPE_BY_ID[id].ingredients)this.rawRequirements(i.id,quantity*i.quantity,out);
        return out;
    }
    planSupply(id,quantity=1,automated=false){
        if(!this.accessible(id)||!RECIPE_BY_ID[id]||!Number.isInteger(quantity)||quantity<1||quantity>M.maxBatch
            ||automated&&!this.state.automation.includes('planner'))return false;
        // A former intermediate may still have a small excess-sale target.
        // Planning it as the final output must keep the whole requested batch.
        this.setPolicy(id,'store');
        const raw=this.rawRequirements(id,quantity),groups={};
        for(const [resource,n] of Object.entries(raw)){
            const world=RAW_PRODUCTS[resource].planetId;(groups[world]??=[]).push([resource,n]);
            this.setPolicy(resource,'excess',Math.max(n,this.state.policies[resource]?.target??0));
            if(automated)this.state.supply[resource]=n;
        }
        // An explicit plan replaces only the supplying planets' allocations.
        for(const [world,entries] of Object.entries(groups)){
            const next=entries.find(([resource,n])=>this.pipeline(resource)<n);
            if(automated||!next)this.resetAllocations(world);
            else this.selectProduction(world,next[0]);
        }
        const add=(id,q)=>{for(const i of RECIPE_BY_ID[id].ingredients)if(RECIPE_BY_ID[i.id]){
            add(i.id,q*i.quantity);this.setPolicy(i.id,'excess',Math.max(q*i.quantity,this.state.policies[i.id]?.target??0));
            if(automated)this.state.supply[i.id]=Math.max(q*i.quantity,this.state.supply[i.id]??0);
        }};
        add(id,quantity);
        return true;
    }
    buyAutomation(id){
        const upgrade=M.automation.find(u=>u.id===id);
        if(!this.state.unlocked||!upgrade||this.state.automation.includes(id)||this.state.tokens<upgrade.cost)return false;
        this.state.tokens-=upgrade.cost;this.state.automation.push(id);return true;
    }
    baseline(){return planets.filter(p=>this.sim.planets[p.id].owned).reduce((n,p)=>n+Math.min(this.sim.rate(p.id,p.department),this.sim.transport(p.id).throughput)
        *this.sim.deliveryUnitValue(p.id,this.sim.product(p.id,p.department)),0);}
    estimate(id,quantity=1){
        const raw=this.rawRequirements(id,quantity),byWorld={};
        for(const [key,n] of Object.entries(raw)){const r=RAW_PRODUCTS[key];byWorld[r.planetId]=(byWorld[r.planetId]??0)+n;}
        const supply=Math.max(0,...Object.entries(byWorld).map(([world,n])=>n/Math.min(this.sim.rate(world,planetById[world].department),this.sim.transport(world).throughput)+this.sim.transport(world).interval));
        const craft=(key,q)=>RECIPE_BY_ID[key]?RECIPE_BY_ID[key].seconds*q+RECIPE_BY_ID[key].ingredients.reduce((n,i)=>n+craft(i.id,q*i.quantity),0):0;
        return {supplySeconds:supply,craftSeconds:craft(id,quantity),seconds:supply+craft(id,quantity)};
    }
    generateOrder(recipe,starter=false){
        if(!recipe||!this.accessible(recipe.id)||this.state.orders.length>=M.market.slots)return false;
        const serial=this.state.nextOrder++,tier=starter?0:(serial-1)%M.market.quantities.length,quantity=M.market.quantities[tier];
        const estimate=this.estimate(recipe.id,quantity);
        const raw=this.rawRequirements(recipe.id,quantity),ingredientValue=Object.entries(raw).reduce((n,[id,q])=>n+this.product(id).price*q,0);
        const seconds=Math.min(M.market.rewardSecondsMax,Math.max(M.market.rewardSecondsMin,estimate.seconds*M.market.planningReward));
        const types=Object.keys(M.market.rewardTypes);
        const rewardType=starter?'supply':types[(serial+Math.floor(serial/types.length))%types.length];
        const type=M.market.rewardTypes[rewardType];
        const cash=Math.min(M.maximumValue,(this.baseline()*seconds+ingredientValue*M.market.ingredientReward)*type.cash);
        this.state.orders.push({id:serial,recipe:recipe.id,quantity,cash,tokens:starter?M.market.starterTokens:M.market.tokens[tier]*type.tokens,
            rewardType,createdAt:this.sim.elapsed,difficulty:tier});return true;
    }
    fulfill(id,automatic=false){
        const order=this.state.orders.find(o=>o.id===id);if(!order||!this.accessible(order.recipe))return false;
        if(!this.canCredit(order.cash))return false;
        const policy=this.state.policies[order.recipe];
        if(automatic&&policy?.mode==='excess'&&amount(this.state.inventory,order.recipe)-order.quantity<policy.target)return false;
        const lot=takeInventory(this.state.inventory,order.recipe,order.quantity);if(!lot)return false;
        this.state.orders=this.state.orders.filter(o=>o.id!==id);this.credit(order.cash);this.state.tokens+=order.tokens;this.state.fulfilled++;
        this.sim.emit({kind:'marketOrder',cash:order.cash,tokens:order.tokens});this.sim.evaluateQuests();return true;
    }
    canCredit(value){return Number.isFinite(value)&&value>=0&&[this.sim.money,this.sim.stats.earned,this.sim.stats.runEarned].every(n=>n+value<=M.maximumValue);}
    fairLoading(planetId){return this.state.unlocked&&(!!this.state.allocations[planetId]
        ||Object.keys(this.state.policies).some(id=>RAW_PRODUCTS[id]?.planetId===planetId));}
    dismiss(id){const index=this.state.orders.findIndex(o=>o.id===id);if(index<0)return false;this.state.orders.splice(index,1);return true;}
    tick(){
        this.ensureUnlocked();if(!this.state.unlocked)return;
        const s=this.state,craftedBefore=s.crafted;
        for(const job of [...s.queue])if(job.status==='running'&&job.endsAt<=this.sim.elapsed){
            if(!addInventory(s.inventory,job.recipe,job.quantity,job.value))continue;
            s.queue.splice(s.queue.indexOf(job),1);s.crafted+=job.quantity;
            if(!s.completedRecipes.includes(job.recipe))s.completedRecipes.push(job.recipe);
            const policy=s.policies[job.recipe];
            if(policy?.mode==='sell')this.sell(job.recipe,job.quantity);
            else if(policy?.mode==='excess'){
                const excess=amount(s.inventory,job.recipe)-policy.target;if(excess>0)this.sell(job.recipe,excess);
            }
        }
        if(s.crafted!==craftedBefore)this.sim.evaluateQuests();
        this.startJobs();
        // Background repeats never fill a queue or consume ingredients twice.
        const automatic=[...(this.enabled('repeat')?s.repeats:[]),...(this.enabled('planner')?Object.keys(s.supply).filter(id=>RECIPE_BY_ID[id]&&amount(s.inventory,id)<s.supply[id]):[])];
        if(s.queue.filter(j=>j.status==='running').length<this.slots)for(const id of new Set(automatic)){
            if(s.queue.length>=M.maxQueue||s.queue.some(j=>j.recipe===id)||this.requirements(id).some(i=>i.missing>0))continue;
            this.enqueue(id,1);if(s.queue.filter(j=>j.status==='running').length>=this.slots)break;
        }
        if(this.enabled('orders'))for(const order of [...s.orders])this.fulfill(order.id,true);
        for(const a of M.achievements)if(!s.achievements.includes(a.id)&&s.crafted>=(a.crafted??0)&&s.fulfilled>=(a.orders??0)){
            s.achievements.push(a.id);s.tokens+=a.tokens;this.sim.emit({kind:'manufacturingAchievement',name:a.id,tokens:a.tokens});
        }
        if(this.sim.elapsed>=s.nextMarket){
            const accessible=RECIPES.filter(r=>this.accessible(r.id));
            for(let n=s.orders.length;n<M.market.slots;n++)if(accessible.length)this.generateOrder(accessible[(s.nextOrder*7+n)%accessible.length]);
            s.nextMarket=this.sim.elapsed+M.market.interval;
        }
    }
    resetForPrestige(){
        const {tokens,automation,paused,achievements,crafted,fulfilled,completedRecipes}=this.state;
        this.sim.manufacturing={...createManufacturingState(),tokens,automation:[...automation],paused:[...paused],achievements:[...achievements],completedRecipes:[...completedRecipes],crafted,fulfilled};
    }
}
