import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING} from '../src/cosmic/craftingConfig.js';
import {CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {materialBandsForPlanet} from '../src/cosmic/planetMaterialCosts.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('level 250 opens crafting once with research ready and materials beginning on the next level',()=>{
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=249;s.money=1e100;
    assert.equal(s.workshop.unlock(false),false);assert.equal(s.crafting.unlocked,false);
    assert.equal(s.buyUpgrade('venus','fruit','level'),true);assert.equal(s.crafting.unlocked,true);
    assert.equal(s.drainEvents().filter(e=>e.kind==='craftingUnlocked').length,1);
    assert.equal(s.workshop.unlock(),false);
    const offer=s.workshop.researchOffer('recipe-pressed-apple-juice');
    assert.equal(offer.requirement,'');assert.equal(offer.canBuy,true);
    assert.equal(s.workshop.buyResearch('recipe-pressed-apple-juice'),true);
    assert.equal(s.workshop.accessible('crafted:pressed-apple-juice'),true);
    assert.deepEqual(s.quote('venus','fruit','level').materials,CRAFTING.bands[0].materials);
    assert.equal(s.buyUpgrade('venus','fruit','level'),false);
});

test('Verdara recipes and their material tiers move together while local industries retain their stages',()=>{
    const stages={'pressed-apple-juice':250,'strawberry-puree':500,'berry-compote-pilot':750,'orchard-smoothie':1000};
    for(const [id,level] of Object.entries(stages))assert.equal(recipes[`crafted:${id}`].level,level);
    assert.equal(CRAFTING.bands[0].from,251);assert.equal(CRAFTING.bands[1].from,351);
    assert.equal(CRAFTING.bands.at(-1).to,10000);assert.equal(CRAFTING.splitProductionLevel,2000);
    assert.equal(materialBandsForPlanet('aurora')[0].from,501);
    assert.equal(recipes['crafted:apple-toast-pack'].level,500);
});

test('an older locked save between levels 250 and 499 opens crafting without erasing progress',()=>{
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=300;s.money=123456;
    const save=captureCosmicSave(s,1000000),copy=new CosmicSimulation();restoreCosmicSave(copy,save,1000000);
    copy.advance(1);assert.equal(copy.crafting.unlocked,true);
    assert.equal(copy.planets.venus.departments.fruit.value,300);assert.ok(copy.money>=123456);
    assert.deepEqual(copy.discoveries,s.discoveries);
});
