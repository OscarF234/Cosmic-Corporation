import { HOME_FACTORY_ID, homePlanet } from '../data/planets.js';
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
      <header class="network-map-heading"><div><span class="network-eyebrow">ASTER VALE / TRADE NETWORK</span><h1>Lumen Reach</h1></div><span id="network-scale" class="network-scale"></span></header>
      <div class="network-map-tools"><button type="button" id="network-home">Aster Vale</button><button type="button" id="network-alerts">Bottlenecks</button><select id="network-recent" aria-label="Recently inspected locations"><option value="">Recent locations</option></select><select id="network-route-picker" aria-label="Inspect infrastructure"><option value="">Infrastructure</option></select></div>
      <canvas class="network-canvas" tabindex="0" aria-label="Interactive logistics map. Drag a factory to a destination to plan infrastructure. Drag the background to pan; scroll or pinch to zoom."></canvas>
      <div class="network-map-footer"><span id="network-hint">Drag Aster Vale to a market to plan a route.</span><div><button type="button" id="network-zoom-out" aria-label="Zoom out">−</button><button type="button" id="network-overview">Overview</button><button type="button" id="network-zoom-in" aria-label="Zoom in">+</button></div></div>
      <div class="network-map-filters"><select id="network-transport-filter" aria-label="Transport filter"><option value="all">All transport</option><option value="shuttle">Cargo shuttles</option><option value="freighter">Bulk freighters</option><option value="courier">Express couriers</option></select><select id="network-product-filter" aria-label="Cargo filter"><option value="all">All products</option></select><span class="network-legend"><i></i>SHUTTLE <i></i>FREIGHTER <i></i>COURIER</span></div>
    </div><aside class="network-sidebar">
      <div class="network-summary"><div><small>PRODUCTION</small><strong id="network-production"></strong></div><div><small>NET / MIN</small><strong id="network-revenue"></strong></div><div><small>IN TRANSIT</small><strong id="network-transit"></strong></div></div>
      <select id="network-location-picker" aria-label="Inspect or focus a location"></select>
      <div id="network-context" class="network-context"></div>
      <details class="network-policies"><summary>Empire overview</summary><div id="network-empire-overview"></div></details>
      <details class="network-policies"><summary>Corporate distribution</summary>
       <label class="network-check"><input id="network-exports" type="checkbox" checked> Automatic off-colony exports</label>
       <label>Freight budget / minute <input id="network-budget" type="number" min="0" max="1000000000000" step="10" value="30"></label>
       <label>Allocation priority <select id="network-priority"><option value="balanced">Balanced allocation</option></select></label>
       <label>Warehouse reserve <select id="network-reserve"><option value="0">Ship available stock</option><option value="0.2">Keep 20%</option><option value="0.5">Keep 50%</option></select></label>
       <button id="network-policy-apply" type="button">Apply distribution policy</button>
      </details>
      <details class="network-policies"><summary>Group investment</summary>
       <label>Factory group <select id="network-bulk-scope"><option value="corporation">Entire corporation</option><option value="aster-vale">Aster Vale</option></select></label>
       <label>Maximum one-time spend <input id="network-bulk-budget" type="number" min="0" max="1000000000000" value="100" step="50"></label>
       <button id="network-bulk-buy" class="upgrade-buy" type="button">Upgrade product levels in group</button><p>Prioritizes the lowest-level production lines. No automatic construction or recurring investment.</p>
      </details>
      <p id="network-feedback" class="network-feedback" role="status" aria-live="polite"></p>
    </aside>`;
    document.getElementById('app').append(root);
    const el = id => root.querySelector(`#network-${id}`), canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
    const context = el('context'), feedback = el('feedback');
    const returnButton=make('button','factory-network-back','\u2190 Trade network');returnButton.type='button';
    document.getElementById('app').append(returnButton);
    const planetArt=new Image();planetArt.src='./assets/aster-vale/aster-vale.png';
    const stationArt=new Image();stationArt.src='./assets/aster-vale/trading-station.png';
    const icons = Object.fromEntries(Object.entries(networkIllustrations).map(([id,src])=>{const image = new Image();image.src=src;return[id,image];}));
    const camera = { x:850,y:440,zoom:1.05 }, target = { ...camera };
    let width=1,height=1,opened=false,frameId=0,gesture=null,preview=null,source=null,selection={kind:'node',id:HOME_FACTORY_ID},graph=null,screenNodes=[],screenEdges=[],lastUI=0,lastRevision=-1,lastProducts='',alertIndex=0,hovered=null;
    const pointers = new Map(), recent=[];
    const routeBirth=new Map(model.routes.map(route=>[route.id,-Infinity]));
    const options = { technology:'shuttle',quality:1,refrigerated:false };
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
            const route=model.routes.find(r=>r.id===selection.id);if(!route){selectNode(HOME_FACTORY_ID);return;}
            context.append(make('span','network-eyebrow','SHARED INFRASTRUCTURE'),make('h2','',`${model.node(route.from).name} → ${model.node(route.to).name}`));
            paragraph(`${transportTechnologies[route.technology].name} / ${route.refrigerated?'refrigerated':'standard'} / tier ${route.quality}`);
            paragraph(`${route.distance.toLocaleString()} lane units · ${route.capacity.toFixed(1)} capacity/s · ${model.travelSeconds(route).toFixed(0)}s delivery`, 'network-route-facts');
            paragraph('Carries every eligible product automatically. Capacity is shared; changing the cargo filter does not create another route.');
            const offer=model.routeUpgrade(route.id);
            const upgradeButton=action(offer.maxed?'Capacity tier 3':`Upgrade capacity ${money(offer.cost)}`,()=>{if(model.upgradeRoute(route.id)){onChanged();renderContext();notify('Route capacity increased.');}},'upgrade-buy');upgradeButton.disabled=!offer.canBuy;
            action(route.paused?'Resume new freight':'Pause new freight',()=>{model.toggleRoute(route.id);onChanged();renderContext();});
            if(!route.builtin)action(`Dismantle / recover ${money(route.invested)}`,()=>{model.removeRoute(route.id);onChanged();selectNode(HOME_FACTORY_ID);notify('Construction investment recovered. In-transit deliveries still finish.');});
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
            const portrait=make('img','colony-portrait');portrait.src=homePlanet.artwork;portrait.alt='Aster Vale and its integrated factory spaceport';context.prepend(portrait);
            paragraph('ESTABLISHED / FACTORY + SPACEPORT','colony-status');
            paragraph('Hydroponics specialization / +10% food output.','network-muted');
            paragraph('Art pass 01: Fresh Picks has new production artwork. Other department equipment uses temporary retained visuals.','network-muted');
            selection.refresh=()=>{const summary=model.summary();production.textContent=`${summary.departments} departments / ${summary.productionPerMinute.toFixed(1)} products/min`;inventory.textContent=`${summary.stock.toFixed(1)} in warehouse / ${summary.inTransit.toFixed(1)} in transit`;};
            action('Enter Aster Vale factory',()=>{close();onFactory();});
        } else if(node.accessCost&&!model.active(node)) {
            paragraph('An independent cargo consortium. Purchase its trading contract to reach a new market; no factory is built here.');
            const buy=action(`Open trading access ${money(node.accessCost)}`,()=>{if(model.buyHub(node.id)){onChanged();renderContext();notify('Trading access established. Build a freight lane and assign a supplier.');}},'upgrade-buy');
            selection.refresh=()=>{buy.disabled=simulation.money<node.accessCost;};selection.refresh();
        } else {
            context.replaceChildren();
            const management=createMarketManagement(context,model,node.id,{onChanged,notify});selection.refresh=management.update;
        }
        if(model.active(node)&&model.connected(node.id))action('Connect from this location',()=>{source=node.id;target.x=node.x;target.y=node.y;target.zoom=Math.max(1.15,target.zoom);el('hint').textContent=`Choose a destination for ${node.name}, or press Escape.`;});
        if(node.id!==HOME_FACTORY_ID)action('Plan connection from Aster Vale',()=>draft(HOME_FACTORY_ID,node.id));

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
            report.append(make('strong','',`Build once: ${money(q.cost)}`),make('p','',`${q.distance.toLocaleString()} lane units · ${q.capacity.toFixed(1)} capacity/s`),make('p','',`Recurring freight: ${money(q.shipmentExpense)} / ${shipmentSize} units`),make('p','',`Estimated delivery: ${q.seconds.toFixed(0)}s · ${money(q.unitExpense)} per unit`),make('small','','Freight expense is deducted from delivery revenue. These are game-scaled costs and times.'));
            if(!q.cargoAllowed)report.append(make('p','network-warning','This product requires refrigerated equipment.'));
            if(!q.affordable)report.append(make('p','network-muted','Save more money before confirming.'));
            confirm.disabled=!q.cargoAllowed||!q.affordable;confirm.textContent=`Confirm ${money(q.cost)}`;
        }
        selection.updateQuote=updateQuote;updateQuote();
    }
    const hitNode=p=>screenNodes.find(n=>Math.hypot(p.x-n.sx,p.y-n.sy)<(n.kind==='factory'?87:52));
    function hitEdge(p){return screenEdges.find(edge=>{for(let i=0;i<=24;i++){const at=curve(edge.a,edge.b,i/24);if(Math.hypot(p.x-at.x,p.y-at.y)<7)return true;}return false;});}
    const down=event=>{
        if(event.button!==0&&event.pointerType!=='touch')return;const p=input(event);pointers.set(event.pointerId,p);canvas.setPointerCapture(event.pointerId);
        if(pointers.size===2){const[a,b]=[...pointers.values()];gesture={kind:'pinch',distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom:camera.zoom,anchor:networkWorldPoint({x:(a.x+b.x)/2,y:(a.y+b.y)/2},camera,width,height)};preview=null;return;}
        const node=hitNode(p);gesture={kind:node?'node':'pan',node,start:p,last:p,moved:false};
    };
    const move=event=>{
        const p=input(event);if(pointers.has(event.pointerId))pointers.set(event.pointerId,p);
        if(gesture?.kind==='pinch'&&pointers.size===2){const[a,b]=[...pointers.values()],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};target.zoom=clampZoom(gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance);target.x=gesture.anchor.x-(mid.x-width/2)/target.zoom;target.y=gesture.anchor.y-(mid.y-height/2)/target.zoom;return;}
        if(!gesture){hovered=hitNode(p)?.id??null;canvas.style.cursor=hovered?'pointer':hitEdge(p)?'pointer':'grab';return;}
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
        el('scale').textContent=level==='locations'?'LUMEN REACH / TRADE LANES':level==='regions'?'SECTOR OVERVIEW':level==='planets'?'LUMEN REACH / SYSTEM':'DAWN REACH / NETWORK';
        // A quiet starfield supports the illustrated world and stations.
        for(let i=0;i<120;i++){
            const p=project({x:(i*173+37)%1800,y:(i*97+21)%1000});ctx.fillStyle=i%5?'#385473':'#8ab8cb';
            ctx.beginPath();ctx.arc(p.x,p.y,i%5?.7:1.3,0,Math.PI*2);ctx.fill();
        }
        if(level==='locations'){
            ctx.font='bold 11px Arial';ctx.fillStyle='#4c7187';ctx.textAlign='left';const title=project({x:470,y:190});ctx.fillText('LUMEN REACH / ORBITAL COMMERCE',title.x,title.y);
        }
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
            const home=node.kind==='factory',size=home?178:node.kind==='system'?100:112;
            const art=home?planetArt:node.kind==='market'||node.kind==='region'?stationArt:icons.system;
            const h=home?size:node.kind==='system'?100:size*2/3,x=node.sx-size/2,y=node.sy-h/2;
            const hover=hovered===node.id;
            ctx.shadowColor=selected||hover?'#66f0d5':busy?'#43b9d2':'#051722';ctx.shadowBlur=selected?25:hover?17:7;
            if(art.complete&&art.naturalWidth)ctx.drawImage(art,x,y,size,h);ctx.shadowBlur=0;
            if(selected||hover){ctx.strokeStyle=selected?'#95edcf':'#658baf';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(node.sx,node.sy+h*.43,size*.53,11,0,0,Math.PI*2);ctx.stroke();}
            ctx.fillStyle=busy?'#81edc0':active?'#e9c574':'#6c8790';ctx.beginPath();ctx.arc(x+size-7,y+h*.3,4,0,Math.PI*2);ctx.fill();
            ctx.font=`bold ${home?16:13}px Arial`;const label=node.name,w=ctx.measureText(label).width+18;ctx.fillStyle='#091a2be8';ctx.fillRect(node.sx-w/2,y+h+7,w,25);ctx.fillStyle=selected?'#fff0c6':'#c6dddc';ctx.textAlign='center';ctx.fillText(label,node.sx,y+h+25);
            if(home){ctx.font='10px Arial';ctx.fillStyle='#6ac5b5';ctx.fillText('COLONY / FACTORY / SPACEPORT',node.sx,y+h+43);}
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
    el('home').addEventListener('click',()=>focus(HOME_FACTORY_ID));
    el('overview').addEventListener('click',()=>{Object.assign(target,{x:850,y:440,zoom:Math.max(.48,Math.min(1.05,(width-180)/900))});});
    el('zoom-in').addEventListener('click',()=>zoomTo(target.zoom*1.4));el('zoom-out').addEventListener('click',()=>zoomTo(target.zoom/1.4));
    el('alerts').addEventListener('click',()=>{const bottlenecks=model.summary().bottlenecks;if(!bottlenecks.length){notify('No saturated connections. Inspect production or increase market coverage if inventory builds up.');return;}const r=bottlenecks[alertIndex++%bottlenecks.length];selection={kind:'route',id:r.id};const a=model.node(r.from),b=model.node(r.to);Object.assign(target,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,zoom:1});renderContext();});
    el('policy-apply').addEventListener('click',()=>{model.setPolicy({exports:el('exports').checked,freightBudget:Number(el('budget').value),priority:el('priority').value,reserve:Number(el('reserve').value)});onChanged();notify('Distribution policy applied. No infrastructure purchases are automated.');});
    el('bulk-buy').addEventListener('click',()=>{const result=simulation.bulkUpgrade(Number(el('bulk-budget').value),el('bulk-scope').value);onChanged();notify(`${result.count} product upgrades purchased for ${money(result.spent)}. Budget respected.`);});
    function open() {beforeOpen();opened=true;root.hidden=false;document.getElementById('game-container').inert=true;returnButton.hidden=true;document.getElementById('app').classList.add('network-open');el('exports').checked=model.policy.exports;el('budget').value=model.policy.freightBudget;el('priority').value=model.policy.priority;el('reserve').value=String(model.policy.reserve);resize();renderContext();update();cancelAnimationFrame(frameId);frameId=requestAnimationFrame(draw);}
    function close() {opened=false;root.hidden=true;cancel();cancelAnimationFrame(frameId);document.getElementById('game-container').inert=false;returnButton.hidden=false;document.getElementById('app').classList.remove('network-open');}
    returnButton.addEventListener('click',open);close();
    return {open,close,update,get opened(){return opened;},destroy(){close();observer.disconnect();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('wheel',wheel);document.removeEventListener('keydown',key);returnButton.remove();root.remove();}};
}
