import {ProgressionTester} from '../src/cosmic/progressionTesting.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createSaveScheduler,performanceMode,renderDimensions} from '../src/cosmic/performance.js';
import {CosmicSimulation, freshPlanet} from '../src/cosmic/simulation.js';
import {planets, departmentById} from '../src/cosmic/data.js';
import {captureCosmicSave, validateCosmicSave, restoreCosmicSave, createCosmicStore,
    sealCosmicSave, SAVE_KEY, BACKUP_KEY, RECOVERY_KEY} from '../src/cosmic/save.js';
import {SAVE_FORMAT} from '../src/cosmic/saveFormat.js';
import {SAVE_CONTENT} from '../src/cosmic/saveCompatibility.js';
import {CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {legacyCosmicSave} from './helpers/cosmic-legacy-save.js';

const apple='product:fruit:apple', juice='crafted:pressed-apple-juice';
function storage() {
    const values=new Map();
    return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}
function advanced() {
    const sim=new CosmicSimulation();
    sim.money=123456789;
    for (const planet of planets.slice(0,5)) {
        const world=sim.planets[planet.id]=freshPlanet(planet,true);
        world.departments[planet.department].value=2000;
        sim.ensureShips(planet.id);
        for (const product of departmentById[planet.department].catalog)
            if(product.unlockLevel<=2000)sim.remember(planet.department,product.id);
    }
    sim.workshop.unlock(false);sim.crafting.researched.push('recipe-pressed-apple-juice');
    sim.workshop.setPolicy(apple,'store');sim.workshop.setPolicy(juice,'store');
    addMaterial(sim.crafting.inventory,apple,40,400);
    sim.workshop.enqueue(juice,3);
    sim.advance(3.25,{emitEvents:false});
    return sim;
}
const checkpoint=sim=>sealCosmicSave(captureCosmicSave(sim,100000));

test('stored files start with a versioned validation header and a stable damage checksum',()=>{
    const target=storage(),store=createCosmicStore(target),sim=advanced();
    store.write(sim);
    const text=target.getItem(SAVE_KEY),file=JSON.parse(text);
    assert.equal(Object.keys(file)[0],'header');
    assert.equal(file.header.code,SAVE_FORMAT.code);
    assert.equal(file.header.schemaVersion,SAVE_FORMAT.schemaVersion);
    assert.match(file.header.checksum,/^fnv1a32:[a-f0-9]{8}$/);
    // Whitespace/key order changes must not look like damaged progress.
    const reordered=JSON.parse(JSON.stringify(file,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
        ?Object.fromEntries(Object.entries(v).reverse()):v,4));
    const copy=new CosmicSimulation();restoreCosmicSave(copy,reordered,file.savedAt);
    assert.deepEqual(copy.capture(),sim.capture());
    assert.equal(store.migrated,false);
});

test('the actual download handler seals exported files and downloads recovery originals verbatim',async()=>{
    const source=readFileSync(new URL('../src/cosmic/ui.js',import.meta.url),'utf8');
    const handler=source.slice(source.indexOf('    function download(data, name)'),source.indexOf('    function openData()'));
    let blob,filename;
    const download=runInNewContext(`${handler}\ndownload;`,{
        Blob,sealCosmicSave,validateCosmicSave,
        URL:{createObjectURL(value){blob=value;return 'blob:test';},revokeObjectURL(){}},
        document:{createElement(){return {set download(value){filename=value;},click(){}};}},setTimeout(){}
    });
    download(captureCosmicSave(advanced(),100000),'corporation.json');
    const text=await blob.text(),exported=JSON.parse(text);
    assert.equal(filename,'corporation.json');
    assert.equal(Object.keys(exported)[0],'header');assert.ok(exported.header.checksum);
    assert.doesNotThrow(()=>validateCosmicSave(exported));
    const raw=' {a damaged original\n';download(raw,'before-update.json');
    assert.equal(await blob.text(),raw);assert.equal(filename,'before-update.json');
});

test('checksum mismatches recover the last good file and preserve the damaged original',()=>{
    const target=storage(),store=createCosmicStore(target),sim=advanced();
    store.write(sim);const old=target.getItem(SAVE_KEY);
    sim.advance(5);store.write(sim);
    const damaged=JSON.parse(target.getItem(SAVE_KEY));damaged.state.money++;
    const text=JSON.stringify(damaged);target.setItem(SAVE_KEY,text);
    assert.throws(()=>validateCosmicSave(damaged),/checksum/);
    const saved=store.load();assert.equal(store.recovered,true);
    assert.deepEqual(saved,JSON.parse(old));
    const copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);store.write(copy);
    assert.equal(target.getItem(RECOVERY_KEY),text);
    assert.equal(store.recoveryText(),text);
    assert.doesNotThrow(()=>store.load());
});

