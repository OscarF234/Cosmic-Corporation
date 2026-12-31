import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {TUTORIALS,availableTutorials,pendingTutorials,tutorialPlacement} from '../src/cosmic/tutorialProgress.js';
import {ProgressionTester,TEST_MILESTONES,createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave,createCosmicStore,SAVE_KEY,RECOVERY_KEY,sealCosmicSave} from '../src/cosmic/save.js';

const legacyFile=()=>JSON.parse(readFileSync(new URL('./fixtures/fleet-v1-missing-legacy-source.json',import.meta.url),'utf8'));

test('the actual failing fleet save migrates without changing money, stock, cargo or progression',()=>{
    const original=legacyFile(),bytes=JSON.stringify(original),s=new CosmicSimulation();
    assert.ok(original.state.logistics.ships.every(ship=>ship.legacyPermit&&!ship.legacySource));
    restoreCosmicSave(s,original,original.savedAt);
    for(const field of ['money','elapsed','stats','discoveries','runDiscoveries','questClaims','permanentIncome'])assert.deepEqual(s[field],original.state[field],field);
    const {recipeUnlockVersion,legacyRecipes,researchTreeVersion,retainedResearch,...crafting}=s.crafting;
    assert.equal(researchTreeVersion,2);assert.deepEqual(retainedResearch,original.state.crafting.researched);
    const {legacyRecipes:priorRecipes,...priorCrafting}=original.state.crafting;
    assert.deepEqual(crafting,priorCrafting);assert.equal(recipeUnlockVersion,1);
    assert.ok(priorRecipes.every(id=>legacyRecipes.includes(id)),'Every previously learned recipe is retained');
    assert.equal(s.logistics.ships.length,7);
    for(const ship of s.logistics.ships){
        const prior=original.state.logistics.ships.find(old=>old.id===ship.id);
        assert.equal(ship.legacySource,prior.source);assert.deepEqual(ship.items,prior.items);
        assert.equal(ship.quantity,prior.quantity);assert.equal(ship.value,prior.value);assert.equal(ship.arrivesAt,prior.arrivesAt);
    }
    for(const [id,p] of Object.entries(s.planets))assert.deepEqual(p.departments,original.state.planets[id].departments);
    assert.equal(JSON.stringify(original),bytes,'The original file is never mutated');
    const saved=captureCosmicSave(s,original.savedAt),again=new CosmicSimulation();
    assert.doesNotThrow(()=>validateCosmicSave(saved));restoreCosmicSave(again,saved,saved.savedAt);assert.deepEqual(again.capture(),s.capture());
});

test('first migrated write retains the original file byte-for-byte and the new save reloads',()=>{
    const text=JSON.stringify(legacyFile(),null,2),values=new Map([[SAVE_KEY,text]]);
    const store=createCosmicStore({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}),s=new CosmicSimulation();
    const saved=store.load();assert.equal(store.migrated,true);restoreCosmicSave(s,saved,saved.savedAt);store.write(s);
    assert.equal(values.get(RECOVERY_KEY),text);assert.equal(store.load().state.logistics.ships.length,7);
});

test('route-origin migration does not accept conflicting cargo or bypass the original damage check',()=>{
    const damaged=legacyFile();damaged.state.money++;assert.throws(()=>validateCosmicSave(damaged),/checksum/);
    const conflict=legacyFile();conflict.state.planets.venus.ships[0].quantity++;
    assert.throws(()=>validateCosmicSave(sealCosmicSave(conflict)));
});

test('existing saves baseline already-available explanations; new unlocks queue once',()=>{
    const old=legacyFile(),s=new CosmicSimulation();restoreCosmicSave(s,old,old.savedAt);
    assert.deepEqual(pendingTutorials(s),[]);
    s.network.purchase('tanker');assert.deepEqual(pendingTutorials(s).map(t=>t.id),['equipment']);
    s.tutorial.seen.push('equipment');assert.deepEqual(pendingTutorials(s),[]);
    const saved=captureCosmicSave(s,old.savedAt),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);assert.deepEqual(pendingTutorials(copy),[]);
    const fresh=new CosmicSimulation();assert.deepEqual(pendingTutorials(fresh).map(t=>t.id),['welcome']);
    fresh.tutorial.enabled=false;assert.deepEqual(pendingTutorials(fresh),[]);
});

