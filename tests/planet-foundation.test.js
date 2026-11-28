import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EmpireSimulation } from '../src/game/simulation/EmpireSimulation.js';
import { captureSave, restoreSave, validateSave } from '../src/game/simulation/saveGame.js';
import { migratePlanetNetwork, legacyNodeIds } from '../src/game/simulation/planetMigration.js';
import { networkLocations, CURVATURE_PROPULSION } from '../src/game/data/businessNetwork.js';
import { validatePlanetHubs } from '../src/game/data/planets.js';
import { planetFactoryLayout, productionFixture } from '../src/game/data/planetFactory.js';
import { PlanetFactoryRenderer } from '../src/game/rendering/PlanetFactoryRenderer.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/earth-network-v2.json',import.meta.url),'utf8'));

test('Earth-era progress migrates without losing investments, inventory, policies or in-flight quotes',()=>{
    const before=structuredClone(fixture),save=validateSave(fixture),old=before.network,next=save.network;
    assert.equal(next.version,3);assert.equal(save.money,before.money);
    assert.deepEqual(save.ship,before.ship);assert.deepEqual(save.stalls,before.stalls);
    assert.deepEqual(next.stats,old.stats);assert.deepEqual(next.markets,{...old.markets,reservations:old.markets.reservations.map(([key,r])=>[key.split('|').map(id=>legacyNodeIds[id]??id).join('|'),r])});
    for(let i=0;i<old.routes.length;i++) {
        const {from,to,technology,...assets}=old.routes[i];
        assert.deepEqual(next.routes[i],{...assets,from:legacyNodeIds[from],to:legacyNodeIds[to],technology:{road:'shuttle',sea:'freighter',air:'courier'}[technology]});
    }
    assert.deepEqual(next.stock.map(({factoryId,...stock})=>stock),old.stock.map(({factoryId,...stock})=>stock));
    assert.deepEqual(next.deliveries.map(([,{from,to,...quote}])=>quote),old.deliveries.map(([,{from,to,...quote}])=>quote));
    assert.equal(next.assignments.length,old.assignments.length);
    assert.deepEqual(fixture,before,'Migration must not mutate an imported backup');
    const s=new EmpireSimulation();restoreSave(s,fixture);
    const roundtrip=captureSave(s),restored=new EmpireSimulation();restoreSave(restored,roundtrip);
    assert.deepEqual(captureSave(restored),roundtrip);
    s.update(90);restored.update(90);assert.deepEqual(captureSave(restored),captureSave(s));
    assert.ok(s.money>before.money,'Migrated production and shipments keep earning');
});

test('old infrastructure-only saves retain their supplier migration and canonical destinations',()=>{
    const old=structuredClone(fixture.network);old.version=1;
    const migrated=migratePlanetNetwork(old);assert.equal(migrated.version,1);
    const s=new EmpireSimulation();restoreSave(s,{...fixture,network:old});
    assert.ok(s.network.assignments.items.some(a=>a.factoryId==='aster-vale'&&a.marketId==='velour-arcade'));
    assert.ok(s.network.nodes.every(n=>!Object.hasOwn(legacyNodeIds,n.id)));
});

test('one planet bundles one factory and port while destination stations remain markets',()=>{
    assert.equal(validatePlanetHubs(networkLocations),true);
    const factories=networkLocations.filter(n=>n.kind==='factory');assert.equal(factories.length,1);
    assert.equal(factories[0].planet,'aster-vale');assert.equal(factories[0].port,true);
    assert.ok(networkLocations.filter(n=>n.kind==='market').every(n=>n.planet===null));
    assert.throws(()=>validatePlanetHubs([...networkLocations,{...factories[0],id:'duplicate'}]),/one factory hub/);
    const s=new EmpireSimulation();s.money=1e6;
    assert.equal(s.network.quote('aster-vale','velour-arcade',{technology:'shuttle'}).valid,false);
    assert.equal(s.network.quote('aster-vale','velour-arcade',{technology:'freighter'}).valid,true);
    s.network.node('velour-arcade').system='a-distant-star';
    assert.match(s.network.quote('aster-vale','velour-arcade',{technology:'courier'}).reason,new RegExp(CURVATURE_PROPULSION));
});

test('active factory rendering keeps equipment clickable at every purchased size and separates art layers',()=>{
    const objects=[];
    const object=()=>{const o={setDepth(v){this.depth=v;return this;},setOrigin(){return this;},setDisplaySize(w,h){assert.ok(w>0&&h>0);return this;},setText(){return this;},destroy(){this.dead=true;}};objects.push(o);return o;};
    const graphic=()=>{const g=object();for(const method of ['clear','fillStyle'])g[method]=()=>g;
        for(const method of ['fillRect','fillRoundedRect','fillCircle'])g[method]=(...args)=>{assert.ok(args.every(Number.isFinite));return g;};return g;};
    const scene={textures:{get(){return{setFilter(){}};}},add:{graphics:graphic,image:object,text:object}};
    const s=new EmpireSimulation(),r=new PlanetFactoryRenderer(scene);r.update(s,0);
    assert.equal(s.customers.length,0);assert.equal(s.employees.length,0);
    assert.equal(r.pick({x:r.layout.rooms[1].x+80,y:980}),'build');
    assert.ok(r.backing.depth < -5 && r.structure.depth > -5,'Walls belong between the backing and scanner/shutter graphics');
    s.money=1e12;while(s.buildStall()){}s.buyShip();while(s.buildStall()){}
    for(let i=0;i<7;i++){while(s.expandShop(i)){}while(s.buildDisplay(i)){}while(s.buildCashier(i)){}}
    for(const wing of [0,1,0]){
        s.selectShip(wing);r.update(s,130);const layout=planetFactoryLayout(s);
        for(const room of layout.rooms)if(room.shop)for(let line=0;line<5;line++){
            const f=productionFixture(room,line);assert.ok(f.x+f.width<room.x+room.width);
            assert.equal(r.pick({x:f.x+10,y:f.y+10}),`${['apple','meat','bakery','beverage','snack','footwear','clothing'][room.index]}${line?':'+line:''}`);
        }
        assert.equal(r.pick({x:layout.lift.x+40,y:layout.lift.y+70}),wing?'wingLift':'lift');
    }
    r.destroy();assert.ok(objects.every(o=>o.dead),'Scene replacement disposes every texture object and drawing layer');
});