test('headerless saves migrate without changing money, levels, discoveries, cargo or inventory',()=>{
    const sim=advanced(),file=captureCosmicSave(sim,100000);delete file.header;
    const original=JSON.stringify(file,null,2),target=storage();target.setItem(SAVE_KEY,original);
    const store=createCosmicStore(target),saved=store.load();
    assert.equal(store.migrated,true);
    assert.equal(target.getItem(SAVE_KEY),original,'Loading alone does not alter the original');
    const copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);
    assert.deepEqual(copy.capture(),sim.capture());store.write(copy);
    assert.equal(target.getItem(RECOVERY_KEY),original);
    const reloaded=createCosmicStore(target);assert.ok(reloaded.load().header.checksum);
    assert.equal(reloaded.migrated,false,'Migration runs once');
    copy.advance(10);store.write(copy);
    assert.equal(target.getItem(RECOVERY_KEY),original,'Later autosaves retain the pre-update file');
});

test('historical layouts still migrate through their existing conversions into the new format',()=>{
    for(const curve of [1,2,3]) {
        const old=legacyCosmicSave({curve,layout:1});
        const migrated=validateCosmicSave(old);
        assert.equal(migrated.header.content,SAVE_CONTENT);
        assert.equal(migrated.state.money,old.state.money);
        assert.equal(migrated.state.worldLayoutVersion,3);
        assert.equal(old.state.worldLayoutVersion,1,'Migration never mutates its input');
        assert.doesNotThrow(()=>validateCosmicSave(sealCosmicSave(migrated)));
    }
});

test('an explicit revision-zero header upgrades through the ordered migration registry',()=>{
    const file=captureCosmicSave(advanced(),100000);
    file.header={code:SAVE_FORMAT.code,formatVersion:1,schemaVersion:0};
    const migrated=validateCosmicSave(sealCosmicSave(file));
    assert.equal(migrated.header.schemaVersion,1);
    assert.deepEqual(migrated.state,file.state);
    assert.doesNotThrow(()=>validateCosmicSave(migrated));
});

test('an updated roster adds only new locked planets, never resets a missing existing one',()=>{
    const file=captureCosmicSave(advanced(),100000),last=planets.at(-1);
    delete file.state.planets[last.id];file.header.content='previous-content';
    file.header.worlds=file.header.worlds.filter(id=>id!==last.id);
    const migrated=validateCosmicSave(sealCosmicSave(file));
    assert.equal(migrated.state.planets[last.id].owned,false);
    assert.equal(migrated.state.planets.venus.departments.fruit.value,2000);
    assert.equal(migrated.state.money,file.state.money);
    const broken=structuredClone(file);broken.header.worlds.push(last.id);
    assert.throws(()=>validateCosmicSave(sealCosmicSave(broken)),/invalid corporation/);
});

