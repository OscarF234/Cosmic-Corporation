import {ECONOMY} from './economyConfig.js';
import {planets,planetById} from './data.js';
import {LOGISTICS,SHIP_TYPES,SHIP_EQUIPMENT,planetIdentity,planetSupplyMaterials,SUPPLIES,shipCargoTypes,shipmentCargoType} from './interplanetaryConfig.js';
import {RAW_MATERIALS,MATERIALS} from './craftingRecipes.js';
import {addMaterial,consumeMaterials} from './craftingInventory.js';
import {researchInvestment} from './researchBalance.js';
import {migrateLocalSupplies,localSupplyQuantity,usePlanetSupply,planetSupplyOffer} from './planetSupplies.js';

export const createLogisticsState=()=>({version:1,seed:19691,clockOffset:0,ships:[],demands:{},localSupplyVersion:1,supplyInventory:{},supplyUses:{}});
const hash=(seed,id,cycle)=>{let n=seed>>>0;for(const c of `${id}:${cycle}`)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;};
const emptyFlight=(id,planetId,now)=>({id,planetId,state:'loading',departedAt:now,arrivesAt:now,readyAt:now+LOGISTICS.loadingSeconds,quantity:0,value:0,items:[]});

// The fleet is the canonical owner of vessels. Planet.ships is a compatibility
// view for existing inventory, reporting and old saves, never another fleet.
export class InterplanetaryNetwork {
    constructor(sim){this.sim=sim;}
    get state(){return this.sim.logistics;}
    migrate(){
        if(!this.sim.logistics){
            this.sim.logistics=createLogisticsState();
            for(const p of planets)for(const old of this.sim.planets[p.id].ships){
                this.state.ships.push({...old,type:'courier',level:1,equipment:[],source:p.id,destination:'earth',mode:'export',materialId:null,availableAt:0,legacyPermit:true,legacySource:p.id});
            }
        }
        this.state.clockOffset??=0;migrateLocalSupplies(this.state);this.syncPlanetViews();
    }
    skipTime(seconds){
        if(seconds<=0)return;this.state.clockOffset+=Math.floor(seconds);
        for(const d of Object.values(this.state.demands))d.bonusUntil=Math.max(0,d.bonusUntil-Math.floor(seconds));
        for(const uses of Object.values(this.state.supplyUses))for(const use of Object.values(uses))use.bonusUntil=Math.max(0,use.bonusUntil-Math.floor(seconds));
    }
    syncPlanetViews(){
        for(const p of Object.values(this.sim.planets))p.ships=[];
        for(const ship of this.state.ships)if(ship.source)this.sim.planets[ship.planetId].ships.push(ship);
    }
    addStarter(){
        const id=this.sim.nextCargoId++,planetId=planets[0].id;
        this.state.ships.push({...emptyFlight(id,planetId,this.sim.elapsed),type:'courier',level:1,equipment:[],source:planetId,destination:'earth',mode:'export',materialId:null,availableAt:0,readyAt:this.sim.elapsed+ECONOMY.fleet.departureDelay});
        this.syncPlanetViews();this.demand(planetId);
    }
    equipment(ship){return new Set([...SHIP_TYPES[ship.type].equipment,...ship.equipment]);}
    assigned(world){return this.state.ships.filter(s=>s.source===world&&s.mode==='export'&&!s.retire);}
    compatibility(ship,source,destination,mode,materialId){
        if(!['export','supply'].includes(mode))return 'Choose an export or resource supply policy';
        if(!['earth',...planets.map(p=>p.id)].includes(source)||source!=='earth'&&!this.sim.planets[source]?.owned)return 'Source is not established';
        if(destination===source||destination!=='earth'&&!this.sim.planets[destination]?.owned)return 'Choose a different established destination';
        if(mode==='export'&&(source==='earth'||destination!=='earth'))return 'Exports travel from a production planet to Earth';
        if(mode==='supply'&&(destination==='earth'||!MATERIALS[materialId]))return 'Select a requested resource and destination';
        const equipment=this.equipment(ship);
        const distant=[source,destination].some(id=>planetById[id]?.order>=15);
        if(distant&&!(ship.legacyPermit&&source===ship.legacySource&&destination==='earth')&&!equipment.has('curvature'))return 'Requires curvature propulsion equipment';
        if(mode==='supply'){
            if(!planetSupplyMaterials(planetById[destination]).includes(materialId))return 'This planet does not use that supply';
            if(!this.sim.workshop.accessible(materialId))return 'Discover and research this resource first';
            if(source!=='earth'&&RAW_MATERIALS[materialId]?.planetId!==source)return 'This source does not manufacture that resource; use Earth inventory';
            if(materialId===SUPPLIES.water&&!equipment.has('water'))return 'Requires sealed water tanks or a water tanker';
        }
        return '';
    }
    assignmentOffer(id,{source,destination,mode='export',materialId=null}){
        const ship=this.state.ships.find(s=>s.id===id);
        if(!ship||ship.retire)return {canAssign:false,reason:'Ship is unavailable or retiring'};
        if(mode==='export')materialId=null;
        const reason=this.compatibility(ship,source,destination,mode,materialId);
        if(reason)return {canAssign:false,reason};
        const route={source,destination,mode,materialId};
        const same=r=>r&&r.source===source&&r.destination===destination&&r.mode===mode&&r.materialId===materialId;
        if(same(ship))return {canAssign:false,reason:'Already assigned to this route'};
        if(same(ship.pendingRoute))return {canAssign:false,reason:'This route is already queued'};
        return {canAssign:true,route,queued:ship.state!=='loading'||ship.availableAt>this.sim.elapsed};
    }
    applyRoute(ship,route,emitEvents=true){
        delete ship.pendingRoute;
        Object.assign(ship,route,{parked:false,availableAt:this.sim.elapsed+LOGISTICS.reassignmentSeconds,readyAt:this.sim.elapsed+LOGISTICS.loadingSeconds});
        if(route.source)ship.planetId=route.source==='earth'?route.destination:route.source;
        this.syncPlanetViews();this.sim.evaluateQuests();
        if(emitEvents)this.sim.emit({kind:'fleetAssignment',planetId:ship.planetId,id:ship.id});
    }
    requestRoute(ship,route){
        if(ship.state!=='loading'||ship.availableAt>this.sim.elapsed){
            // Keep the live endpoints, timestamps and cargo completely intact.
            // The single pending slot can be replaced without duplicating ships.
            ship.pendingRoute=route;
            this.sim.emit({kind:'fleetAssignmentQueued',id:ship.id,planetId:ship.planetId});
            return {ok:true,queued:true};
        }
        this.applyRoute(ship,route);return {ok:true,queued:false};
    }
    assign(id,route){
        const offer=this.assignmentOffer(id,route);
        if(!offer.canAssign)return {ok:false,reason:offer.reason};
        return this.requestRoute(this.state.ships.find(s=>s.id===id),offer.route);
    }
    applyPendingRoute(ship,emitEvents){
        if(!ship.pendingRoute||ship.state!=='loading'||ship.availableAt>this.sim.elapsed)return false;
        const route=ship.pendingRoute;
        const reason=route.source?this.compatibility(ship,route.source,route.destination,route.mode,route.materialId):'';
        if(reason){delete ship.pendingRoute;if(emitEvents)this.sim.emit({kind:'fleetAssignmentCancelled',id:ship.id,reason});return false;}
        this.applyRoute(ship,route,emitEvents);return true;
    }
    cancelPending(id){
        const ship=this.state.ships.find(s=>s.id===id);if(!ship?.pendingRoute)return false;
        delete ship.pendingRoute;return true;
    }
    unassign(id){
        const ship=this.state.ships.find(s=>s.id===id);
        if(!ship?.source||ship.retire||ship.pendingRoute?.source===null)return false;
        return this.requestRoute(ship,{source:null,destination:null,mode:'export',materialId:null}).ok;
    }
    park(id){
        const ship=this.state.ships.find(s=>s.id===id);if(!ship||!ship.source)return false;
        ship.parked=!ship.parked;return true;
    }
    purchaseOffer(type,manufacture=false){
        const def=Object.hasOwn(SHIP_TYPES,type)?SHIP_TYPES[type]:null;if(!def)return {canBuy:false,cost:Infinity,reason:'Unknown ship'};
        const materials=manufacture?def.materials:[];
        const count=this.state.ships.filter(ship=>ship.type===type).length;
        const investment=researchInvestment({world:0,level:def.investmentLevel+count*LOGISTICS.shipPriceLevelStep,levels:LOGISTICS.shipPriceUnits});
        const cost=Math.ceil(Math.max(def.cost,investment)*(manufacture?LOGISTICS.manufactureCashFraction:1));
        const reason=this.state.ships.length>=LOGISTICS.maxShips?'Fleet limit reached':def.research&&!this.sim.workshop.researchComplete(def.research)?'Research CURVATURE PROPULSION':manufacture&&!materials.length?'Courier is purchased with money':'';
        return {cost,materials,reason,canBuy:!reason&&this.sim.money>=cost&&this.sim.workshop.canConsume(materials,'crafting')};
    }
    purchase(type,manufacture=false){
        const offer=this.purchaseOffer(type,manufacture);if(!offer.canBuy||!this.sim.workshop.consume(offer.materials,'crafting'))return false;
        this.sim.money-=offer.cost;
        const id=this.sim.nextCargoId++;
        this.state.ships.push({...emptyFlight(id,planets[0].id,this.sim.elapsed),type,level:1,equipment:[],source:null,destination:null,mode:'export',materialId:null,availableAt:0});
        this.sim.emit({kind:'fleetPurchase',id,type});return true;
    }
    refitOffer(id,equipment){
        const ship=this.state.ships.find(s=>s.id===id),def=Object.hasOwn(SHIP_EQUIPMENT,equipment)?SHIP_EQUIPMENT[equipment]:null;
        if(!ship||!def)return {canBuy:false,cost:Infinity,materials:[]};
        const materials=[{id:def.material,quantity:def.quantity}];
        const reason=this.equipment(ship).has(equipment)?'Already installed':ship.state!=='loading'?'Refit after the round trip':def.research&&!this.sim.workshop.researchComplete(def.research)?'Research CURVATURE PROPULSION':'';
        const cost=researchInvestment({world:0,level:def.investmentLevel,levels:LOGISTICS.shipUpgradeUnits});
        return {cost,materials,reason,canBuy:!reason&&this.sim.money>=cost&&this.sim.workshop.canConsume(materials,'crafting')};
    }
    refit(id,equipment){
        const offer=this.refitOffer(id,equipment);if(!offer.canBuy||!this.sim.workshop.consume(offer.materials,'crafting'))return false;
        this.sim.money-=offer.cost;this.state.ships.find(s=>s.id===id).equipment.push(equipment);this.sim.emit({kind:'fleetRefit',id});return true;
    }
    upgradeOffer(id){
        const ship=this.state.ships.find(s=>s.id===id);if(!ship)return {canBuy:false};
        const def=SHIP_TYPES[ship.type];
        const cost=researchInvestment({world:0,level:Math.max(75,def.investmentLevel)+(ship.level-1)*LOGISTICS.shipUpgradeLevelStep,levels:LOGISTICS.shipUpgradeUnits});
        return {cost,canBuy:ship.level<LOGISTICS.maxShipLevel&&this.sim.money>=cost};
    }
    upgrade(id){const offer=this.upgradeOffer(id);if(!offer.canBuy)return false;this.sim.money-=offer.cost;this.state.ships.find(s=>s.id===id).level++;this.sim.emit({kind:'fleetRefit',id});return true;}
    transport(ship,base){
        const source=planetById[ship.source],dest=planetById[ship.destination],anchor=source??dest??planets[0];
        base??=this.sim.baseTransport(anchor.id);
        const def=SHIP_TYPES[ship.type],equipment=this.equipment(ship),identity=planetIdentity(anchor);
        const supported=shipCargoTypes(ship).includes(shipmentCargoType(anchor,ship.mode,ship.materialId));
        const harsh=['volcanic','ice','industrial'].includes(identity.key);
        const handling=(supported?1:LOGISTICS.unsupportedCargo)*(harsh&&!equipment.has('resistance')?LOGISTICS.harshEnvironment:1);
        const distance=source&&dest?Math.max(160,Math.abs(source.routeDistance-dest.routeDistance)+180):anchor.routeDistance;
        const speed=def.speed*(1+(ship.level-1)*.035)*(equipment.has('curvature')?1.6:1);
        const seconds=Math.max(2,Math.ceil(base.seconds*(distance/anchor.routeDistance)/speed));
        return {...base,seconds,returnSeconds:seconds,capacity:base.capacity*def.capacity*(1+(ship.level-1)*.1)*handling*this.bonus(anchor.id,'capacity'),supported,interval:seconds*2+LOGISTICS.loadingSeconds};
    }
    transportSummary(world,base,extra=0){
        const ships=this.assigned(world),routes=ships.map(s=>this.transport(s,base));
        for(let n=0;n<extra;n++)routes.push(this.transport({type:'courier',level:1,equipment:[],source:world,destination:'earth'},base));
        return {...base,ships:ships.length+extra,capacity:routes.length?routes.reduce((n,r)=>n+r.capacity,0)/routes.length:base.capacity,
            throughput:routes.reduce((n,r)=>n+r.capacity/r.interval,0)};
    }
    demandSpec(world,cycle){
        const config=planetById[world],identity=planetIdentity(config),roll=hash(this.state.seed,world,cycle),slot=roll%identity.supplies.length;
        const scale=Math.max(1,Math.sqrt(this.sim.planets[world].departments[config.department].value/100));
        return {cycle,materialId:identity.supplies[slot],quantity:Math.min(LOGISTICS.requestQuantityCap,Math.ceil(LOGISTICS.demandBase*identity.demandScale*scale*(1+(roll%4)*.2))),
            strength:LOGISTICS.bonusStrength[(roll>>>5)%3],duration:LOGISTICS.bonusSeconds[(roll>>>8)%3],kind:identity.bonus};
    }
    ensureDemand(world){
        const cycle=Math.floor((this.sim.elapsed+(this.state.clockOffset??0))/LOGISTICS.demandCycle);
        let current=this.state.demands[world];
        if(!current||current.cycle!==cycle){
            current={...this.demandSpec(world,cycle),delivered:0,completed:false,bonusUntil:current?.bonusUntil??0,activeStrength:current?.activeStrength??0,activeKind:current?.activeKind??'production'};
            this.state.demands[world]=current;
        }
        return current;
    }
    incomingKey(ship){return `${ship.destination}:${ship.demandCycle}:${ship.materialId}`;}
    demand(world,forecast=true){
        const current=this.ensureDemand(world),cycle=current.cycle;
        const incoming=this.tickIncoming?(this.tickIncoming.get(`${world}:${cycle}:${current.materialId}`)??0):this.state.ships.filter(s=>s.mode==='supply'&&s.destination===world&&s.materialId===current.materialId&&s.state==='outbound'&&s.demandCycle===cycle).reduce((n,s)=>n+s.quantity,0);
        const stocked=this.supplyQuantity(world,current.materialId);
        return {...current,incoming,stocked,remaining:current.completed?0:Math.max(0,current.quantity-stocked-incoming),endsAt:(cycle+1)*LOGISTICS.demandCycle-(this.state.clockOffset??0),
            ...(forecast?{next:this.demandSpec(world,cycle+1)}:{})};
    }
    bonus(world,kind){
        const d=this.state.demands[world];let strength=d?.bonusUntil>this.sim.elapsed&&d.activeKind===kind?d.activeStrength:0;
        for(const use of Object.values(this.state.supplyUses?.[world]??{}))if(use.bonusUntil>this.sim.elapsed&&use.kind===kind)strength=Math.max(strength,use.strength);
        return 1+strength;
    }
    supplyQuantity(world,material){return localSupplyQuantity(this.sim,world,material);}
    supplyOffer(world,material){return planetSupplyOffer(this.sim,world,material);}
    useSupply(world,material){return usePlanetSupply(this.sim,world,material);}
    loadSupply(ship,transport){
        const d=this.supplyOffer(ship.destination,ship.materialId);
        if(!d||d.completed||d.remaining<=0)return false;
        let quantity=Math.min(transport.capacity,d.remaining),value=0,item;
        if(ship.source==='earth'){
            quantity=Math.min(quantity,this.sim.retailNetwork.available(ship.materialId,'crafting'));
            if(quantity<=1e-8)return false;
            value=consumeMaterials(this.sim.crafting.inventory,[{id:ship.materialId,quantity}]);if(value===null)return false;
            item={materialId:ship.materialId,quantity,value};
        }else{
            const raw=RAW_MATERIALS[ship.materialId],stock=this.sim.planets[ship.source].departments[raw.department].stock;
            const lot=stock.find(l=>l.productId===raw.productId);
            quantity=Math.min(quantity,lot?.quantity??0);if(quantity<=1e-8)return false;
            value=lot.value*quantity/lot.quantity;const unboosted=(lot.unboostedValue??lot.value)*quantity/lot.quantity;
            const originalBasis=lot.unboostedValue??lot.value;lot.quantity-=quantity;lot.value-=value;lot.unboostedValue=Math.max(0,originalBasis-unboosted);
            item={materialId:ship.materialId,department:raw.department,productId:raw.productId,quantity,value,unboostedValue:unboosted};
            this.sim.planets[ship.source].departments[raw.department].stock=stock.filter(l=>l.quantity>1e-8);this.sim.stats.shipped+=quantity;
        }
        Object.assign(ship,{items:[item],quantity,value,state:'outbound',departedAt:this.sim.elapsed,arrivesAt:this.sim.elapsed+transport.seconds,demandCycle:d.cycle});
        if(this.tickIncoming){const key=this.incomingKey(ship);this.tickIncoming.set(key,(this.tickIncoming.get(key)??0)+quantity);}
        return true;
    }
    arriveSupply(ship,emitEvents){
        const d=this.supplyOffer(ship.destination,ship.materialId),current=this.state.demands[ship.destination];
        if(d&&d.cycle===ship.demandCycle&&!d.completed){
            const inventory=this.state.supplyInventory[ship.destination]??={};
            if(!addMaterial(inventory,ship.materialId,ship.quantity,ship.value)){ship.arrivesAt=this.sim.elapsed+1;return false;}
            if(current.materialId===ship.materialId)current.delivered=Math.min(d.quantity,current.delivered+ship.quantity);
        }else{
            // An expired request never destroys cargo. It is returned to the
            // central inventory at book value and can be used next cycle.
            for(const item of ship.items){
                if(!addMaterial(this.sim.crafting.inventory,item.materialId,item.quantity,item.value)){
                    // Keep the real cargo aboard until inventory has room. No
                    // disappearance, sale, or partial duplicate credit.
                    ship.arrivesAt=this.sim.elapsed+1;return false;
                }
            }
        }
        if(ship.source!=='earth')this.sim.stats.delivered+=ship.quantity;
        if(emitEvents)this.sim.emit({kind:'resourceDelivery',planetId:ship.destination,quantity:ship.quantity});
        return true;
    }
    tick(activity,emitEvents,bases=new Map()){
        for(const config of planets)if(this.sim.planets[config.id].owned)this.ensureDemand(config.id);
        // Reuse aggregate reservations and base transport within each tick.
        // Idle supply routes must not scan the entire fleet for every ship.
        this.tickIncoming=new Map();
        for(const s of this.state.ships)if(s.mode==='supply'&&s.state==='outbound'){const key=this.incomingKey(s);this.tickIncoming.set(key,(this.tickIncoming.get(key)??0)+s.quantity);}
        for(const ship of this.state.ships){
            if(ship.pendingRoute&&ship.state==='loading'){
                // Finish the current round trip and wait at its original dock
                // for any remaining cooldown. Do not load another old shipment.
                this.applyPendingRoute(ship,emitEvents);continue;
            }
            if(!ship.source)continue;
            // Cruise is represented by timestamps. Only arrivals and loading
            // need economic work; the renderer handles continuous movement.
            if(ship.state==='returning'){
                if(ship.arrivesAt<=this.sim.elapsed){ship.state='loading';ship.readyAt=this.sim.elapsed+LOGISTICS.loadingSeconds;this.applyPendingRoute(ship,emitEvents);}
                continue;
            }
            if(ship.state==='outbound'&&ship.arrivesAt>this.sim.elapsed)continue;
            if(ship.state==='loading'&&(ship.readyAt>this.sim.elapsed||ship.retire||ship.parked))continue;
            if(ship.state==='loading'&&ship.mode==='export'&&!Object.values(this.sim.planets[ship.source].departments).some(d=>d.stock.some(l=>l.quantity>1e-9)))continue;
            const anchor=ship.source==='earth'?ship.destination:ship.source;
            if(!bases.has(anchor))bases.set(anchor,this.sim.baseTransport(anchor));
            const transport=this.transport(ship,bases.get(anchor));
            if(ship.state==='outbound'&&ship.arrivesAt<=this.sim.elapsed){
                if(ship.mode==='supply'){if(!this.arriveSupply(ship,emitEvents))continue;const key=this.incomingKey(ship);this.tickIncoming.set(key,Math.max(0,(this.tickIncoming.get(key)??0)-ship.quantity));}
                else{
                    const revenue=this.sim.workshop.receive(ship,ship.source);
                    this.sim.money+=revenue;this.sim.stats.earned+=revenue;this.sim.stats.runEarned+=revenue;this.sim.stats.delivered+=ship.quantity;
                    activity.earned+=revenue;activity.planets[ship.source]=(activity.planets[ship.source]??0)+revenue;
                    if(emitEvents)this.sim.emit({kind:'delivery',planetId:ship.source,value:revenue,quantity:ship.quantity});
                }
                Object.assign(ship,{items:[],quantity:0,value:0,state:'returning',departedAt:this.sim.elapsed,arrivesAt:this.sim.elapsed+transport.seconds});
            }
            if(ship.state==='loading'&&ship.readyAt<=this.sim.elapsed&&!ship.retire&&!ship.parked){
                if(ship.mode==='supply'){if(this.loadSupply(ship,transport)&&emitEvents)this.sim.emit({kind:'departure',planetId:ship.source,destination:ship.destination,quantity:ship.quantity,supply:true});}
                else this.sim.dispatch(ship.source,transport,ship,emitEvents);
            }
        }
        this.tickIncoming=null;
        this.state.ships=this.state.ships.filter(s=>!s.retire||s.state!=='loading');
        this.syncPlanetViews();
    }
}
