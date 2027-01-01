import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlanetSupport} from '../src/cosmic/planetSupportUI.js';
import {createWaitingStock} from '../src/cosmic/waitingStockUI.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {SUPPLIES} from '../src/cosmic/interplanetaryConfig.js';

function environment(t){
 const previous=globalThis.document;
 class Element extends EventTarget{
  constructor(tag){super();this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';this.className='';this.hidden=false;this.disabled=false;this.scrollTop=0;}
  append(...nodes){for(const n of nodes){n.remove();n.parentElement=this;this.children.push(n);}}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null;}
  replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes);}
  setAttribute(k,v){this.attributes[k]=v;}
  click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
  querySelector(selector){return this.all().find(n=>selector[0]==='.'?n.className.split(' ').includes(selector.slice(1)):n.tagName===selector);}
  all(){return this.children.flatMap(n=>[n,...n.all()]);}
 }
 globalThis.document={createElement:tag=>new Element(tag)};t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});return new Element('main');
}

test('the supply card shows local quantities, real effects and manual Use without pulling Earth stock',t=>{
 const host=environment(t),s=createTestMilestone(7);let changes=0;
 const d=s.network.demand('venus',false),earth=structuredClone(s.crafting.inventory),cash=s.money;
 const view=createPlanetSupport(host,s,{planetId:'venus',onChange:()=>changes++});
 const card=host.all().find(n=>n.dataset.supplyMaterial===d.materialId),use=card.querySelector('.support-use');
 assert.equal(use.disabled,true);assert.equal(card.querySelector('.support-item-quantity').textContent,`0 / ${d.quantity}`);
 assert.equal(card.querySelector('.support-item-name').textContent,'Hydroponic Nutrients');assert.ok(card.querySelector('img').src.includes('hydroponic-nutrients'));
 assert.match(card.querySelector('.support-effect').textContent,new RegExp(`\\+${Math.round(d.strength*100)}% production`));
 assert.equal(host.querySelector('.support-delivery'),undefined);assert.deepEqual(s.crafting.inventory,earth);
 assert.equal(use.parentElement,card);assert.equal(card.querySelector('.support-item-quantity').parentElement,card);
 s.logistics.supplyInventory.venus={};addMaterial(s.logistics.supplyInventory.venus,d.materialId,d.quantity,50);view.refresh();
 assert.equal(use.disabled,false);use.click();assert.equal(changes,1);assert.equal(use.disabled,true);
 assert.equal(s.network.bonus('venus',d.kind),1+d.strength);assert.deepEqual(s.crafting.inventory,earth);assert.equal(s.money,cash);
 assert.match(card.querySelector('.support-active').textContent,/Active/);
});

test('retired boost cards are replaced with all relevant supplies; Delivery Rush remains usable',t=>{
 const host=environment(t),s=createTestMilestone(7);s.boosts.inventory={market:2,overdrive:2,freight:2,rush:2};
 const view=createPlanetSupport(host,s,{planetId:'venus'}),card=host.all().find(n=>n.dataset.planetBoost==='rush'),use=card.querySelector('.support-use');
 assert.deepEqual(host.all().filter(n=>n.dataset.planetBoost).map(n=>n.dataset.planetBoost),['rush']);
 assert.deepEqual(new Set(host.all().filter(n=>n.dataset.planetSupply).map(n=>n.dataset.supplyMaterial)),new Set(Object.values(SUPPLIES)));
 assert.ok(host.all().some(n=>n.dataset.supplyMaterial==='crafted:atmosphere-filter'));
 assert.equal(card.querySelector('.support-item-quantity').textContent,'2');use.click();
 assert.equal(s.boostBonuses('venus').delivery,3);assert.equal(s.boostBonuses('aurora').delivery,3);
 const expiry=s.boosts.active.find(b=>b.type==='rush').endsAt;view.refresh();use.click();
 assert.equal(s.boostBonuses('venus').delivery,3);assert.equal(s.boosts.active.find(b=>b.type==='rush').endsAt,expiry+300);
 assert.equal(card.querySelector('.support-item-quantity').textContent,'0');assert.equal(use.disabled,true);assert.equal(card.hidden,false);
});

test('the compact stock section shows the largest three positive waiting quantities and updates their order',t=>{
 const host=environment(t),s=createTestMilestone(7),d=s.planets.venus.departments.fruit;
 d.stock=[{productId:'apple',quantity:12,value:12},{productId:'banana',quantity:50,value:50},{productId:'orange',quantity:5,value:5},{productId:'strawberry',quantity:30,value:30},{productId:'blueberry',quantity:0,value:0}];
 const before=s.capture(),view=createWaitingStock(host,s,{planetId:'venus',compact:true,limit:3,sortByQuantity:true});
 const list=host.querySelector('.waiting-stock-list'),ids=()=>list.children.map(n=>n.dataset.waitingProduct);
 assert.deepEqual(ids(),['fruit:banana','fruit:strawberry','fruit:apple']);assert.deepEqual(s.capture(),before);
 d.stock[2].quantity=60;d.stock[1].quantity=0;view.refresh();
 assert.deepEqual(ids(),['fruit:orange','fruit:strawberry','fruit:apple']);
 assert.equal(list.children[0].querySelector('.waiting-stock-quantity').textContent,'60');
 d.stock=[];view.refresh();assert.equal(list.hidden,true);assert.equal(host.querySelector('.waiting-stock-empty').hidden,false);
});
