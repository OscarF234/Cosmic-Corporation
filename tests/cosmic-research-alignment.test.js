import test from 'node:test';
import assert from 'node:assert/strict';
import {auditResearch} from '../scripts/research-progression-audit.mjs';
import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID as techs} from '../src/cosmic/craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {RESEARCH_BRANCHES,RESEARCH_PACING} from '../src/cosmic/researchProgression.js';
import {homePlanetByDepartment} from '../src/cosmic/data.js';
import {researchInvestment} from '../src/cosmic/researchBalance.js';
import {recipeResearchSeconds} from '../src/cosmic/progressionPressure.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('every research node is acyclic, prices follow prerequisites and ingredient research is reachable',()=>{
    const audit=auditResearch();
    assert.equal(audit.nodesChecked,CRAFTING_RESEARCH.length);
    assert.equal(audit.recipesChecked,Object.keys(recipes).length);
    assert.deepEqual(audit.issues,[]);
});

test('basic bakery research is purchasable without unrelated fruit processing',()=>{
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);
    s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;
    s.planets.aurora.departments.bakery.value=500;
    s.money=s.workshop.researchOffer('recipe-pressed-apple-juice').cost;
    assert.equal(s.workshop.buyResearch('recipe-pressed-apple-juice'),true);
    const quote=s.workshop.researchOffer('recipe-apple-toast-pack');
    assert.equal(quote.requirement,'');s.money=quote.cost;
    assert.equal(s.workshop.buyResearch('recipe-apple-toast-pack'),true);
    assert.equal(s.workshop.accessible('crafted:apple-toast-pack'),true);
    for(const id of ['recipe-puree','recipe-compote','recipe-smoothie','recipe-tropical'])assert.equal(s.workshop.researchComplete(id),false,id);
});

test('fruit research is priced at its actual progression stage with its real ingredients',()=>{
    const smoothie=techs['recipe-smoothie'];
    assert.equal(smoothie.investmentLevel,1000);assert.equal(recipes[smoothie.recipe].level,1000);
    assert.deepEqual(smoothie.requires,['recipe-pressed-apple-juice']);
    assert.equal(smoothie.cost,Math.ceil(researchInvestment({world:0,level:1000,levels:6,seconds:recipeResearchSeconds(1000)})*RESEARCH_PACING.costFactor));
    assert.ok(smoothie.cost>researchInvestment({world:0,level:700,levels:6}));
    assert.deepEqual(techs['recipe-tropical'].requires,['recipe-pressed-apple-juice']);
    assert.ok(techs['recipe-rainbow'].requires.includes('recipe-smoothie'),'A real smoothie ingredient still requires its recipe');
    assert.ok(techs['recipe-enchanted-field-kit'].requires.includes('recipe-luminous-garden-elixir'));
});

test('branch entrances follow the initial recipe and progress through already available planets',()=>{
    for(const branch of RESEARCH_BRANCHES){
        assert.equal(branch.anchor,'recipe-pressed-apple-juice');
        const orders=branch.departments.map(id=>homePlanetByDepartment[id].order);
        for(let i=1;i<orders.length;i++)assert.ok(orders[i]>=orders[i-1],branch.id);
    }
});

test('previously purchased fruit research and goods survive the relaxed graph unchanged',()=>{
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=1500;s.workshop.unlock(false);
    s.crafting.researched=['recipe-pressed-apple-juice','recipe-puree','recipe-compote','recipe-smoothie','recipe-tropical'];
    const before=s.capture(),save=captureCosmicSave(s,1000000),copy=new CosmicSimulation();restoreCosmicSave(copy,save,1000000);
    assert.deepEqual(copy.capture(),before);
});
