import { planetFactoryLayout, productionFixture } from '../data/planetFactory.js';
import { departmentStyles } from '../data/headquarters.js';
import { departments } from '../data/departments.js';
import { formatMoney } from '../ui/formatNumber.js';
import { drawModularMachine, machineProductSlot, drawConveyor, machineThemes } from '../art/modularMachines.js';
import { FactoryFeel } from './FactoryFeel.js';
import { factoryReadout } from './factoryReadout.js';

const ink=0x152339,teal=0x62ddce;
const inside=(point,r)=>point.x>=r.x&&point.x<=r.x+r.width&&point.y>=r.y&&point.y<=r.y+r.height;
const panel=(g,r,color)=>{g.fillStyle(ink).fillRect(r.x,r.y,r.width,r.height);g.fillStyle(color).fillRect(r.x+3,r.y+3,r.width-6,r.height-6);};

// Modular rectangular machinery frames the detailed product textures. Economy
// remains numerical; these conveyor/cargo animations do not simulate shipments.
export class PlanetFactoryRenderer {
    constructor(scene,options={}) {
        this.scene=scene;this.static=[];this.products=[];this.targets=[];
        this.feel=new FactoryFeel(scene,options);this.views=[];this.snapshots=new Map();this.lastTime=null;this.lastReadout=-Infinity;
        this.backing=scene.add.graphics().setDepth(-20);
        this.structure=scene.add.graphics().setDepth(0);this.effects=scene.add.graphics().setDepth(20);
    }
    image(key,x,y,width,height,depth=0,target=this.static) {
        this.scene.textures.get(key).setFilter(0);
        const image=this.scene.add.image(x,y,key).setOrigin(0).setDisplaySize(width,height).setDepth(depth);target.push(image);return image;
    }
    label(x,y,text,size=14,color='#cde6ef',depth=5,target=this.static) {
        const item=this.scene.add.text(x,y,text,{fontFamily:'Arial, sans-serif',fontSize:`${size}px`,fontStyle:'bold',color,resolution:2}).setDepth(depth);target.push(item);return item;
    }
    rebuild(simulation) {
        this.feel.clear();for(const view of this.views)for(const label of view.labels)label.destroy();this.views=[];this.lastReadout=-Infinity;
        this.departmentIncome=null;this.projectedIncome=null;
        this.static.forEach(s=>s.destroy());this.static=[];this.targets=[];this.structure.clear();this.backing.clear();
        const layout=this.layout=planetFactoryLayout(simulation),g=this.structure;
        const height=Math.max(1120,1420-layout.top+400),width=height*16/9;
        const backgroundX=80+layout.width/2-width/2,backgroundY=1420-height*.86;
        this.image('av-aster-surface',backgroundX,backgroundY,width,height,-30);
        this.backing.fillStyle(0x101c2e,.48).fillRect(backgroundX,backgroundY,width,height);
        panel(this.backing,{x:64,y:layout.top-12,width:layout.width+32,height:1448-layout.top},0x354c62);
        panel(this.backing,{x:56,y:layout.top-30,width:layout.width+48,height:23},0xb7c5c6);
        this.label(83,layout.top-75,simulation.selectedShip?'ASTER VALE / ATELIER WING':'ASTER VALE / PROVISION WORKS',22,'#e7f4e7');
        this.label(85,layout.top-46,'ONE COLONY / ONE FACTORY / VALE SPACEPORT',10,'#7cddd1');
        for(const room of layout.rooms)this.room(room,simulation);
        this.support(layout.shipping,'VALE SPACEPORT / OUTBOUND','port');
        this.support(layout.logistics,'CARGO AUTOMATION','cargo');
        this.support(layout.control,'HUB CONTROL / EXPANSION','control');
        this.targets.push({...layout.shipping,id:'docks'},{...layout.logistics,id:'stockroom'},{...layout.control,id:'ship'});
        this.targets.unshift({...layout.lift,id:simulation.selectedShip?'wingLift':'lift'});
        panel(g,layout.lift,0x1c3049);
        for(const x of [layout.lift.x+12,layout.lift.x+layout.lift.width-17]){g.fillStyle(0x637d96).fillRect(x,layout.top+12,5,layout.lift.height-24);g.fillStyle(teal,.5).fillRect(x+1,layout.top+12,1,layout.lift.height-24);}
        this.label(layout.lift.x+14,layout.top+13,'CARGO',13,'#a4dcd9');
        this.income=this.label(layout.shipping.x+layout.shipping.width-220,layout.shipping.y+66,'',20,'#8aecd2',24);
        this.label(layout.shipping.x+layout.shipping.width-220,layout.shipping.y+49,'DELIVERED NET / MIN',9,'#81a7b8',24);
        this.cargoStatus=this.label(layout.shipping.x+218,layout.shipping.y+31,'',10,'#8eb7c7',24);
        this.logisticsStatus=this.label(layout.logistics.x+16,layout.logistics.y+32,'',10,'#85b6bf',24);
        this.controlStatus=this.label(layout.control.x+16,layout.control.y+32,'',10,'#85b6bf',24);
    }
    room(room,simulation) {
        const g=this.structure,theme=departmentStyles[room.index]??departmentStyles[0],floor=room.y+room.height;
        // Quiet architectural modules; machines and products carry the identity.
        g.fillStyle(0x1c2d40).fillRect(room.x,room.y+34,room.width,room.height-34);
        g.fillStyle(0x273c4d).fillRect(room.x+8,room.y+43,room.width-16,room.height-52);
        g.fillStyle(0x314859).fillRect(room.x+8,room.y+43,room.width-16,2);
        g.fillStyle(0x1e3141).fillRect(room.x+8,floor-31,room.width-16,30);
        panel(g,{x:room.x,y:room.y,width:room.width,height:34},room.shop?theme.dark:0x34475b);
        this.label(room.x+13,room.y+7,room.name,19,room.shop?'#f0f5ea':'#9bb1be');
        g.fillStyle(machineThemes[room.index]?.neon??teal,.65).fillRect(room.x,room.y+31,room.width,2);
        panel(g,{x:room.x-2,y:floor,width:room.width+4,height:18},0x4c6675);g.fillStyle(0x718a96).fillRect(room.x, floor,room.width,2);
        if(!room.shop){
            g.fillStyle(0x15263a,.83).fillRect(room.x,room.y+34,room.width,room.height-34);
            panel(g,{x:room.x+48,y:room.y+76,width:room.width-96,height:107},0x3d5366);
            for(let y=room.y+86;y<room.y+179;y+=16)g.fillStyle(0x50697b).fillRect(room.x+53,y,room.width-106,3);
            this.label(room.x+65,room.y+117,room.index<7?'SEALED BAY':'SERVICE BAY',17,'#a0b9c1');
            this.targets.push({...room,id:room.index<7?'build':'ship'});return;
        }
        const shop=room.shop;
        if(room.index===0){
            this.label(room.x+18,room.y+49,'NET / MIN',9,'#7e9aa7');
            this.departmentIncome=this.label(room.x+18,room.y+62,'$0',15,'#92e6bd');
            this.label(room.x+18,room.y+83,'POTENTIAL',8,'#7e9aa7');
            this.projectedIncome=this.label(room.x+18,room.y+95,'',9,'#91b2c3');
        }
        panel(g,{x:room.x+18,y:floor-65,width:58,height:59},theme.dark);
        panel(g,{x:room.x+24,y:floor-78,width:52,height:28},0x243e55);g.fillStyle(teal).fillRect(room.x+30,floor-72,39,13);
        this.label(room.x+18,floor-97,`${simulation.checkouts.filter(c=>c.stallIndex===room.index).length} SCAN`,9,'#98d9d2');
        this.targets.push({x:room.x+12,y:floor-98,width:76,height:98,id:departments[room.index].id});
        for(let line=0;line<shop.displaysBuilt;line++){
            const fixture=productionFixture(room,line);
            drawModularMachine(g,fixture,room.index);
            this.targets.push({...fixture,...(room.index===0?{y:room.y+40,height:fixture.y+fixture.height-room.y-40}:{}),id:`${departments[room.index].id}${line?':'+line:''}`});
        }
        // A room click opens its real department, including its next line purchase.
        this.targets.push({...room,id:departments[room.index].id});
    }
    support(room,title,kind) {
        const g=this.structure;panel(g,room,0x20384b);this.label(room.x+13,room.y+10,title,14,'#abd7db');
        if(kind==='cargo')for(let i=0;i<Math.min(6,Math.floor(room.width/65));i++){
            const x=room.x+18+i*63,y=room.y+60;
            panel(g,{x,y,width:44,height:51},0x536f80);g.fillStyle(0xd6ad72).fillRect(x+5,y+7,33,29);g.fillStyle(0xf3d79a).fillRect(x+19,y+7,4,29);
        }
        else if(kind==='control')for(let i=0;i<3;i++){
            const x=room.x+18+i*86,y=room.y+63;
            panel(g,{x,y,width:72,height:64},0x3c5367);
            panel(g,{x:x+7,y:y+7,width:58,height:29},0x102938);
            g.fillStyle(teal,.28).fillRect(x+12,y+12,44,3);
            g.fillStyle(0x7998aa).fillRect(x+12,y+42,34,3);
        }
        else {
            for(const offset of [18,115])panel(g,{x:room.x+offset,y:room.y+41,width:75,height:48},0x3f6274);
            g.fillStyle(teal,.7).fillRect(room.x+20,room.y+86,168,3);
            this.label(room.x+218,room.y+74,'EXPORTS',10,'#77b6bf');
        }
    }
    sync(simulation) {
        this.simulation=simulation;
        const key=`${simulation.selectedShip}|${simulation.stalls.map(s=>s.displaysBuilt).join(',')}|${simulation.checkouts.length}`;
        if(key!==this.lastLayout){this.lastLayout=key;this.rebuild(simulation);this.lastProducts='';}
        const recipes=simulation.stalls.map((shop,i)=>shop.displayLevels.map((_,j)=>simulation.getProduct(i,undefined,j).id).join(',')).join('|');
        if(recipes!==this.lastProducts){this.feel.clear();this.lastProducts=recipes;this.products.forEach(s=>s.destroy());this.products=[];
            for(const view of this.views)for(const label of view.labels??[])label.destroy();this.views=[];
            for(const room of this.layout.rooms)if(room.shop)for(let j=0;j<room.shop.displaysBuilt;j++){
                const f=productionFixture(room,j),product=simulation.getProduct(room.index,undefined,j);
                const slot=machineProductSlot(f,room.index);
                const sprite=this.image(`hq-product-${product.id}`,slot.x,slot.y,slot.width,slot.height,8,this.products);
                const view={index:room.index,line:j,room,fixture:f,sprite,product,motion:{pop:1,flash:0},produced:0,lastQuantity:0,lastAt:-Infinity,labels:[]};
                if(room.index===0){
                    view.name=this.label(f.x,room.y+43,product.name,product.name.length>24?11:14,'#e6f7e8',12,view.labels);
                    view.status=this.label(f.x,room.y+62,'',11,'#9ecac5',12,view.labels);
                    view.stock=this.label(f.x,room.y+77,'',11,'#94b0bc',12,view.labels);
                    view.level=this.label(f.x+121,room.y+89,'',9,'#8cb4b8',12,view.labels);
                }
                this.views.push(view);
            }
            this.lastReadout=-Infinity;
        }
        for(const view of this.views){
            view.product=simulation.getProduct(view.index,undefined,view.line);
            const levels=simulation.getDisplayLevels(view.index,view.line),key=`${view.index}:${view.line}`;
            const previous=this.snapshots.get(key),next={product:view.product,level:levels.product,speed:levels.servers,
                dispatch:simulation.stalls[view.index].upgradeLevels.cashiers+simulation.checkouts.filter(c=>c.stallIndex===view.index).length};
            if(view.index===0&&previous){
                if(previous.product.id!==view.product.id){const line=simulation.productionLines().find(p=>p.shopIndex===0&&p.displayIndex===view.line);this.feel.unlock(view,{index:0,product:view.product,previous:previous.product,rate:line.rate});}
                else if(previous.level!==next.level||previous.speed!==next.speed||previous.dispatch!==next.dispatch){this.feel.pop(view);this.feel.burst(view.fixture.x+90,view.fixture.y+92,machineThemes[0].neon);}
            }
            if(view.index===0&&!previous&&this.initialized){this.feel.pop(view,true);this.feel.burst(view.fixture.x+90,view.fixture.y+60,machineThemes[0].neon,true);}
            this.snapshots.set(key,next);
        }
        this.initialized=true;
    }
    receive(events) {
        if(!this.layout)return;
        let sold=0,soldView=null;const soldNames=new Set();
        for(const event of events){
            if(event.department!=='fruit')continue;
            const matches=this.views.filter(v=>v.index===0&&v.product.id===event.productId);
            const view=matches.find(v=>v.line===event.displayIndex)??matches[0]??this.views.find(v=>v.index===0);
            if(!view)continue;
            if(event.kind==='produced'){
                const before=Math.floor(view.produced);view.produced+=event.quantity;view.lastQuantity=event.quantity;view.lastAt=event.at;
                if(Math.floor(view.produced)>before){this.feel.pulse(view);this.feel.burst(view.fixture.x+165,view.fixture.y+99,machineThemes[0].neon);this.feel.sound('production');}
            }else if(event.kind==='shipped')this.feel.shipment(view,this.layout.shipping,event.at);
            else if(event.kind==='sold'&&event.net>0){
                sold+=event.net;soldView=view;soldNames.add(departments[0].catalog.find(p=>p.id===event.productId)?.name??'Fruit');this.feel.pulse(view);
            }
        }
        if(soldView)this.feel.float(soldView,`+${formatMoney(sold)} / ${soldNames.size===1?[...soldNames][0]:'Products'} sold`,'#a6f4c5');
    }
    update(simulation,time) {
        this.sync(simulation);const g=this.effects;g.clear();
        const dt=this.lastTime===null?0:Math.max(0,Math.min(.05,time-this.lastTime));this.lastTime=time;
        const readout=time-this.lastReadout>.25?factoryReadout(simulation,0):this.readout;
        if(time-this.lastReadout>.25){this.readout=readout;this.lastReadout=time;
            const total=simulation.network.summary();
            this.departmentIncome?.setText?.(formatMoney(readout.deliveredPerMinute));this.projectedIncome?.setText?.(`${formatMoney(readout.potential)}/min`);
            this.cargoStatus.setText?.(`${total.inTransit.toFixed(1)} IN TRANSIT\n${simulation.network.stats.delivered.toFixed(0)} SOLD`);
            this.logisticsStatus.setText?.(`${total.stock.toFixed(1)} READY TO SHIP`);
            this.controlStatus.setText?.(`${total.activeRoutes} ACTIVE LANES / SYSTEM ONLINE`);
            for(const view of this.views)if(view.index===0){
                const line=simulation.productionLines().find(p=>p.shopIndex===0&&p.displayIndex===view.line),p=readout.progress[view.line];
                view.status.setText?.(`${(line.rate*60).toFixed(1)}/min / ${readout.status}`);
                view.stock.setText?.(`${readout.ready.toFixed(1)} ready / ${readout.inTransit.toFixed(1)} transit`);
                view.level.setText?.(p.next?`Lv ${simulation.getDisplayLevels(0,view.line).product}/${p.next.unlockLevel}`:'ALL FOUND');
            }
        }
        const motionTime=this.feel.settings.intensity==='reduced'?0:time;
        for(const room of this.layout.rooms)if(room.shop)for(let j=0;j<room.shop.displaysBuilt;j++){
            const f=productionFixture(room,j),phase=(motionTime*(.18+room.shop.displayLevels[j].servers*.04)+j*.2)%1;
            drawConveyor(g,f,room.index===0&&readout.full?0:phase,room.index);
        }
        for(const view of this.views)if(view.index===0){
            const phase=(view.produced+simulation.network.fraction*view.lastQuantity)%1;
            const active=!readout.full&&simulation.network.elapsed-view.lastAt<=1;
            this.feel.production(g,view,phase,active,time);
            if(view.motion.flash>0&&this.feel.settings.intensity!=='reduced')g.fillStyle(machineThemes[0].neon,view.motion.flash*.35).fillRect(view.room.x+2,view.room.y+32,view.room.width-4,2);
            const progress=readout.progress[view.line];g.fillStyle(0x102336).fillRect(view.fixture.x,view.room.y+95,110,3);
            g.fillStyle(machineThemes[0].neon,.8).fillRect(view.fixture.x,view.room.y+95,110*progress.fraction,3);
        }
        this.feel.update(g,dt);
        const lift=this.layout.lift,levels=simulation.selectedShip?simulation.wingLiftLevels:simulation.liftLevels;
        const y=lift.y+80+(lift.height-155)*(Math.sin(motionTime*.22*(1+levels.speed*.3))*.5+.5),width=44+levels.capacity*12;
        panel(g,{x:lift.x+(96-width)/2,y,width,height:62},0x526d83);g.fillStyle(0x8be8d8).fillRect(lift.x+(96-width)/2+4,y+3,width-8,5);
        for(let i=0;i<=levels.capacity;i++){g.fillStyle(0xe3bd7e).fillRect(lift.x+30+i*10,y+31,13,22);}
        const cargo=this.layout.logistics,x=cargo.x+30+(motionTime*35)%(cargo.width-85);
        g.fillStyle(0x5ca9b0).fillRoundedRect(x,cargo.y+119,38,9,3);
        if(simulation.network.summary().stock>0)g.fillStyle(0xe1bd81).fillRect(x+8,cargo.y+99,23,20);
        g.fillStyle(ink).fillCircle(x+8,cargo.y+132,4);g.fillCircle(x+30,cargo.y+132,4);
        this.income.setText?.(`+${formatMoney(simulation.network.summary().netPerMinute)}/min`);
        const shipping=this.layout.shipping,load=simulation.network.summary().inTransit;
        const energy=load>0?.5+.3*Math.sin(motionTime*2):.12;
        for(let i=0;i<2;i++)g.fillStyle(teal,energy).fillRect(shipping.x+22+i*97,shipping.y+83,64,3);
        const logistics=this.layout.logistics;
        g.fillStyle(0x102336).fillRect(logistics.x+16,logistics.y+145,logistics.width-32,2);
        g.fillStyle(teal,.4).fillRect(logistics.x+16,logistics.y+145,(logistics.width-32)*Math.min(1,readout.ready/Math.max(1,simulation.productionLines().reduce((n,p)=>n+p.capacity,0))),2);
        for(let i=0;i<3;i++){
            const route=simulation.network.routes[i],use=route&&!route.paused?Math.min(1,route.lastUsed/route.capacity):0;
            g.fillStyle(teal,.65).fillRect(this.layout.control.x+30+i*86,this.layout.control.y+85,44*use,3);
        }
    }
    pick(point) { return this.targets.find(target=>inside(point,target))?.id??null; }
    destroy() { this.feel.clear();for(const view of this.views)for(const label of view.labels)label.destroy();[...this.static,...this.products,this.backing,this.structure,this.effects].forEach(s=>s.destroy()); }
}