test('recipe gate updates retain learned recipes and stocked crafted goods',t=>{
    const sim=advanced(),file=captureCosmicSave(sim,100000);
    addMaterial(file.state.crafting.inventory,juice,8,40);
    file.header.content='older-recipe-gates';
    const recipe=recipes[juice],previous=recipe.level;t.after(()=>recipe.level=previous);
    recipe.level=3000;
    const migrated=validateCosmicSave(sealCosmicSave(file)),copy=new CosmicSimulation();
    restoreCosmicSave(copy,migrated,migrated.savedAt);
    assert.equal(copy.workshop.accessible(juice),true);
    assert.equal(copy.crafting.inventory[juice].quantity,8);
    assert.ok(copy.workshop.recipeUnlocked(juice));
    assert.equal(copy.planets.venus.departments.fruit.value,2000);
    assert.deepEqual(copy.discoveries,sim.discoveries);
});

test('paid crafting keeps original input refunds, output and timing across recipe updates',t=>{
    const sim=advanced(),file=checkpoint(sim),recipe=recipes[juice];
    const previous={seconds:recipe.seconds,output:recipe.output,ingredients:recipe.ingredients};
    t.after(()=>Object.assign(recipe,previous));
    const paidInput=recipe.ingredients[0].quantity;
    recipe.seconds=100;recipe.output=24;recipe.ingredients=[{id:apple,quantity:paidInput*3}];
    const copy=new CosmicSimulation();restoreCosmicSave(copy,file,file.savedAt);
    copy.advance(5);
    assert.equal(copy.crafting.inventory[juice].quantity,8,'Original eight-second batch produces eight units');
    assert.equal(copy.workshop.cancel(copy.crafting.queue[0].id),true);
    assert.equal(copy.crafting.inventory[apple].quantity,40-paidInput,'Only the completed batch stays spent; unfinished inputs are refunded');
    assert.equal(copy.crafting.inventory[apple].value,(40-paidInput)*10);
    assert.doesNotThrow(()=>validateCosmicSave(captureCosmicSave(copy)));
});

test('older active jobs retain their duration even if it is no longer offered by current research',()=>{
    const file=captureCosmicSave(advanced(),100000),job=file.state.crafting.queue[0];
    delete job.recipeSnapshot;job.secondsPerBatch=17;job.endsAt=job.startedAt+17*job.batches;
    delete file.header;
    const copy=new CosmicSimulation();restoreCosmicSave(copy,file,file.savedAt);
    assert.equal(copy.crafting.queue[0].secondsPerBatch,17);
    copy.advance(14);assert.equal(copy.crafting.inventory[juice].quantity,8);
    assert.equal(copy.workshop.cancel(copy.crafting.queue[0].id),true);
    assert.equal(copy.crafting.inventory[apple].quantity,40-recipes[juice].ingredients[0].quantity);
});

test('newer or unknown formats never roll back to an older backup or overwrite progress',()=>{
    for(const mutate of [h=>h.schemaVersion++,h=>h.formatVersion++,h=>h.code='OTHER-GAME']){
        const target=storage(),store=createCosmicStore(target),future=captureCosmicSave(advanced(),100000);
        mutate(future.header);const text=JSON.stringify(future);target.setItem(SAVE_KEY,text);
        if(future.header.code===SAVE_FORMAT.code)target.setItem(BACKUP_KEY,JSON.stringify(checkpoint(new CosmicSimulation())));
        assert.throws(()=>store.load(),/newer|header/);
        assert.throws(()=>store.write(new CosmicSimulation()),/paused/);
        assert.equal(target.getItem(SAVE_KEY),text);
        assert.equal(store.recoveryText(),text);
    }
});

test('failed original-backup writes stop migration before replacing the only save',()=>{
    const target=storage(),file=captureCosmicSave(advanced(),100000);delete file.header;
    const text=JSON.stringify(file);target.setItem(SAVE_KEY,text);
    const store=createCosmicStore({...target,setItem(key,value){if(key===RECOVERY_KEY)throw Error('Storage full');target.setItem(key,value);}});
    const loaded=store.load(),copy=new CosmicSimulation();restoreCosmicSave(copy,loaded,loaded.savedAt);
    assert.throws(()=>store.write(copy),/Storage full/);
    assert.equal(target.getItem(SAVE_KEY),text);
});

