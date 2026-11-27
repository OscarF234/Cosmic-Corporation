import { transportTechnologies, cargoProfiles } from '../data/businessNetwork.js';
import { aggregateNetwork, semanticLevel } from '../simulation/networkGraph.js';
import { networkIllustrations } from './networkIllustrations.js';
import { createMarketManagement } from './marketManagement.js';
import { departments } from '../data/departments.js';
import { formatMoney } from './formatNumber.js';

const make = (tag, className = '', text = '') => { const node = document.createElement(tag); node.className = className; node.textContent = text; return node; };
const money = amount => amount < 1 ? `$${amount.toFixed(3)}` : formatMoney(amount);
const clampZoom = zoom => Math.max(.16, Math.min(2.8, zoom));
export const networkScreenPoint = (p, camera, width, height) => ({ x: (p.x-camera.x)*camera.zoom+width/2, y: (p.y-camera.y)*camera.zoom+height/2 });
export const networkWorldPoint = (p, camera, width, height) => ({ x: (p.x-width/2)/camera.zoom+camera.x, y: (p.y-height/2)/camera.zoom+camera.y });
const curve = (a,b,t) => { const c = { x:(a.x+b.x)/2+(b.y-a.y)*.12, y:(a.y+b.y)/2-(b.x-a.x)*.12 }; return { x:(1-t)**2*a.x+2*(1-t)*t*c.x+t*t*b.x, y:(1-t)**2*a.y+2*(1-t)*t*c.y+t*t*b.y, c }; };

