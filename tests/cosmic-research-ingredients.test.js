import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {createResearchIngredientIcon,researchIngredientName,maskResearchIngredientNames} from '../src/cosmic/researchIngredientUI.js';
import {createCraftingResearchUI} from '../src/cosmic/craftingResearchUI.js';

function documentStub(t){
    const previous=globalThis.document;
    class Element extends EventTarget{
        constructor(){super();this.children=[];this.dataset={};this.style={};this.attributes={};this.className='';this.textContent='';this.hidden=false;this.disabled=false;this.classList={toggle(){},add(){},remove(){}};}
        append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
        replaceChildren(...nodes){this.children=[];this.append(...nodes);}
        remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
        focus(){}
        click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
        setAttribute(name,value){this.attributes[name]=value;}
        all(){return this.children.flatMap(n=>[n,...n.all()]);}
        querySelectorAll(selector){return this.all().filter(n=>selector.startsWith('.')?n.className.split(' ').includes(selector.slice(1)):n.tagName===selector);}
        querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
    }
    globalThis.document={createElement:tag=>Object.assign(new Element(),{tagName:tag})};
    t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
    return new Element();
}
function simulation(){const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);s.money=1e100;return s;}

test('locked crafted ingredients retain their artwork outline while hiding names in text, tooltips and alt labels',t=>{
    documentStub(t);const s=simulation(),id='crafted:pressed-apple-juice',before=s.capture();
    const view=createResearchIngredientIcon(s.workshop,id),image=view.element.querySelectorAll('img')[0];
    assert.equal(view.refresh(),'???');assert.equal(view.element.title,'???');assert.equal(image.alt,'???');
    assert.equal(view.element.attributes['aria-label'],'???');assert.equal(view.element.dataset.unknown,'true');
    assert.equal(view.element.style.filter,'brightness(0) invert(.65)');assert.ok(image.src.includes('pressed-apple-juice'));
    assert.deepEqual(s.capture(),before,'Presentation never changes progress or stock');
    assert.equal(s.workshop.buyResearch('recipe-pressed-apple-juice'),true);
    assert.equal(view.refresh(),'Pressed Apple Juice');assert.equal(image.alt,'Pressed Apple Juice');
    assert.equal(view.element.style.filter,'');assert.equal(view.element.dataset.unknown,'false');
});

test('discovered empty products remain visible; ingredients on locked planets reveal when unlocked',t=>{
    documentStub(t);const s=simulation(),water='product:beverage:bottled-water';
    assert.equal(researchIngredientName(s.workshop,'product:fruit:apple'),'Apple');assert.equal(s.crafting.inventory['product:fruit:apple'],undefined);
    const view=createResearchIngredientIcon(s.workshop,water);assert.equal(view.refresh(),'???');
    s.planets.europa.owned=s.planets.europa.departments.beverage.owned=true;
    assert.equal(view.refresh(),'Bottled Water');assert.equal(view.element.style.filter,'');
});

test('requirements hide only locked ingredient identities and preserve known names and quantities',()=>{
    const s=simulation(),ids=['product:fruit:apple','product:beverage:bottled-water','crafted:pressed-apple-juice'];
    assert.equal(maskResearchIngredientNames('Apple · 12; Bottled Water · 6; Research Pressed Apple Juice',s.workshop,ids),'Apple · 12; ??? · 6; Research ???');
    s.workshop.buyResearch('recipe-pressed-apple-juice');
    assert.equal(maskResearchIngredientNames('Research Pressed Apple Juice; Bottled Water',s.workshop,ids),'Research Pressed Apple Juice; ???');
});

test('the research cost panel masks locked ingredients and reveals them without reopening',t=>{
    const host=documentStub(t),s=simulation(),before=s.capture();
    const view=createCraftingResearchUI(host,s,{focusResearch:'recipe-puree'});t.after(()=>view.destroy());
    const cost=host.querySelector('.workshop-tech-items'),art=cost.all().find(n=>n.dataset.researchIngredient==='crafted:pressed-apple-juice');
    assert.ok(art);assert.equal(art.dataset.unknown,'true');assert.match(art.parentElement.children.at(-1).textContent,/^\?\?\? · 0 \/ /);
    const parent=host.all().find(n=>n.dataset.researchParent==='recipe-pressed-apple-juice');assert.equal(parent.textContent,'???');
    assert.doesNotMatch(host.querySelector('.workshop-tech-requirement').textContent,/Pressed Apple Juice/);
    assert.doesNotMatch(host.querySelector('.research-buy').attributes['aria-label'],/Pressed Apple Juice/);
    assert.deepEqual(s.capture(),before);
    assert.equal(s.workshop.buyResearch('recipe-pressed-apple-juice'),true);view.refresh();
    assert.equal(art.dataset.unknown,'false');assert.equal(art.style.filter,'');assert.match(art.parentElement.children.at(-1).textContent,/^Pressed Apple Juice/);
    assert.equal(parent.textContent,'Pressed Apple Juice');
});

test('recipe ingredients use silhouettes for locked supplier products while discovered empty stock stays visible',t=>{
    const host=documentStub(t),s=simulation(),view=createCraftingResearchUI(host,s,{focusResearch:'recipe-apple-toast-pack'});t.after(()=>view.destroy());
    const ingredients=host.querySelector('.workshop-recipe-ingredients'),find=id=>ingredients.all().find(n=>n.dataset.researchIngredient===id);
    const bread=find('product:bakery:white-bread'),apple=find('product:fruit:apple');
    assert.equal(bread.dataset.unknown,'true');assert.match(bread.parentElement.children.at(-1).textContent,/× \?\?\?$/);
    assert.equal(apple.dataset.unknown,'false');assert.match(apple.parentElement.children.at(-1).textContent,/× Apple$/);
    s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;view.refresh();
    assert.equal(bread.dataset.unknown,'false');assert.match(bread.parentElement.children.at(-1).textContent,/× White Bread$/);
});
