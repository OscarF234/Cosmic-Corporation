import {newIndustryDefinitions} from '../src/cosmic/industryCatalogs.js';
import {legacyCosmicSave} from './helpers/cosmic-legacy-save.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ownWorld, ownDepartment } from './helpers/cosmic-fixtures.js';
import { frost, frostDepartment } from '../src/game/data/frost.js';
import { toyDepartment } from '../src/game/data/toys.js';
import { departments } from '../src/game/data/departments.js';
import { PROGRESSION, discoveryLevel, progressionCatalog, productionRate, migrateProductLevel } from '../src/cosmic/progression.js';
import { CosmicSimulation, freshPlanet } from '../src/cosmic/simulation.js';
import { previousWorldDepartments } from '../src/cosmic/worldMigration.js';
import { planets, research, departments as activeDepartments, departmentById, legacyDepartmentById } from '../src/cosmic/data.js';
import { captureCosmicSave, restoreCosmicSave, validateCosmicSave, migrateLegacy } from '../src/cosmic/save.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { captureSave } from '../src/game/simulation/saveGame.js';

test('Frost & Freeze has fifty distinct products in the requested discovery order', () => {
    assert.equal(frostDepartment.name, 'Frost & Freeze');
    assert.equal(frost.length, 50);
    assert.equal(new Set(frost.map(p => p.id)).size, 50);
    assert.equal(frost[0].name, 'Ice Cubes');
    assert.equal(frost[19].name, 'Ice Cream Cake');
    assert.equal(frost[29].name, 'Frozen Dragon Egg');
    assert.equal(frost[39].name, "Titan's Frozen Feast");
    assert.equal(frost[49].name, 'Eternal Cosmos Parfait');
    assert.ok(frost.every(p => p.description && p.shape && /^#[\da-f]{6}$/i.test(p.color)));
});

test('discovery gaps stay bounded throughout each fifty-product collection', () => {
    for (const department of [...departments, frostDepartment, toyDepartment]) {
        const catalog = progressionCatalog(department.catalog);
        assert.equal(catalog.length, 50);
        assert.equal(catalog.at(-1).unlockLevel, 4800);
        for (let i = 1; i < catalog.length; i++) {
            const gap = catalog[i].unlockLevel - catalog[i - 1].unlockLevel;
            assert.ok(gap > 0 && gap <= 150);
            assert.equal(catalog[i].id, department.catalog[i].id);
            const jump=catalog[i].multiplier/catalog[i-1].multiplier;
            assert.ok(jump>1&&jump*catalog[i].profitMultiplier>=2);
            if(i>1)assert.ok(jump>catalog[i-1].multiplier/catalog[i-2].multiplier);
        }
    }
});

test('the production curve rewards every level without exponential late-game acceleration', () => {
    assert.equal(productionRate(1), .7);
    for (let level = 2; level <= 50; level++) assert.ok(productionRate(level) > productionRate(level - 1));
    assert.ok(productionRate(50) > 30 && productionRate(50) < 40);
    assert.ok(productionRate(22) / productionRate(21) < productionRate(21) / productionRate(20));
});

test('old value levels migrate without changing discovered product or skipping the next one', () => {
    for (const department of [...departments, frostDepartment, toyDepartment]) {
        const old = department.catalog, updated = progressionCatalog(old);
        for (let level = 1; level <= old.at(-1).unlockLevel; level++) {
            const mapped = migrateProductLevel(level, old, updated);
            assert.equal(updated.findLastIndex(p => p.unlockLevel <= mapped), old.findLastIndex(p => p.unlockLevel <= level));
        }
        assert.equal(migrateProductLevel(old.at(-1).unlockLevel, old, updated), discoveryLevel(49));
        assert.deepEqual(old.map(p => p.id), updated.map(p => p.id));
    }
});

test('all 30 industries preserve fifty unique ordered products and stable namespaced IDs',()=>{
    assert.equal(activeDepartments.length,30);
    for(const department of activeDepartments) {
        assert.equal(department.catalog.length,50,department.name);
        assert.equal(new Set(department.catalog.map(p=>p.id)).size,50);
        assert.ok(department.catalog.every((p,i)=>p.unlockLevel===discoveryLevel(i)));
    }
    for(const [type,name,,names] of newIndustryDefinitions) {
        assert.equal(departmentById[type].name,name);
        assert.deepEqual(departmentById[type].catalog.map(p=>p.name),names.split('|'));
        assert.ok(departmentById[type].catalog.every(p=>p.artStatus==='pending'));
    }
    assert.equal(departmentById.vegetable.catalog.at(-1).name,'Genesis Seed Pod');
    assert.equal(departmentById.oddity.catalog.at(-1).name,'The First Impossible Thing');
});

test('current multi-department saves split industries, merge best levels, conserve stock and convert retired engines',()=>{
    const file=legacyCosmicSave(),s=file.state;
    s.planets.venus.departments.bakery={owned:true,value:100,speed:12,mastery:1,stock:[{productId:'bread',quantity:5,value:20}]};
    const bread=departmentById.bakery.catalog[0].id;s.planets.venus.departments.bakery.stock[0].productId=bread;
    s.planets.venus.engine=20;s.planets.venus.transport=5;s.stats.produced=5;
    s.planets.aurora.owned=true;s.planets.aurora.departments.fruit.owned=true;
    s.planets.aurora.departments.bakery={owned:true,value:150,speed:8,mastery:1,stock:[{productId:bread,quantity:3,value:18}]};
    s.stats.produced+=3;s.researched=['production','capacity','charter','drives','catalog','materials','infrastructure','curvature'];
    const original=structuredClone(file),migrated=validateCosmicSave(file),d=migrated.state.planets.aurora.departments.bakery;
    assert.deepEqual(file,original);assert.equal(migrated.state.worldLayoutVersion,3);assert.equal(migrated.state.progressionVersion,4);
    assert.equal(d.value,150);assert.equal(d.speed,12);assert.deepEqual(d.stock,[{productId:bread,quantity:8,value:38}]);
    assert.equal(migrated.state.planets.aurora.engine,1);assert.ok(migrated.state.planets.aurora.legacyTransportBonus>1);
    assert.equal(migrated.state.money,s.money);assert.deepEqual(migrated.state.stats,s.stats);
    assert.deepEqual(validateCosmicSave(migrated),migrated);
});

test('mixed historical cargo retains exact sale value, pays only once and retires overflow ships',()=>{
    const file=legacyCosmicSave(),s=file.state;
    const bread=departmentById.bakery.catalog[0].id;
    s.planets.venus.departments.bakery.owned=true;
    s.cargo=[{id:1,planetId:'venus',departedAt:18,arrivesAt:24,quantity:5,value:30,
        items:[{department:'fruit',productId:'apple',quantity:2,value:10},{department:'bakery',productId:bread,quantity:3,value:20}]}];
    s.nextCargoId=2;s.stats.produced=5;s.stats.shipped=5;
    const a=new CosmicSimulation(),b=new CosmicSimulation();restoreCosmicSave(a,file,file.savedAt);restoreCosmicSave(b,file,file.savedAt+4000);
    assert.equal(a.cargo.reduce((n,c)=>n+c.value,0),30);assert.ok(a.cargo.every(c=>c.arrivesAt===24));
    a.advance(4);assert.equal(a.stats.earned,30);assert.deepEqual(a.capture(),b.capture());
    a.advance(1);assert.equal(a.stats.earned,30);
    // Old dispatch cadence could create more simultaneous batches than fleet levels.
    const overflow=structuredClone(file);overflow.state.cargo.push({...structuredClone(overflow.state.cargo[0]),id:2});
    overflow.state.nextCargoId=3;overflow.state.stats.produced=10;overflow.state.stats.shipped=10;
    const c=new CosmicSimulation();restoreCosmicSave(c,overflow,overflow.savedAt);assert.ok(c.planets.venus.ships.some(ship=>ship.retire));
    c.advance(120);assert.equal(c.planets.venus.ships.length,c.planets.venus.transport);
    validateCosmicSave(captureCosmicSave(c));
});

test('all supported historical curves/layouts migrate without changing backups or losing a product identity',()=>{
    for(const curve of [1,2,3])for(const layout of [1,2]) {
        if(curve===1&&layout===2)continue;
        const file=legacyCosmicSave({curve,layout}),original=structuredClone(file);
        const migrated=validateCosmicSave(file);assert.deepEqual(file,original);
        assert.equal(migrated.state.progressionVersion,4);assert.equal(migrated.state.worldLayoutVersion,3);
        assert.equal(migrated.state.planets.venus.departments.fruit.value,1);assert.equal(migrated.state.money,file.state.money);
        assert.deepEqual(validateCosmicSave(migrated),migrated);
    }
});

test('invalid historical/current schemas cannot hide corruption behind migration',()=>{
    for(const mutate of [s=>s.planets.venus.departments.fruit.value=-1,s=>delete s.planets.venus.departments.bakery,
        s=>s.worldLayoutVersion=999,s=>s.progressionVersion=999,s=>s.planets.venus.engine=201]) {
        const file=legacyCosmicSave();mutate(file.state);assert.throws(()=>validateCosmicSave(file));
    }
    const current=captureCosmicSave(new CosmicSimulation());delete current.state.planets.glacia.departments.frost;
    assert.throws(()=>validateCosmicSave(current));
});
