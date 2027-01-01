import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH_BY_ID as techs} from '../src/cosmic/craftingResearch.js';
import {RECIPE_UPGRADE_USES,recipeUseLabel} from '../src/cosmic/recipeUses.js';
import {levelInvestmentSeconds,recipeResearchSeconds} from '../src/cosmic/progressionPressure.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';

test('Orchard Smoothie is a staged investment with a nearby, real upgrade purpose',()=>{
    const sim=new CosmicSimulation();sim.planets.venus.departments.fruit.value=999;sim.workshop.unlock(false);
    sim.money=1e100;sim.crafting.researched=['recipe-pressed-apple-juice'];
    addMaterial(sim.crafting.inventory,'crafted:pressed-apple-juice',1000,1000);
    assert.equal(sim.workshop.buyResearch('recipe-smoothie'),false);
    assert.equal(sim.workshop.researchOffer('recipe-smoothie').requirement,'Verdara level 1000');
    sim.planets.venus.departments.fruit.value=1000;
    assert.equal(sim.workshop.buyResearch('recipe-smoothie'),true);
    const uses=RECIPE_UPGRADE_USES['crafted:orchard-smoothie'];
    assert.equal(uses[0].from,1051);assert.ok(uses.length>=2);
    assert.equal(recipeUseLabel('crafted:orchard-smoothie'),'Verdara upgrades · Lv 1,051+');
    assert.ok(sim.workshop.upgradeMaterials('venus','fruit',1051).some(i=>i.id==='crafted:orchard-smoothie'));
});

test('every production-chain recipe pays for upgrades, while logistics recipes retain their fleet and supply purposes',()=>{
    let upgradeRecipes=0;
    for(const recipe of CRAFTING_RECIPES){
        assert.ok(recipeUseLabel(recipe.id),recipe.id);
        const uses=RECIPE_UPGRADE_USES[recipe.id];
        if(uses.length){
            upgradeRecipes++;
            assert.ok(uses[0].from>recipe.level,recipe.id);
            assert.ok(uses[0].from-recipe.level<=101,recipe.id);
        }else assert.equal(recipe.planetId,'venus',recipe.id); // Logistics intermediates.
    }
    assert.equal(upgradeRecipes,97);
});

test('learned late recipes, stock and money survive loading below their new purchase gate',()=>{
    const sim=new CosmicSimulation();sim.planets.venus.departments.fruit.value=999;sim.workshop.unlock(false);
    sim.money=123456789;sim.crafting.researched=['recipe-pressed-apple-juice','recipe-smoothie'];
    addMaterial(sim.crafting.inventory,'crafted:orchard-smoothie',32,1000);
    const saved=captureCosmicSave(sim,1000000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,1000000);
    assert.equal(copy.money,sim.money);assert.equal(copy.workshop.accessible('crafted:orchard-smoothie'),true);
    assert.deepEqual(copy.crafting.inventory,sim.crafting.inventory);
    assert.equal(copy.workshop.researchComplete('recipe-smoothie'),true);
});

test('cash and research investment budgets increase gradually without altering recipe durations',()=>{
    assert.equal(levelInvestmentSeconds(1),70);assert.equal(levelInvestmentSeconds(250),70);
    for(let l=251;l<=10000;l++){
        assert.ok(levelInvestmentSeconds(l)>=levelInvestmentSeconds(l-1));
        assert.ok(recipeResearchSeconds(l)>=recipeResearchSeconds(l-1));
    }
    assert.equal(techs['recipe-smoothie'].investmentLevel,1000);
    assert.equal(recipes['crafted:orchard-smoothie'].level,1000);
});
