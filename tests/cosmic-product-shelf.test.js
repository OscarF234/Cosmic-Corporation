import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductShelf,PRODUCT_PAGE_SIZE} from '../src/cosmic/productShelf.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {departmentById} from '../src/cosmic/data.js';

function setup(t,level=1,options={}){
    const previous=globalThis.document;
    class Element extends EventTarget{
        constructor(tag){super();this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';this.hidden=false;this.disabled=false;}
        append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
        replaceChildren(...nodes){this.children=[];this.append(...nodes);}
        setAttribute(key,value){this.attributes[key]=value;}
        click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
        remove(){this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
    }
    globalThis.document={createElement:tag=>new Element(tag)};
    t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
    const sim=new CosmicSimulation(),host=new Element('div');
    sim.planets.venus.departments.fruit.value=level;
    for(const product of departmentById.fruit.catalog)if(product.unlockLevel<=level)sim.remember('fruit',product.id);
    sim.workshop.unlock(false);
    const shelf=createProductShelf(host,sim,{planetId:'venus',...options});
    const all=()=>{const visit=node=>[node,...node.children.flatMap(visit)];return visit(host);};
    const tiles=()=>all().filter(n=>n.className==='product-tile');
    const arrows=()=>all().filter(n=>n.className==='product-page-arrow');
    return {sim,shelf,host,all,tiles,previous:()=>arrows()[0],next:()=>arrows()[1]};
}

test('the dock shows ten product images, the current selection and disabled locked previews',t=>{
    const {sim,tiles,previous,next}=setup(t);
    assert.equal(tiles().length,PRODUCT_PAGE_SIZE);
    assert.equal(tiles()[0].dataset.productChoice,'apple');
    assert.equal(tiles()[0].dataset.selected,'true');
    assert.equal(tiles()[0].attributes['aria-pressed'],'true');
    assert.equal(tiles()[0].disabled,false);
    assert.ok(tiles()[0].children[0].src.endsWith('/apple.png'));
    assert.equal(tiles()[1].dataset.locked,'true');
    assert.equal(tiles()[1].disabled,true);
    assert.match(tiles()[1].title,/Level 10/);
    const before=sim.capture();tiles()[1].click();
    assert.deepEqual(sim.capture(),before,'Locked products never alter production or progression');
    assert.equal(previous().disabled,true);assert.equal(next().disabled,false);
});

test('paging visits all fifty products without changing game state or wrapping past the boundaries',t=>{
    const {sim,tiles,previous,next,all}=setup(t),before=sim.capture();
    for(let page=1;page<5;page++){
        next().click();assert.equal(tiles()[0].dataset.productChoice,departmentById.fruit.catalog[page*10].id);
    }
    assert.equal(next().disabled,true);next().click();
    assert.equal(tiles().length,10);
    assert.equal(all().find(n=>n.className==='product-shelf').attributes['aria-label'],'Verdara products 41 to 50 of 50');
    assert.equal(all().some(n=>n.className==='product-shelf-footer'),false);
    for(let page=0;page<4;page++)previous().click();
    assert.equal(previous().disabled,true);assert.deepEqual(sim.capture(),before);
});

test('selecting a discovered product changes the real production allocation and refreshes its selection',t=>{
    let changed=0;
    const {sim,tiles}=setup(t,500,{page:0,onChange:()=>changed++}),beforeMoney=sim.money;
    tiles().find(n=>n.dataset.productChoice==='banana').click();
    assert.equal(sim.workshop.primaryProduct('venus').product.id,'banana');
    assert.deepEqual(sim.crafting.allocations.venus,{'product:fruit:banana':100});
    assert.equal(sim.money,beforeMoney);assert.equal(changed,1);
    assert.equal(tiles()[1].attributes['aria-pressed'],'true');
    assert.equal(tiles()[0].attributes['aria-pressed'],'false');
});

test('the shelf respects the level-250 production selection gate',t=>{
    let unavailable='';
    const {sim,tiles}=setup(t,25,{page:0,onUnavailable:message=>unavailable=message}),before=sim.capture();
    tiles()[0].click();
    assert.match(unavailable,/Verdara Level 250/);
    assert.deepEqual(sim.capture(),before);
});

test('manual pages stay put during ordinary levels without a discovery',t=>{
    const pages=[],{sim,shelf,tiles,previous}=setup(t,500,{onPageChange:page=>pages.push(page)});
    previous().click();previous().click();
    assert.equal(tiles()[0].dataset.productChoice,'apple');
    sim.workshop.selectProduct('venus','product:fruit:apple');shelf.refresh();
    sim.planets.venus.departments.fruit.value=501;shelf.refresh();
    assert.equal(tiles()[0].dataset.productChoice,'apple');
    assert.equal(pages.at(-1),0);
});

test('automatic production follows new discovery pages without a visible text footer',t=>{
    const {sim,shelf,tiles,all}=setup(t,500);
    sim.planets.venus.departments.fruit.value=2000;shelf.refresh();
    assert.ok(tiles().some(n=>n.dataset.selected==='true'),'Following newest tracks later discovery pages');
    assert.equal(all().some(n=>n.className==='product-follow-latest'),false);
});

test('a new discovery follows the selected product even from a manually browsed page',t=>{
    const pages=[],{sim,shelf,tiles}=setup(t,500,{page:3,onPageChange:page=>pages.push(page)}),original=tiles()[0];
    assert.equal(original.disabled,true);
    sim.planets.venus.departments.fruit.value=4800;shelf.refresh();
    assert.equal(tiles().at(-1).dataset.selected,'true');assert.equal(tiles().at(-1).disabled,false);
    assert.equal(tiles().at(-1).dataset.productChoice,'celestial-cherry');assert.equal(pages.at(-1),undefined);
    shelf.destroy();
});

test('a purchased discovery replaces an older selection and immediately highlights the new product',t=>{
    const {sim,shelf,tiles}=setup(t,299,{page:0});sim.materialUpgrades=false;sim.money=1e100;
    tiles()[0].click();assert.equal(sim.workshop.primaryProduct('venus').product.id,'apple');
    assert.equal(sim.buyUpgrade('venus','fruit','level'),true);shelf.refresh();
    const selected=tiles().find(tile=>tile.dataset.selected==='true');
    assert.ok(selected);assert.equal(selected.dataset.productChoice,sim.product('venus','fruit').id);
    assert.equal(selected.attributes['aria-pressed'],'true');assert.equal(selected.disabled,false);
});
