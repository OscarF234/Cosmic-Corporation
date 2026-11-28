import { planetFactoryLayout, productionFixture } from '../data/planetFactory.js';
import { departmentStyles } from '../data/headquarters.js';
import { departments } from '../data/departments.js';
import { formatMoney } from '../ui/formatNumber.js';

const ink=0x152339,teal=0x62ddce;
const inside=(point,r)=>point.x>=r.x&&point.x<=r.x+r.width&&point.y>=r.y&&point.y<=r.y+r.height;
const panel=(g,r,color)=>{g.fillStyle(ink).fillRect(r.x,r.y,r.width,r.height);g.fillStyle(color).fillRect(r.x+3,r.y+3,r.width-6,r.height-6);};

// Actual modular PNG walls/machinery, with structural beams and numerical-flow
// animations. No people, spatial economy or physical package simulation.
export class PlanetFactoryRenderer {
    constructor(scene) {
        this.scene=scene;this.static=[];this.products=[];this.targets=[];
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
        this.static.forEach(s=>s.destroy());this.static=[];this.targets=[];this.structure.clear();this.backing.clear();
        const layout=this.layout=planetFactoryLayout(simulation),g=this.structure;
        const height=Math.max(1120,1420-layout.top+400),width=height*16/9;
        this.image('av-aster-surface',80+layout.width/2-width/2,1420-height*.86,width,height,-30);
        panel(this.backing,{x:64,y:layout.top-12,width:layout.width+32,height:1448-layout.top},0x354c62);
        panel(this.backing,{x:56,y:layout.top-30,width:layout.width+48,height:23},0xb7c5c6);
        this.label(83,layout.top-75,simulation.selectedShip?'ASTER VALE / ATELIER WING':'ASTER VALE / PROVISION WORKS',22,'#e7f4e7');
        this.label(85,layout.top-46,'ONE COLONY / ONE FACTORY / VALE SPACEPORT',10,'#7cddd1');
        for(const room of layout.rooms)this.room(room,simulation);
        this.support(layout.shipping,'VALE SPACEPORT / OUTBOUND',false);
        this.support(layout.logistics,'CARGO AUTOMATION',true);
        this.support(layout.control,'HUB CONTROL / EXPANSION',true);
        this.targets.push({...layout.shipping,id:'docks'},{...layout.logistics,id:'stockroom'},{...layout.control,id:'ship'});
        this.targets.unshift({...layout.lift,id:simulation.selectedShip?'wingLift':'lift'});
        panel(g,layout.lift,0x1c3049);
        for(const x of [layout.lift.x+12,layout.lift.x+layout.lift.width-17]){g.fillStyle(0x637d96).fillRect(x,layout.top+12,5,layout.lift.height-24);g.fillStyle(teal,.5).fillRect(x+1,layout.top+12,1,layout.lift.height-24);}
        this.label(layout.lift.x+14,layout.top+13,'CARGO',13,'#a4dcd9');
        this.income=this.label(layout.shipping.x+layout.shipping.width-220,layout.shipping.y+66,'',20,'#8aecd2',24);
    }
    room(room,simulation) {
        const g=this.structure,theme=departmentStyles[room.index]??departmentStyles[0],floor=room.y+room.height;
        const tiles=Math.ceil(room.width/480),tileWidth=room.width/tiles;
        for(let i=0;i<tiles;i++)this.image('av-factory-wall',room.x+i*tileWidth,room.y+33,tileWidth,180,-5);
        panel(g,{x:room.x,y:room.y,width:room.width,height:34},room.shop?theme.dark:0x34475b);
        this.label(room.x+13,room.y+7,room.name,19,room.shop?'#f0f5ea':'#9bb1be');
        g.fillStyle(theme.accent).fillRect(room.x,room.y+31,room.width,3);
        panel(g,{x:room.x-2,y:floor,width:room.width+4,height:18},0x829da5);g.fillStyle(0xd7d9bc).fillRect(room.x, floor,room.width,3);
        if(!room.shop){
            g.fillStyle(0x15263a,.83).fillRect(room.x,room.y+34,room.width,room.height-34);
            panel(g,{x:room.x+48,y:room.y+76,width:room.width-96,height:107},0x3d5366);
            for(let y=room.y+86;y<room.y+179;y+=16)g.fillStyle(0x50697b).fillRect(room.x+53,y,room.width-106,3);
            this.label(room.x+65,room.y+117,room.index<7?'SEALED BAY':'SERVICE BAY',17,'#a0b9c1');
            this.targets.push({...room,id:room.index<7?'build':'ship'});return;
        }
        const shop=room.shop;
        panel(g,{x:room.x+18,y:floor-65,width:58,height:59},theme.dark);
        panel(g,{x:room.x+24,y:floor-78,width:52,height:28},0x243e55);g.fillStyle(teal).fillRect(room.x+30,floor-72,39,13);
        this.label(room.x+18,floor-97,`${simulation.checkouts.filter(c=>c.stallIndex===room.index).length} SCAN`,9,'#98d9d2');
        this.targets.push({x:room.x+12,y:floor-98,width:76,height:98,id:departments[room.index].id});
        for(let line=0;line<shop.displaysBuilt;line++){
            const fixture=productionFixture(room,line);
            const key=room.index===0?'av-hydroponic-line':room.index===1?'hq-meat':room.index===2?'hq-bakery':null;
            if(key)this.image(key,fixture.x,fixture.y,fixture.width,fixture.height,2);
            else {
                // Retained department equipment is an explicitly temporary art pass.
                panel(g,{x:fixture.x,y:fixture.y+34,width:fixture.width,height:72},theme.dark);
                g.fillStyle(0xe2dfc3).fillRoundedRect(fixture.x+5,fixture.y+29,fixture.width-10,13,3);
                for(let j=0;j<3;j++)panel(g,{x:fixture.x+19+j*48,y:fixture.y+2,width:33,height:32},theme.accent);
                g.fillStyle(teal).fillRect(fixture.x+18,fixture.y+76,fixture.width-36,5);
            }
            this.targets.push({...fixture,id:`${departments[room.index].id}${line?':'+line:''}`});
        }
        // A room click opens its real department, including its next line purchase.
        this.targets.push({...room,id:departments[room.index].id});
    }
    support(room,title,cargo) {
        const g=this.structure;panel(g,room,0x20384b);this.label(room.x+13,room.y+10,title,14,'#abd7db');
        if(cargo)for(let i=0;i<Math.min(6,Math.floor(room.width/65));i++){
            const x=room.x+18+i*63,y=room.y+60;
            panel(g,{x,y,width:44,height:51},0x536f80);g.fillStyle(0xd6ad72).fillRect(x+5,y+7,33,29);g.fillStyle(0xf3d79a).fillRect(x+19,y+7,4,29);
        }
        else {
            for(const offset of [18,115])panel(g,{x:room.x+offset,y:room.y+41,width:75,height:48},0x3f6274);
            g.fillStyle(teal,.7).fillRect(room.x+20,room.y+86,168,3);
            this.label(room.x+218,room.y+53,'AUTONOMOUS FREIGHT',11,'#77b6bf');
        }
    }
    sync(simulation) {
        this.simulation=simulation;
        const key=`${simulation.selectedShip}|${simulation.stalls.map(s=>s.displaysBuilt).join(',')}|${simulation.checkouts.length}`;
        if(key!==this.lastLayout){this.lastLayout=key;this.rebuild(simulation);this.lastProducts='';}
        const recipes=simulation.stalls.map((shop,i)=>shop.displayLevels.map((_,j)=>simulation.getProduct(i,undefined,j).id).join(',')).join('|');
        if(recipes!==this.lastProducts){this.lastProducts=recipes;this.products.forEach(s=>s.destroy());this.products=[];
            for(const room of this.layout.rooms)if(room.shop)for(let j=0;j<room.shop.displaysBuilt;j++){
                const f=productionFixture(room,j),product=simulation.getProduct(room.index,undefined,j);
                this.image(`hq-product-${product.id}`,f.x+70,f.y-34,36,36,8,this.products);
            }
        }
    }
    update(simulation,time) {
        this.sync(simulation);const g=this.effects;g.clear();
        for(const room of this.layout.rooms)if(room.shop)for(let j=0;j<room.shop.displaysBuilt;j++){
            const f=productionFixture(room,j),phase=(time*(.18+room.shop.displayLevels[j].servers*.04)+j*.2)%1;
            g.fillStyle(ink).fillRect(f.x,f.y+f.height+3,f.width,11);g.fillStyle(0x79979e).fillRect(f.x+2,f.y+f.height+5,f.width-4,4);
            for(let i=0;i<8;i++)g.fillStyle(0xc1ccc2).fillCircle(f.x+10+i*22,f.y+f.height+8,2);
            const x=f.x+phase*(f.width-17);g.fillStyle(0xd3b17a).fillRoundedRect(x,f.y+f.height-11,18,17,2);g.fillStyle(0xf7df9f).fillRect(x+7,f.y+f.height-10,3,14);
            g.fillStyle(teal,.7).fillRect(f.x+5,f.y+f.height+19,(f.width-10)*phase,3);
        }
        const lift=this.layout.lift,levels=simulation.selectedShip?simulation.wingLiftLevels:simulation.liftLevels;
        const y=lift.y+80+(lift.height-155)*(Math.sin(time*.22*(1+levels.speed*.3))*.5+.5),width=44+levels.capacity*12;
        panel(g,{x:lift.x+(96-width)/2,y,width,height:62},0x526d83);g.fillStyle(0x8be8d8).fillRect(lift.x+(96-width)/2+4,y+3,width-8,5);
        for(let i=0;i<=levels.capacity;i++){g.fillStyle(0xe3bd7e).fillRect(lift.x+30+i*10,y+31,13,22);}
        const cargo=this.layout.logistics,x=cargo.x+30+(time*35)%(cargo.width-85);
        g.fillStyle(0x5ca9b0).fillRoundedRect(x,cargo.y+119,38,9,3);g.fillStyle(0xe1bd81).fillRect(x+8,cargo.y+99,23,20);
        g.fillStyle(ink).fillCircle(x+8,cargo.y+132,4);g.fillCircle(x+30,cargo.y+132,4);
        this.income.setText?.(`+${formatMoney(simulation.network.summary().netPerMinute)}/min`);
    }
    pick(point) { return this.targets.find(target=>inside(point,target))?.id??null; }
    destroy() { [...this.static,...this.products,this.backing,this.structure,this.effects].forEach(s=>s.destroy()); }
}