test('every progression test milestone is reloadable and queues its own unlocked explanations',()=>{
    for(let index=0;index<TEST_MILESTONES.length;index++){
        const stage=TEST_MILESTONES[index],s=createTestMilestone(index),saved=captureCosmicSave(s,100000);
        assert.doesNotThrow(()=>validateCosmicSave(saved),stage.name);
        assert.equal(Object.values(s.planets).filter(p=>p.owned).length,stage.worlds);
        assert.equal(s.planets.venus.departments.fruit.value,stage.level);
        assert.ok(pendingTutorials(s).length>0,stage.name);
        assert.ok(pendingTutorials(s).every(t=>stage.show.includes(t.id)),stage.name);
        assert.ok(s.logistics.ships.every(ship=>ship.source===null||s.planets[ship.planetId].owned));
    }
});

test('temporary progression can move both ways and restore the exact real corporation',()=>{
    const s=createTestMilestone(4),before=s.capture();let writes=0;
    const tester=new ProgressionTester(s,{now:()=>1800000000000,checkpoint:()=>writes++});
    tester.start();assert.equal(writes,1);assert.equal(tester.active,true);assert.equal(s.money,25);
    tester.move(8);assert.equal(s.planets.venus.departments.fruit.value,4000);
    tester.move(2);assert.equal(s.planets.venus.departments.fruit.value,100);
    tester.move(-5);assert.equal(tester.index,0);
    tester.finish();assert.equal(tester.active,false);assert.deepEqual(s.capture(),before);assert.equal(writes,1);
});

test('returning from test mode credits time only to the original corporation',()=>{
    const s=createTestMilestone(3),original=s.capture();let now=1800000000000;
    const tester=new ProgressionTester(s,{now:()=>now});tester.start();tester.move(8);s.money=1e100;
    now+=60000;tester.finish();const expected=new CosmicSimulation();expected.restore(original);expected.advance(60,{emitEvents:false});expected.drainEvents();
    assert.deepEqual(s.capture(),expected.capture());assert.ok(s.money<1e100);
});

test('a failed checkpoint cannot enter test mode or replace the real state',()=>{
    const s=new CosmicSimulation(),before=s.capture(),tester=new ProgressionTester(s,{checkpoint(){throw Error('Storage full');}});
    assert.throws(()=>tester.start(),/Storage full/);assert.equal(tester.active,false);assert.deepEqual(s.capture(),before);
});

test('tutorial progress rejects malformed state without adding restrictions to old saves',()=>{
    const s=new CosmicSimulation(),saved=captureCosmicSave(s,0);
    for(const mutate of [state=>state.seen.push('welcome','welcome'),state=>state.enabled='yes',state=>state.seen=['<script>'],state=>state.version=2]){
        const bad=structuredClone(saved);mutate(bad.state.tutorial);assert.throws(()=>validateCosmicSave(bad));
    }
    const legacy=structuredClone(saved);delete legacy.state.tutorial;assert.doesNotThrow(()=>validateCosmicSave(legacy));
    assert.equal(new Set(TUTORIALS.map(t=>t.id)).size,TUTORIALS.length);
});

test('tutorial panels and arrow geometry remain finite within narrow and desktop viewports',()=>{
    for(const [width,height] of [[390,844],[320,568],[1440,900],[920,600]])for(const target of [
        {x:18,y:16,width:75,height:42},{x:width-145,y:40,width:125,height:42},
        {x:width/2,y:height-170,width:130,height:100}]){
        const p=tutorialPlacement(target,width,height,350,235);
        assert.ok(p.x>=0&&p.y>=0&&p.x+p.width<=width&&p.y+235<=height);
        assert.ok(Object.values(p.arrow).every(Number.isFinite));
    }
});
