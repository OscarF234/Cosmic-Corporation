import test from 'node:test';
import assert from 'node:assert/strict';
import { createBusinessNetworkView, networkScreenPoint } from '../src/game/ui/businessNetworkView.js';
import { EmpireSimulation } from '../src/game/simulation/EmpireSimulation.js';

// Small DOM/Canvas adapter: exercise the real map controller and gestures without
// adding a browser package. This checks behavior, not browser layout/rasterization.
function environment() {
 const saved=Object.fromEntries(['document','window','Image','ResizeObserver','Option','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));
 let next=1;const frames=new Map();
 const ctx=new Proxy({measureText:text=>({width:text.length*7})},{get(target,key){if(key in target)return target[key];return(...args)=>{assert.ok(args.filter(v=>typeof v==='number').every(Number.isFinite),String(key));};}});
 class Element {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.handlers={};this.attributes={};this.style={};this.dataset={};this.classList={add(){},remove(){}};this.value='';this.textContent='';this.hidden=false;this.disabled=false;}
  append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}if(this.tagName==='select'&&this.children.length===nodes.length)this.value=nodes[0]?.value??'';}
  after(node){node.parentElement=this.parentElement;this.parentElement.children.push(node);}
  prepend(...nodes){for(const node of nodes)node.parentElement=this;this.children.unshift(...nodes);}
  add(node){this.append(node);}get options(){return this.children;}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  setAttribute(k,v){this.attributes[k]=v;}getAttribute(k){return this.attributes[k];}
  addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}removeEventListener(k,fn){this.handlers[k]=(this.handlers[k]??[]).filter(f=>f!==fn);}
  emit(k,e={}){for(const fn of this.handlers[k]??[])fn({target:this,preventDefault(){},...e});}
  click(){if(!this.disabled)this.emit('click');}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
  getBoundingClientRect(){return{left:0,top:0,width:1000,height:650};}
  setPointerCapture(){}getContext(){return ctx;}
  querySelector(selector){return flatten(this).find(n=>selector[0]==='#'?n.id===selector.slice(1):selector[0]==='.'?n.className===selector.slice(1):n.tagName===selector);}
  set innerHTML(html){
   this.children=[];const stack=[this];
   for(const match of html.matchAll(/<([^>]+)>|([^<]+)/g)){
    if(match[2]){stack.at(-1).textContent+=match[2];continue;}
    const tag=match[1];if(tag.startsWith('/')){stack.pop();continue;}
    const node=new Element(tag.split(/\s/)[0]);
    for(const a of tag.matchAll(/([\w-]+)="([^"]*)"/g)){if(a[1]==='class')node.className=a[2];else node[a[1]]=a[2];}
    stack.at(-1).append(node);if(!['input','img','br'].includes(node.tagName))stack.push(node);
   }
  }
 }
 function flatten(n){return n.children.flatMap(c=>[c,...flatten(c)]);}
 const app=new Element(),game=new Element();game.id='game-container';app.append(game);
 const document=new Element();document.getElementById=id=>id==='app'?app:id==='game-container'?game:flatten(app).find(n=>n.id===id);document.createElement=tag=>new Element(tag);document.createTextNode=text=>{const n=new Element('text');n.textContent=text;return n;};
 globalThis.document=document;globalThis.window={devicePixelRatio:1};
 globalThis.Image=class{complete=true;naturalWidth=64;};globalThis.ResizeObserver=class{observe(){ }disconnect(){}};
 globalThis.Option=class extends Element{constructor(text,value){super('option');this.textContent=text;this.value=value;}};
 globalThis.requestAnimationFrame=fn=>{const id=next++;frames.set(id,fn);return id;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 return{app,game,document,flatten,frame(time=500){const entry=frames.entries().next().value;if(entry){frames.delete(entry[0]);entry[1](time);}},restore(){for(const[k,v]of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}};
}

test('actual map drag previews, cancels, confirms once, and restores factory controls',()=>{
 const env=environment();let view;
 try{
  const s=new EmpireSimulation();s.money=5000;let changed=0;view=createBusinessNetworkView(s,{onChanged:()=>changed++});view.open();env.frame();
  assert.equal(env.game.inert,true);const root=env.app.querySelector('.network-screen'),canvas=root.querySelector('canvas');
  const camera={x:850,y:440,zoom:1.05},a=networkScreenPoint(s.network.node('aster-vale'),camera,1000,650),b=networkScreenPoint(s.network.node('helio-bazaar'),camera,1000,650);
  const pointer=p=>({button:0,pointerId:1,pointerType:'mouse',clientX:p.x,clientY:p.y});
  const drag=()=>{canvas.emit('pointerdown',pointer(a));canvas.emit('pointermove',pointer(b));canvas.emit('pointerup',pointer(b));};
  const buttons=()=>env.flatten(root.querySelector('#network-context')).filter(n=>n.tagName==='button');
  drag();assert.equal(s.money,5000);assert.equal(s.network.routes.length,1);assert.ok(buttons().some(n=>n.textContent.startsWith('Confirm')));
  buttons().find(n=>n.textContent==='Cancel connection').click();assert.equal(s.network.routes.length,1);assert.equal(changed,0);
  drag();const confirm=buttons().find(n=>n.textContent.startsWith('Confirm'));assert.equal(confirm.disabled,false);confirm.click();
  assert.equal(s.network.routes.length,2);assert.ok(s.money<5000);assert.equal(changed,1);const balance=s.money;confirm.click();assert.equal(s.money,balance);assert.equal(s.network.routes.length,2);
  canvas.emit('wheel',{deltaY:1000,clientX:500,clientY:325});env.frame(1000);view.close();assert.equal(env.game.inert,false);assert.equal(root.hidden,true);
 }finally{view?.destroy();env.restore();}
});

test('destination access becomes available as live revenue reaches its cost',()=>{
 const env=environment();let view;
 try{
  const s=new EmpireSimulation();view=createBusinessNetworkView(s);view.open();env.frame();const picker=env.document.getElementById('network-location-picker');picker.value='kite-anchorage';picker.emit('change');
  const button=env.flatten(env.document.getElementById('network-context')).find(n=>n.tagName==='button'&&n.textContent.startsWith('Open trading access'));assert.ok(button.disabled);
  s.money=200;view.update();assert.equal(button.disabled,false);button.click();assert.ok(s.network.owned.has('kite-anchorage'));assert.equal(s.money,20);
 }finally{view?.destroy();env.restore();}
});

test('factory access replaces bottom tabs and the return button restores the fullscreen map',()=>{
 const env=environment();let view;
 try{
  const s=new EmpireSimulation();let visits=0;view=createBusinessNetworkView(s,{onFactory:()=>visits++});view.open();env.frame();
  assert.equal(env.app.querySelector('.empire-view-switch'),undefined);
  const back=env.app.querySelector('.factory-network-back');assert.equal(back.hidden,true);
  const enter=env.flatten(env.document.getElementById('network-context')).find(n=>n.tagName==='button'&&n.textContent==='Enter Aster Vale factory');enter.click();
  assert.equal(visits,1);assert.equal(view.opened,false);assert.equal(env.game.inert,false);assert.equal(back.hidden,false);
  back.click();assert.equal(view.opened,true);assert.equal(back.hidden,true);assert.equal(env.game.inert,true);
  const picker=env.document.getElementById('network-location-picker');picker.value='luma-exchange';picker.emit('change');
  const context=env.document.getElementById('network-context'),rows=env.flatten(context).filter(n=>n.className==='market-demand-row');
  assert.equal(rows.filter(n=>!n.hidden).length,1);
  const policies=s.network.assignments.items.length,expand=context.querySelector('.market-expand');expand.click();
  assert.equal(rows.filter(n=>!n.hidden).length,7);assert.equal(s.network.assignments.items.length,policies);
 }finally{view?.destroy();env.restore();}
});


test('market panel assigns selected goods, edits policies, and removes suppliers through real controls',()=>{
 const env=environment();let view;
 try{
  const s=new EmpireSimulation({seed:42,clockOrigin:1000});s.money=5000;s.network.buildRoute('aster-vale','velour-arcade',{technology:'courier'});view=createBusinessNetworkView(s);view.open();env.frame();
  const picker=env.document.getElementById('network-location-picker');picker.value='velour-arcade';picker.emit('change');
  const context=env.document.getElementById('network-context'),form=context.querySelector('.market-supplier-form'),fields=env.flatten(form);
  const save=fields.find(n=>n.tagName==='button'&&n.textContent==='Save supplier assignment');assert.equal(save.disabled,false);
  const label=text=>fields.find(n=>n.tagName==='label'&&n.textContent===text).children[0];
  label('Standing policy').value='fixed';label('Standing policy').emit('change');label('Maximum units / minute').value='3';save.click();
  const assigned=s.network.assignments.items.find(a=>a.marketId==='velour-arcade');assert.ok(assigned);assert.equal(assigned.mode,'fixed');assert.equal(assigned.unitsPerMinute,3);
  const edit=env.flatten(context).find(n=>n.tagName==='button'&&n.textContent==='Edit');edit.click();label('Maximum units / minute').value='4';save.click();assert.equal(s.network.assignments.items.find(a=>a.marketId==='velour-arcade').unitsPerMinute,4);
  s.update(20);view.update();assert.ok(s.network.marketAccounts['velour-arcade']?.net>0);
  const remove=env.flatten(context).find(n=>n.tagName==='button'&&n.textContent==='Remove');remove.click();assert.ok(!s.network.assignments.items.some(a=>a.marketId==='velour-arcade'));
  const noPathPicker=env.document.getElementById('network-location-picker');noPathPicker.value='ember-caravan';noPathPicker.emit('change');
  const blocked=env.flatten(context).find(n=>n.tagName==='button'&&n.textContent==='Save supplier assignment');assert.equal(blocked.disabled,true);
 }finally{view?.destroy();env.restore();}
});