test('explicit valid imports preserve unreadable originals; blind writes cannot erase them',()=>{
    const target=storage();target.setItem(SAVE_KEY,'{broken original');
    const blind=createCosmicStore(target);assert.throws(()=>blind.write(new CosmicSimulation()));
    assert.equal(target.getItem(SAVE_KEY),'{broken original');
    const store=createCosmicStore(target);assert.throws(()=>store.load());
    assert.equal(store.write(advanced(),{replaceUnreadable:true}),true);
    assert.equal(target.getItem(RECOVERY_KEY),'{broken original');
    assert.equal(store.load().state.planets.venus.departments.fruit.value,2000);
});

test('migrated offline progress is credited once and remains identical to online shipping and crafting',()=>{
    const sim=advanced(),file=captureCosmicSave(sim,100000);delete file.header;
    const copy=new CosmicSimulation();sim.advance(120);
    restoreCosmicSave(copy,file,220000);assert.deepEqual(copy.capture(),sim.capture());
    const saved=checkpoint(copy),again=new CosmicSimulation();
    const receipt=restoreCosmicSave(again,saved,saved.savedAt);
    assert.equal(receipt.earned,0);assert.deepEqual(again.capture(),copy.capture());
});

test('the real import handler commits only after persistence succeeds and retains the unreadable original',()=>{
    const source=readFileSync(new URL('../src/cosmic/main.js',import.meta.url),'utf8')
        .replace(/^import .*;[\r\n]*/gm,'').replace('export default function','function');
    const target=storage();target.setItem(SAVE_KEY,'{unreadable original');
    let full=true,simulation,callbacks,pending;
    const store=createCosmicStore({...target,setItem(key,value){if(full)throw Error('Storage full');target.setItem(key,value);}});
    const boot=runInNewContext(`${source}\nstartCosmicCorporation;`,{
        CosmicSimulation,ProgressionTester,createCosmicStore:()=>store,restoreCosmicSave,performanceMode,renderDimensions,
        createSaveScheduler:write=>createSaveScheduler(write,{setTimer(fn){pending=fn;return 1;},clearTimer(){pending=null;}}),
        createCosmicUI(state,_store,handlers){simulation=state;callbacks=handlers;return {notify(){}};},
        CosmicScene:class{},Game:class{constructor(){this.events={once(){}};}},AUTO:0,Scale:{NONE:0},
        ResizeObserver:class{},document:{getElementById:()=>({clientWidth:800,clientHeight:600})}
    });
    boot();const before=simulation.capture(),sim=advanced(),file=captureCosmicSave(sim);
    assert.throws(()=>callbacks.onImport(file),/Storage full/);
    assert.deepEqual(simulation.capture(),before);
    assert.equal(target.getItem(SAVE_KEY),'{unreadable original');
    full=false;callbacks.onImport(file);
    assert.equal(simulation.planets.venus.departments.fruit.value,2000);
    assert.equal(target.getItem(RECOVERY_KEY),'{unreadable original');
    callbacks.save();pending?.();assert.equal(store.load().state.planets.venus.departments.fruit.value,2000);
    callbacks.tester.start();const protectedSave=target.getItem(SAVE_KEY);
    callbacks.tester.move(8);assert.equal(callbacks.save(),false);
    assert.equal(target.getItem(SAVE_KEY),protectedSave,'Temporary tests cannot overwrite the normal save');
    assert.throws(()=>callbacks.onImport(file),/Return to your save/);
    assert.throws(()=>callbacks.onReset(),/Return to your save/);
    callbacks.tester.finish();assert.equal(simulation.planets.venus.departments.fruit.value,2000);
    callbacks.save();pending?.();assert.equal(store.load().state.planets.venus.departments.fruit.value,2000);
});