export function createBusinessNetworkView(simulation, { onChanged = () => {}, onFactory = () => {}, beforeOpen = () => {} } = {}) {
    const model = simulation.network;
    const root = make('section','network-screen'); root.hidden = true; root.setAttribute('aria-label','Business network');
    root.innerHTML = `<div class="network-map-area">
      <header class="network-map-heading"><div><span class="network-eyebrow">IDLEEMPIRE / BUSINESS NETWORK</span><h1>From Canada, everywhere.</h1></div><span id="network-scale" class="network-scale"></span></header>
      <div class="network-map-tools"><button type="button" id="network-home">Canada HQ</button><button type="button" id="network-alerts">Bottlenecks</button><select id="network-recent" aria-label="Recently inspected locations"><option value="">Recent locations</option></select><select id="network-route-picker" aria-label="Inspect infrastructure"><option value="">Infrastructure</option></select></div>
      <canvas class="network-canvas" tabindex="0" aria-label="Interactive logistics map. Drag a factory to a destination to plan infrastructure. Drag the background to pan; scroll or pinch to zoom."></canvas>
      <div class="network-map-footer"><span id="network-hint">Drag Canada HQ to a market to plan a route.</span><div><button type="button" id="network-zoom-out" aria-label="Zoom out">−</button><button type="button" id="network-overview">Overview</button><button type="button" id="network-zoom-in" aria-label="Zoom in">+</button></div></div>
      <div class="network-map-filters"><select id="network-transport-filter" aria-label="Transport filter"><option value="all">All transport</option><option value="road">Road freight</option><option value="sea">Sea freight</option><option value="air">Air cargo</option></select><select id="network-product-filter" aria-label="Cargo filter"><option value="all">All products</option></select><span class="network-legend"><i></i>ROAD <i></i>SEA <i></i>AIR</span></div>
    </div><aside class="network-sidebar">
      <div class="network-summary"><div><small>PRODUCTION</small><strong id="network-production"></strong></div><div><small>NET / MIN</small><strong id="network-revenue"></strong></div><div><small>IN TRANSIT</small><strong id="network-transit"></strong></div></div>
      <select id="network-location-picker" aria-label="Inspect or focus a location"></select>
      <div id="network-context" class="network-context"></div>
      <details class="network-policies"><summary>Empire overview</summary><div id="network-empire-overview"></div></details>
      <details class="network-policies" open><summary>Corporate distribution</summary>
       <label class="network-check"><input id="network-exports" type="checkbox" checked> Automatic international exports</label>
       <label>Freight budget / minute <input id="network-budget" type="number" min="0" max="1000000000000" step="10" value="30"></label>
       <label>Allocation priority <select id="network-priority"><option value="balanced">Balanced allocation</option></select></label>
       <label>Warehouse reserve <select id="network-reserve"><option value="0">Ship available stock</option><option value="0.2">Keep 20%</option><option value="0.5">Keep 50%</option></select></label>
       <button id="network-policy-apply" type="button">Apply distribution policy</button>
      </details>
      <details class="network-policies"><summary>Group investment</summary>
       <label>Factory group <select id="network-bulk-scope"><option value="corporation">Entire corporation</option><option value="canada">Canada</option></select></label>
       <label>Maximum one-time spend <input id="network-bulk-budget" type="number" min="0" max="1000000000000" value="100" step="50"></label>
       <button id="network-bulk-buy" class="upgrade-buy" type="button">Upgrade product levels in group</button><p>Prioritizes the lowest-level production lines. No automatic construction or recurring investment.</p>
      </details>
      <p id="network-feedback" class="network-feedback" role="status" aria-live="polite"></p>
    </aside>`;
    document.getElementById('app').append(root);
    const el = id => root.querySelector(`#network-${id}`), canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
    const context = el('context'), feedback = el('feedback');
    const switcher = make('nav','empire-view-switch'); switcher.setAttribute('aria-label','Game view');
    const factoryButton = make('button','','Factory'), networkButton = make('button','','Network');
    factoryButton.type = networkButton.type = 'button'; switcher.append(factoryButton,networkButton); document.getElementById('app').append(switcher);
    const atlas = new Image(); atlas.src = './network/atlas.svg';
    const icons = Object.fromEntries(Object.entries(networkIllustrations).map(([id,src])=>{const image = new Image();image.src=src;return[id,image];}));
    const camera = { x:760,y:440,zoom:1.12 }, target = { ...camera };
    let width=1,height=1,opened=false,frameId=0,gesture=null,preview=null,source=null,selection={kind:'node',id:'canada-hq'},graph=null,screenNodes=[],screenEdges=[],lastUI=0,lastRevision=-1,lastProducts='',alertIndex=0;
    const pointers = new Map(), recent=[];
    const routeBirth=new Map(model.routes.map(route=>[route.id,-Infinity]));
    const options = { technology:'road',quality:1,refrigerated:false };
    let cargoDepartment='fruit', shipmentSize=10;
    const input = event => {const r=canvas.getBoundingClientRect();return{x:event.clientX-r.left,y:event.clientY-r.top};};
    function notify(text) { feedback.textContent=text; }
    function resize() {
        const bounds=canvas.getBoundingClientRect();width=Math.max(1,bounds.width);height=Math.max(1,bounds.height);
        const dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    function project(node){return networkScreenPoint(node,camera,width,height);}
    function zoomTo(zoom,anchor={x:width/2,y:height/2}) {
        const world=networkWorldPoint(anchor,camera,width,height);target.zoom=clampZoom(zoom);
        target.x=world.x-(anchor.x-width/2)/target.zoom;target.y=world.y-(anchor.y-height/2)/target.zoom;
    }
    function focus(id,zoom=1.4) {const node=model.node(id);if(!node)return;target.x=node.x;target.y=node.y;target.zoom=zoom;selectNode(id);}
    function action(label,handler,className='') {const button=make('button',className,label);button.type='button';button.addEventListener('click',handler);context.append(button);return button;}
    function paragraph(text,className=''){const p=make('p',className,text);context.append(p);return p;}
    function remember(id) {
        const existing=recent.indexOf(id);if(existing>=0)recent.splice(existing,1);recent.unshift(id);recent.splice(6);
        el('recent').replaceChildren(new Option('Recent locations',''),...recent.map(id=>new Option(model.node(id)?.name??id,id)));
    }
    function selectNode(id) { selection={kind:'node',id};el('location-picker').value=id;remember(id);renderContext(); }
    function selectedCargo() {const line=simulation.productionLines().find(p=>p.department===cargoDepartment);return{department:cargoDepartment,value:line?.value??5};}
    function renderContext() {
        context.replaceChildren();
        if(selection.kind==='draft') {renderDraft();return;}
        if(selection.kind==='route') {
            const route=model.routes.find(r=>r.id===selection.id);if(!route){selectNode('canada-hq');return;}
            context.append(make('span','network-eyebrow','SHARED INFRASTRUCTURE'),make('h2','',`${model.node(route.from).name} → ${model.node(route.to).name}`));
            paragraph(`${transportTechnologies[route.technology].name} / ${route.refrigerated?'refrigerated':'standard'} / tier ${route.quality}`);
            paragraph(`${route.distance.toLocaleString()} km · ${route.capacity.toFixed(1)} capacity/s · ${model.travelSeconds(route).toFixed(0)}s delivery`, 'network-route-facts');
            paragraph('Carries every eligible product automatically. Capacity is shared; changing the cargo filter does not create another route.');
            const offer=model.routeUpgrade(route.id);
            const upgradeButton=action(offer.maxed?'Capacity tier 3':`Upgrade capacity ${money(offer.cost)}`,()=>{if(model.upgradeRoute(route.id)){onChanged();renderContext();notify('Route capacity increased.');}},'upgrade-buy');upgradeButton.disabled=!offer.canBuy;
            action(route.paused?'Resume new freight':'Pause new freight',()=>{model.toggleRoute(route.id);onChanged();renderContext();});
            if(!route.builtin)action(`Dismantle / recover ${money(route.invested)}`,()=>{model.removeRoute(route.id);onChanged();selectNode('canada-hq');notify('Construction investment recovered. In-transit deliveries still finish.');});
            const load=paragraph('', 'network-muted'); selection.refresh=()=>{upgradeButton.disabled=!model.routeUpgrade(route.id)?.canBuy;load.textContent=`Current load: ${(route.lastUsed/route.capacity*100).toFixed(0)}%`;}; selection.refresh();return;
        }
        if(selection.kind==='group') {
            const group=selection.group;context.append(make('span','network-eyebrow','AGGREGATED OPERATIONS'),make('h2','',group.name));
            paragraph(`${group.members.length} locations · ${model.routes.filter(r=>group.members.some(n=>n.id===r.from||n.id===r.to)).length} infrastructure connections`);
            paragraph(`Includes ${group.members.map(n=>n.name).join(', ')}.`);
            paragraph('Corporate distribution and group investment controls work at this scale. Zooming in is optional.');
            action('Focus this region',()=>{target.x=group.x;target.y=group.y;target.zoom=1.45;});return;
        }
        const node=model.node(selection.id);if(!node)return;
        context.append(make('span','network-eyebrow',`${node.region.toUpperCase()} / ${node.kind.toUpperCase()}`),make('h2','',node.name));
        if(node.kind==='factory') {
            const summary=model.summary();const production=paragraph(`${summary.departments} departments · ${summary.productionPerMinute.toFixed(1)} products/min`,'network-route-facts');
            const inventory=paragraph(`${summary.stock.toFixed(1)} in warehouse · ${summary.inTransit.toFixed(1)} in transit`);
            paragraph('Canada specializes in food and everyday goods: +10% food output. Operating costs are settled with deliveries. Product upgrades raise newly manufactured stock value.');
            selection.refresh=()=>{const summary=model.summary();production.textContent=`${summary.departments} departments / ${summary.productionPerMinute.toFixed(1)} products/min`;inventory.textContent=`${summary.stock.toFixed(1)} in warehouse / ${summary.inTransit.toFixed(1)} in transit`;};
            action('Inspect Canadian factory',()=>{close();onFactory();});
        } else if(node.kind==='hub') {
            paragraph('A port hub connects inexpensive land freight to ocean infrastructure. Products share its connections automatically.');
            if(!model.owned.has(node.id)){const hubButton=action(`Construct hub ${money(node.cost)}`,()=>{if(model.buyHub(node.id)){onChanged();renderContext();notify('Halifax distribution hub commissioned.');}},'upgrade-buy');hubButton.disabled=simulation.money<node.cost;selection.refresh=()=>{hubButton.disabled=simulation.money<node.cost;};}
            else paragraph('Hub commissioned. Connect Canada HQ by road, then connect Europe or Africa by sea.','network-route-facts');
        } else {
            context.replaceChildren();
            const management=createMarketManagement(context,model,node.id,{onChanged,notify});selection.refresh=management.update;
        }
        if(model.active(node)&&model.connected(node.id))action('Connect from this location',()=>{source=node.id;target.x=node.x;target.y=node.y;target.zoom=Math.max(1.15,target.zoom);el('hint').textContent=`Choose a destination for ${node.name}, or press Escape.`;});
        if(node.id!=='canada-hq')action('Plan connection from Canada',()=>draft('canada-hq',node.id));
        paragraph('Drag a connected location onto a destination to preview construction. Nothing is purchased until you confirm.','network-muted');
    }
    function draft(from,to) {source=null;preview=null;selection={kind:'draft',from,to};renderContext();}
    function renderDraft() {
        context.append(make('span','network-eyebrow','CONSTRUCTION PREVIEW'),make('h2','',`${model.node(selection.from).name} → ${model.node(selection.to).name}`));
        const controls=make('div','network-draft-controls');context.append(controls);
        const select=(label,values,value,onChange)=>{const wrapper=make('label','',label), field=make('select');for(const [v,name]of values)field.add(new Option(name,v));field.value=value;field.addEventListener('change',()=>{onChange(field.value);updateQuote();});wrapper.append(field);controls.append(wrapper);return field;};
        select('Transportation',Object.entries(transportTechnologies).map(([id,t])=>[id,t.name]),options.technology,v=>options.technology=v);
        select('Vehicle quality',[[1,'Tier 1'],[2,'Tier 2'],[3,'Tier 3']],options.quality,v=>options.quality=Number(v));
        const label=make('label','network-check'),cold=make('input');cold.type='checkbox';cold.checked=options.refrigerated;label.append(cold,document.createTextNode(' Refrigerated equipment'));controls.append(label);
        cold.addEventListener('change',()=>{options.refrigerated=cold.checked;updateQuote();});
        select('Cost example (not a product-specific route)',departments.map(d=>[d.type,d.name]),cargoDepartment,v=>cargoDepartment=v);
        const quantityLabel=make('label','','Example shipment size'),quantity=make('input');quantity.type='number';quantity.min='1';quantity.max='10000';quantity.value=String(shipmentSize);quantityLabel.append(quantity);controls.append(quantityLabel);
        quantity.addEventListener('change',()=>{shipmentSize=Math.max(1,Math.min(10000,Number(quantity.value)||10));quantity.value=String(shipmentSize);updateQuote();});
        const report=make('div','network-quote');context.append(report);
        const confirm=action('Confirm infrastructure',()=>{const q=model.quote(selection.from,selection.to,options,selectedCargo(),shipmentSize);if(!q.valid||!q.cargoAllowed||!q.affordable)return;if(model.buildRoute(selection.from,selection.to,options)){const id=model.routes.at(-1).id;onChanged();const destination=[selection.to,selection.from].find(location=>model.node(location)?.kind==='market');selection=destination?{kind:'node',id:destination}:{kind:'route',id};renderContext();notify('Infrastructure opened. Add a standing supplier in the destination panel.');}},'upgrade-buy');
        action('Cancel connection',()=>{selectNode(selection.from);el('hint').textContent='Connection cancelled. Drag a location to try another plan.';});
        function updateQuote() {
            report.replaceChildren();const q=model.quote(selection.from,selection.to,options,selectedCargo(),shipmentSize);
            if(!q.valid){report.append(make('p','network-warning',q.reason));confirm.disabled=true;return;}
            report.append(make('strong','',`Build once: ${money(q.cost)}`),make('p','',`${q.distance.toLocaleString()} km · ${q.capacity.toFixed(1)} capacity/s`),make('p','',`Recurring freight: ${money(q.shipmentExpense)} / ${shipmentSize} units`),make('p','',`Estimated delivery: ${q.seconds.toFixed(0)}s · ${money(q.unitExpense)} per unit`),make('small','','Freight expense is deducted from delivery revenue. These are game-scaled costs and times.'));
            if(!q.cargoAllowed)report.append(make('p','network-warning','This product requires refrigerated equipment.'));
            if(!q.affordable)report.append(make('p','network-muted','Save more money before confirming.'));
            confirm.disabled=!q.cargoAllowed||!q.affordable;confirm.textContent=`Confirm ${money(q.cost)}`;
        }
        selection.updateQuote=updateQuote;updateQuote();
    }
    const hitNode=p=>screenNodes.find(n=>Math.hypot(p.x-n.sx,p.y-n.sy)<39);
    function hitEdge(p){return screenEdges.find(edge=>{for(let i=0;i<=24;i++){const at=curve(edge.a,edge.b,i/24);if(Math.hypot(p.x-at.x,p.y-at.y)<7)return true;}return false;});}
    const down=event=>{
        if(event.button!==0&&event.pointerType!=='touch')return;const p=input(event);pointers.set(event.pointerId,p);canvas.setPointerCapture(event.pointerId);
        if(pointers.size===2){const[a,b]=[...pointers.values()];gesture={kind:'pinch',distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom:camera.zoom,anchor:networkWorldPoint({x:(a.x+b.x)/2,y:(a.y+b.y)/2},camera,width,height)};preview=null;return;}
        const node=hitNode(p);gesture={kind:node?'node':'pan',node,start:p,last:p,moved:false};
    };
    const move=event=>{
        const p=input(event);if(pointers.has(event.pointerId))pointers.set(event.pointerId,p);
        if(gesture?.kind==='pinch'&&pointers.size===2){const[a,b]=[...pointers.values()],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};target.zoom=clampZoom(gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance);target.x=gesture.anchor.x-(mid.x-width/2)/target.zoom;target.y=gesture.anchor.y-(mid.y-height/2)/target.zoom;return;}
        if(!gesture){canvas.style.cursor=hitNode(p)?'pointer':hitEdge(p)?'pointer':'grab';return;}
        gesture.moved ||= Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)>6;
        if(gesture.kind==='node'&&gesture.moved&&gesture.node.members.length===1&&model.active(gesture.node.members[0])&&model.connected(gesture.node.members[0].id)){
            const to=hitNode(p);preview={from:gesture.node.members[0].id,p,to:to?.members.length===1?to.members[0].id:null};canvas.style.cursor='crosshair';
            if(preview.to&&preview.to!==preview.from){const q=model.quote(preview.from,preview.to,options,selectedCargo(),shipmentSize);el('hint').textContent=q.valid?`${transportTechnologies[options.technology].name}: build ${money(q.cost)} · freight ${money(q.shipmentExpense)} / ${shipmentSize} units` : q.reason;}
            else el('hint').textContent='Drop onto a destination to preview costs. No purchase occurs while dragging.';
        } else if(gesture.moved){target.x-=(p.x-gesture.last.x)/camera.zoom;target.y-=(p.y-gesture.last.y)/camera.zoom;camera.x=target.x;camera.y=target.y;canvas.style.cursor='grabbing';}
        gesture.last=p;
    };
    const up=event=>{
        const p=input(event);pointers.delete(event.pointerId);
        if(preview?.to&&preview.to!==preview.from)draft(preview.from,preview.to);
        else if(gesture&&!gesture.moved&&gesture.kind!=='pinch') {
            const node=hitNode(p),edge=hitEdge(p);
            if(node){if(node.members.length===1){const id=node.members[0].id;if(source&&source!==id)draft(source,id);else selectNode(id);}else{selection={kind:'group',group:node};renderContext();}}
            else if(edge){selection={kind:'route',id:edge.routes[0].id};renderContext();}
        }
        preview=null;gesture=null;canvas.style.cursor='grab';
    };
    const wheel=event=>{event.preventDefault();zoomTo(target.zoom*Math.exp(-event.deltaY*.0012),input(event));};
    const cancel=()=>{pointers.clear();gesture=null;preview=null;source=null;};
    const key=event=>{if(!opened)return;if(event.key==='Escape'){cancel();if(selection.kind==='draft')selectNode(selection.from);notify('Connection cancelled.');}if(event.target===canvas){const step=70/camera.zoom;if(event.key==='ArrowLeft')target.x-=step;if(event.key==='ArrowRight')target.x+=step;if(event.key==='ArrowUp')target.y-=step;if(event.key==='ArrowDown')target.y+=step;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))event.preventDefault();}};
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('wheel',wheel,{passive:false});document.addEventListener('keydown',key);
    function draw(time) {
        if(!opened)return;camera.x+=(target.x-camera.x)*.18;camera.y+=(target.y-camera.y)*.18;camera.zoom+=(target.zoom-camera.zoom)*.18;
        target.x=Math.max(-100,Math.min(1900,target.x));target.y=Math.max(-50,Math.min(1050,target.y));
        ctx.clearRect(0,0,width,height);ctx.fillStyle='#090f20';ctx.fillRect(0,0,width,height);
        const level=semanticLevel(camera.zoom);graph=aggregateNetwork(model.nodes,model.routes,level);
        el('scale').textContent=level==='locations'?'LOCAL LOGISTICS':level==='regions'?'EARTH / REGIONS':level==='planets'?'EARTH / AGGREGATED':'SOLAR SYSTEM / AGGREGATED';
        if((level==='locations'||level==='regions')&&atlas.complete&&atlas.naturalWidth){const p=project({x:0,y:0});ctx.globalAlpha=.9;ctx.drawImage(atlas,p.x,p.y,1800*camera.zoom,1000*camera.zoom);ctx.globalAlpha=1;}
        else {for(let i=0;i<70;i++){ctx.fillStyle=i%4?'#396376':'#79adba';ctx.beginPath();ctx.arc((i*173+37)%width,(i*97+21)%height,i%4?.8:1.3,0,Math.PI*2);ctx.fill();}}
        const nodes=new Map(graph.nodes.map(n=>[n.id,{...n,...project(n)}]));screenNodes=graph.nodes.map(n=>{const p=project(n);return{...n,sx:p.x,sy:p.y};});screenEdges=[];
        const filter=el('transport-filter').value,productFilter=el('product-filter').value;
        for(const edge of graph.edges){
            const visible=edge.routes.filter(r=>(filter==='all'||r.technology===filter));if(!visible.length)continue;
            const a=nodes.get(edge.from),b=nodes.get(edge.to);if(!a||!b)continue;
            const route=visible[0],tech=transportTechnologies[route.technology],active=visible.some(r=>!r.paused);
            const cargoActive=productFilter==='all'||[...model.deliveries.values()].some(batch=>batch.productId===productFilter&&batch.path.some(id=>visible.some(r=>r.id===id)));
            const p=curve(a,b,.5),selected=selection.kind==='route'&&visible.some(r=>r.id===selection.id);
            ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(p.c.x,p.c.y,b.x,b.y);ctx.strokeStyle=selected?'#fff0bd':tech.color;ctx.lineWidth=(selected?3:1.5)+Math.min(5,Math.log2(1+edge.capacity)*2);ctx.globalAlpha = !active ? .2 : cargoActive ? .85 : .12;ctx.shadowColor=tech.color;ctx.shadowBlur=selected?12:4;ctx.stroke();ctx.shadowBlur=0;ctx.globalAlpha=1;
            if(!routeBirth.has(route.id))routeBirth.set(route.id,time);
            const age=(time-routeBirth.get(route.id))/1100;
            if(age<1){ctx.strokeStyle=tech.color;ctx.lineWidth=9*(1-age);ctx.globalAlpha=(1-age)*.6;ctx.shadowColor=tech.color;ctx.shadowBlur=22;ctx.stroke();ctx.globalAlpha=1;ctx.shadowBlur=0;}
            screenEdges.push({...edge,a,b});
            if(active&&cargoActive&&visible.some(r=>r.lastUsed>.0001))for(let j=0;j<2;j++){const t=(time/1000*.08+j*.5+route.distance*.0001)%1,at=curve(a,b,t);ctx.fillStyle='#f8edd3';ctx.strokeStyle=tech.color;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(at.x-5,at.y-3,10,6,2);ctx.fill();ctx.stroke();}
        }
        if(preview||selection.kind==='draft'){
            const from=model.node(preview?.from??selection.from),to=model.node(preview?.to??selection.to);
            if(from){const a=project(from),b=to?project(to):preview.p;ctx.setLineDash([7,5]);ctx.strokeStyle='#f4d488';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);}
        }
        for(const node of screenNodes){
            if(node.sx < -100||node.sx > width+100||node.sy < -100||node.sy > height+100)continue;
            const selected=selection.kind==='node'?node.members.some(n=>n.id===selection.id):selection.kind==='group'&&selection.group.id===node.id;
            const active=node.members.some(n=>model.active(n)),busy=node.members.some(n=>model.routes.some(r=>r.lastUsed>.0001&&(r.from===n.id||r.to===n.id)));
            const size=node.kind==='planet'||node.kind==='system'?88:66,x=node.sx-size/2,y=node.sy-size/2;
            ctx.shadowColor=selected?'#65f5de':busy?'#45c9cf':'#051722';ctx.shadowBlur=selected?22:10;ctx.fillStyle=selected?'#213d52':'#16253b';ctx.strokeStyle=selected?'#a5ead6':active?'#6e9fa6':'#4c727e';ctx.lineWidth=selected?2.5:1.5;
            ctx.beginPath();ctx.moveTo(x+10,y);ctx.lineTo(x+size-10,y);ctx.lineTo(x+size,y+10);ctx.lineTo(x+size,y+size-10);ctx.lineTo(x+size-10,y+size);ctx.lineTo(x+10,y+size);ctx.lineTo(x,y+size-10);ctx.lineTo(x,y+10);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowBlur=0;
            const image=icons[node.kind]??icons.region;if(image.complete&&image.naturalWidth)ctx.drawImage(image,x+3,y+3,size-6,size-6);
            ctx.fillStyle=busy?'#99ddad':active?'#e9c574':'#6c8790';ctx.beginPath();ctx.arc(x+size-3,y+5,4,0,Math.PI*2);ctx.fill();
            ctx.font='bold 13px Arial';const label=node.name,w=ctx.measureText(label).width+18;ctx.fillStyle='#0b2230e8';ctx.fillRect(node.sx-w/2,y+size+5,w,25);ctx.fillStyle=selected?'#fff0c6':'#c6dddc';ctx.textAlign='center';ctx.fillText(label,node.sx,y+size+22);
            const event=node.members.map(n=>n.kind==='market'?model.markets.event(n,model.elapsed):null).find(Boolean);
            if(event){ctx.fillStyle=event.color;ctx.shadowColor=event.color;ctx.shadowBlur=10;ctx.fillRect(x-5,y-6,16,19);ctx.shadowBlur=0;ctx.fillStyle='#101525';ctx.font='bold 13px Arial';ctx.fillText('!',x+3,y+8);}
            if(node.members.length>1){ctx.font='11px Arial';ctx.fillStyle='#89adaf';ctx.fillText(`${node.members.length} locations · ${model.routes.filter(r=>node.members.some(n=>n.id===r.from||n.id===r.to)).length} connections`,node.sx,y+size+44);}
        }
        if(time-lastUI>250){update();lastUI=time;}frameId=requestAnimationFrame(draw);
    }
    function update() {
        if(!opened)return;const summary=model.summary();
        el('production').textContent=`${summary.productionPerMinute.toFixed(1)}/min`;el('revenue').textContent=formatMoney(summary.netPerMinute);el('transit').textContent=summary.inTransit.toFixed(1);
        const overview=model.overview();el('empire-overview').textContent=`${overview.factories.map(f=>`${f.name}: net ${money(f.net??0)}`).join(' / ')}. Best markets: ${overview.bestMarkets.slice(0,3).map(m=>`${m.name} ${money(m.net)}`).join(', ')}. Undersupplied: ${overview.underserved.slice(0,3).map(m=>m.name).join(', ')}. Events: ${overview.events.map(e=>`${e.market.name}: ${e.event.name}`).join(', ')||'None active'}.`;
        if(lastRevision!==model.revision){lastRevision=model.revision;el('route-picker').replaceChildren(new Option('Infrastructure',''),...model.routes.map(r=>new Option(`${model.node(r.from).name} – ${model.node(r.to).name}`,r.id)));}
        const products=[...new Map([...simulation.productionLines(),...model.inventory()].map(p=>[p.productId,p])).values()];
        const productKey=products.map(p=>p.productId).join('|');
        if(productKey!==lastProducts){lastProducts=productKey;const selected=el('product-filter').value;el('product-filter').replaceChildren(new Option('All products',''),...products.map(p=>new Option(departments.flatMap(d=>d.catalog).find(s=>s.id===p.productId)?.name??p.productId,p.productId)));el('product-filter').options[0].value='all';el('product-filter').value=products.some(p=>p.productId===selected)?selected:'all';}
        if(selection.kind==='draft')selection.updateQuote?.();else selection.refresh?.();
    }
    for(const node of model.nodes)el('location-picker').add(new Option(node.name,node.id));
    for(const d of departments)el('priority').add(new Option(d.name,d.type));
    el('location-picker').addEventListener('change',event=>focus(event.target.value));
    el('recent').addEventListener('change',event=>{if(event.target.value)focus(event.target.value);});
    el('route-picker').addEventListener('change',event=>{if(!event.target.value)return;selection={kind:'route',id:event.target.value};renderContext();});
    el('home').addEventListener('click',()=>focus('canada-hq'));
    el('overview').addEventListener('click',()=>{Object.assign(target,{x:790,y:440,zoom:Math.min(.9,(width-150)/1200)});});
    el('zoom-in').addEventListener('click',()=>zoomTo(target.zoom*1.4));el('zoom-out').addEventListener('click',()=>zoomTo(target.zoom/1.4));
    el('alerts').addEventListener('click',()=>{const bottlenecks=model.summary().bottlenecks;if(!bottlenecks.length){notify('No saturated connections. Inspect production or increase market coverage if inventory builds up.');return;}const r=bottlenecks[alertIndex++%bottlenecks.length];selection={kind:'route',id:r.id};const a=model.node(r.from),b=model.node(r.to);Object.assign(target,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,zoom:1});renderContext();});
    el('policy-apply').addEventListener('click',()=>{model.setPolicy({exports:el('exports').checked,freightBudget:Number(el('budget').value),priority:el('priority').value,reserve:Number(el('reserve').value)});onChanged();notify('Distribution policy applied. No infrastructure purchases are automated.');});
    el('bulk-buy').addEventListener('click',()=>{const result=simulation.bulkUpgrade(Number(el('bulk-budget').value),el('bulk-scope').value);onChanged();notify(`${result.count} product upgrades purchased for ${money(result.spent)}. Budget respected.`);});
    function open() {beforeOpen();opened=true;root.hidden=false;document.getElementById('game-container').inert=true;factoryButton.setAttribute('aria-pressed','false');networkButton.setAttribute('aria-pressed','true');el('exports').checked=model.policy.exports;el('budget').value=model.policy.freightBudget;el('priority').value=model.policy.priority;el('reserve').value=String(model.policy.reserve);resize();renderContext();update();cancelAnimationFrame(frameId);frameId=requestAnimationFrame(draw);}
    function close() {opened=false;root.hidden=true;cancel();cancelAnimationFrame(frameId);document.getElementById('game-container').inert=false;factoryButton.setAttribute('aria-pressed','true');networkButton.setAttribute('aria-pressed','false');}
    factoryButton.addEventListener('click',close);networkButton.addEventListener('click',open);close();
    return {open,close,update,get opened(){return opened;},destroy(){close();observer.disconnect();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('wheel',wheel);document.removeEventListener('keydown',key);switcher.remove();root.remove();}};
}
