import {planets,planetById} from './data.js';
import {LOGISTICS,SHIP_TYPES,SHIP_ROLES,SHIP_EQUIPMENT,CARGO_NAMES,shipCargoTypes} from './interplanetaryConfig.js';
import {MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {economyMoney} from './economyFormat.js';
import {createFeatureLock} from './featureLock.js';
import {fleetJobs,fleetJobKey,fleetJobReason,fleetLocation as location} from './fleetJobs.js';
import {CRAFTING} from './craftingConfig.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const count=n=>Number(n??0).toLocaleString('en-US',{maximumFractionDigits:1});
const time=n=>{const s=Math.max(0,Math.ceil(n));return s<60?`${s}s`:`${Math.floor(s/60)}m ${s%60}s`;};
const option=(select,value,text)=>{const n=el('option','',text);n.value=value;select.append(n);return n;};
const button=(text,click,cls='')=>{const n=el('button',`network-button ${cls}`.trim(),text);n.type='button';n.addEventListener('click',click);return n;};
const field=(label,input)=>{const n=el('label','network-field');n.append(el('span','',label),input);return n;};
const material=(id,amount,sim)=>{const n=el('div','network-material');n.append(materialIcon(id),el('span','',MATERIALS[id]?.name??id),el('strong','',`${count(amount)} needed / ${count(sim.crafting.inventory[id]?.quantity??0)} held`));return n;};

export function createManualFleetUI(host,sim,{onChange=()=>{},onInventory,planetId=null,tab:initialTab,shipId,route=null}={}){
    const network=sim.network,root=el('section','network-console fleet-simple'),nav=el('nav','network-tabs'),body=el('div','network-body'),status=el('p','network-status');
    let tab=initialTab??(planetId?'demands':'fleet'),selected=shipId===null?null:shipId??network.state.ships[0]?.id,draft=route,signature='',refreshers=[];
    status.setAttribute('role','status');root.append(nav,status,body);host.append(root);
    const tabs=[['fleet','My ships'],['shipyard','Buy ships'],['demands','Supply requests']];
    for(const [id,label]of tabs)nav.append(button(label,()=>{tab=id;render();}));
    const owned=()=>planets.filter(p=>sim.planets[p.id].owned);
    const structure=()=>JSON.stringify([tab,selected,network.state.ships.map(s=>[s.id,s.type]),owned().map(p=>p.id),sim.crafting.unlocked,sim.crafting.researched,Math.floor((sim.elapsed+(network.state.clockOffset??0))/LOGISTICS.demandCycle)]);
    function act(fn,message='Saved.'){
        const result=fn();
        if(result===false||result?.ok===false){status.textContent=result?.reason??'Check the cost, materials and ship requirements.';return;}
        status.textContent=result?.queued?'Job change saved. The current trip finishes first.':message;
        onChange();render();
    }
    function render(){
        const scroll=host.scrollTop;refreshers=[];signature=structure();body.replaceChildren();
        [...nav.children].forEach((n,i)=>{n.classList.toggle('selected',tabs[i][0]===tab);n.hidden=tabs[i][0]==='demands'&&!sim.crafting.unlocked;});
        if(tab==='shipyard')shipyard();else if(tab==='demands')requests();else fleet();
        host.scrollTop=scroll;refresh();
    }
    function shipStatus(ship){
        if(!ship.source)return 'Choose a job';
        if(ship.state==='outbound')return `Delivering to ${location(ship.destination)} · ${time(ship.arrivesAt-sim.elapsed)}${ship.parked?' · pausing after return':''}`;
        if(ship.state==='returning')return `Returning to ${location(ship.source)} · ${time(ship.arrivesAt-sim.elapsed)}`;
        if(ship.pendingRoute)return `Waiting to change job · ${time(ship.availableAt-sim.elapsed)}`;
        if(ship.parked)return `Paused at ${location(ship.source)}`;
        if(ship.mode==='supply'){
            const d=network.supplyOffer(ship.destination,ship.materialId);
            if(!d)return 'Choose a supported supply';
            if(d.completed)return 'Supply used this cycle';
            if(d.stocked+1e-7>=d.quantity)return 'Supplies ready · use on planet';
            return `Waiting for ${MATERIALS[ship.materialId]?.name??'supplies'}`;
        }
        return `Loading at ${location(ship.source)}`;
    }
    function fleet(){
        const summary=el('div','network-summary'),list=el('div','network-fleet-list'),detail=el('section','network-inspector'),columns=el('div','network-columns');
        columns.append(list,detail);body.append(summary,columns);
        refreshers.push(()=>summary.textContent=`${network.state.ships.length} ships · ${network.state.ships.filter(s=>s.source&&!s.parked).length} on jobs · ${network.state.ships.filter(s=>!s.source).length} unassigned`);
        for(const ship of network.state.ships){
            const row=button('',()=>{selected=ship.id;if(draft&&draft.id==null)draft={...draft,id:ship.id};render();},'network-ship');
            row.dataset.fleetShip=String(ship.id);row.classList.toggle('selected',selected===ship.id);
            const name=el('strong','',`#${ship.id} ${SHIP_TYPES[ship.type].name}`),job=el('span'),state=el('small');row.append(name,job,state);list.append(row);
            refreshers.push(()=>{job.textContent=ship.source?`${location(ship.source)} → ${location(ship.destination)}`:'Unassigned';state.textContent=shipStatus(ship);});
        }
        const ship=selected===null?null:network.state.ships.find(s=>s.id===selected)??network.state.ships[0];
        if(!ship){detail.append(el('h3','','Select a ship'),el('p','network-note',draft?`Choose which ship will deliver ${MATERIALS[draft.materialId]?.name??'these goods'} to ${location(draft.destination)}.`:'Buy a ship to begin.'));return;}
        selected=ship.id;
        const title=el('div','fleet-ship-heading'),live=el('p','fleet-live-status'),role=SHIP_ROLES[ship.type];
        title.append(el('h3','',`#${ship.id} ${SHIP_TYPES[ship.type].name}`),el('span','fleet-level',`Lv ${ship.level}`));
        const capabilities=el('p','fleet-capabilities');
        detail.append(title,el('strong','fleet-role',role.title),el('p','fleet-role-description',role.ability),capabilities,live);
        const metrics=el('div','fleet-metrics'),hold=el('strong'),trip=el('strong');
        for(const [name,value]of [['Cargo hold',hold],['Round trip',trip]]){const box=el('div');box.append(el('small','',name),value);metrics.append(box);}detail.append(metrics);
        refreshers.push(()=>{const t=network.transport(ship);live.textContent=shipStatus(ship);capabilities.textContent=`Suited to: ${shipCargoTypes(ship).map(k=>CARGO_NAMES[k]).join(' · ')}`;hold.textContent=ship.source?`${count(t.capacity)} units`:`${SHIP_TYPES[ship.type].capacity}× base`;trip.textContent=ship.source?time(t.interval):'Choose a job';});
        const actions=el('div','fleet-main-actions'),editor=el('details','fleet-job-editor'),summaryButton=el('summary','',ship.source?'Change job':'Choose a job');
        editor.open=!ship.source||draft?.id===ship.id;editor.append(summaryButton);
        const pause=button('',()=>act(()=>network.park(ship.id),ship.parked?'Ship resumed.':'Ship will pause after returning.'));
        actions.append(pause);detail.append(actions,editor);
        refreshers.push(()=>{pause.hidden=!ship.source;pause.disabled=!!ship.pendingRoute;pause.textContent=ship.parked?'Resume ship':'Pause ship';});
        const pending=el('div','fleet-next-job'),nextLabel=el('p'),cancel=button('Cancel change',()=>act(()=>network.cancelPending(ship.id),'Job change cancelled.'));
        pending.append(nextLabel,cancel);detail.append(pending);
        refreshers.push(()=>{const next=ship.pendingRoute;pending.hidden=!next;if(next)nextLabel.textContent=`Next: ${next.source?`${location(next.source)} → ${location(next.destination)}`:'Unassigned fleet'}${ship.availableAt>sim.elapsed?` · available in ${time(ship.availableAt-sim.elapsed)}`:' · after return'}`;});
        jobEditor(editor,ship);
        const upgrades=el('section','fleet-upgrade'),benefit=el('p'),upgrade=button('',()=>act(()=>network.upgrade(ship.id),'Ship upgraded.'));
        upgrades.append(benefit,upgrade);detail.append(upgrades);
        refreshers.push(()=>{
            upgrades.hidden=!ship.source;const offer=network.upgradeOffer(ship.id),max=ship.level>=LOGISTICS.maxShipLevel;
            const before=network.transport(ship),after=max?before:network.transport({...ship,level:ship.level+1});
            benefit.textContent=max?'Fully upgraded':`Hold ${count(before.capacity)} → ${count(after.capacity)} · Round trip ${time(before.interval)} → ${time(after.interval)}`;
            upgrade.textContent=max?'MAX LEVEL':`Upgrade to Lv ${ship.level+1} · ${economyMoney(offer.cost)}`;upgrade.disabled=!offer.canBuy;
        });
        equipment(detail,ship);
    }
    function jobEditor(editor,ship){
        const choices=fleetJobs(sim),select=el('select'),loadFrom=el('select'),loadField=field('Load from',loadFrom),preview=el('div','network-preview'),reason=el('p','fleet-job-reason'),confirm=button('',start);
        select.setAttribute('aria-label','Ship job');loadFrom.setAttribute('aria-label','Load cargo from');
        option(select,'','Choose a job');for(const job of choices)option(select,job.id,job.label);
        let route=draft?.id===ship.id?draft:ship.pendingRoute??ship;
        const key=fleetJobKey(route);
        if(key&&!choices.some(j=>j.id===key))option(select,key,`Current: ${location(route.source)} → ${location(route.destination)}`);
        select.value=key;
        function sources(){
            const job=choices.find(j=>j.id===select.value),old=route?.source;
            loadFrom.replaceChildren();for(const id of job?.sources??[])option(loadFrom,id,id==='earth'?'Earth inventory':`${location(id)} production`);
            loadFrom.value=job?.sources.includes(old)?old:job?.sources[0]??'';
            loadField.hidden=!job||job.sources.length<2;
        }
        function chosen(){const job=choices.find(j=>j.id===select.value);return job?{...job.route,source:loadFrom.value||job.route.source}:null;}
        function changed(){const next=chosen();if(next){route=next;draft={id:ship.id,...next};}update();}
        select.addEventListener('change',()=>{sources();changed();});loadFrom.addEventListener('change',changed);
        const release=button('Remove job',()=>act(()=>({ok:network.unassign(ship.id),queued:!!ship.pendingRoute}),'Ship returned to the unassigned fleet.'));
        function start(){const next=chosen();if(!next)return;act(()=>{const result=network.assign(ship.id,next);if(result.ok)draft=null;return result;},'Job assigned.');}
        function update(){
            const next=chosen(),job=choices.find(j=>j.id===select.value);preview.replaceChildren();
            if(!next){reason.textContent=select.value?'Choose a current job to replace this route.':'';confirm.disabled=true;confirm.textContent='Start job';release.hidden=!ship.source;return;}
            const compatible=fleetJobReason(sim,ship,next),offer=network.assignmentOffer(ship.id,next),t=network.transport({...ship,...next});
            preview.append(el('strong','',`${location(next.source)} → ${location(next.destination)}`),el('span','',`${job.cargo} · ${count(t.capacity)} units / trip · ${time(t.interval)} round trip`));
            if(!t.supported)preview.append(el('small','fleet-cargo-warning','This hold carries less of this cargo type.'));
            if(next.mode==='supply'){
                const available=next.source==='earth'?sim.retailNetwork.available(next.materialId,'crafting'):sim.planets[next.source].departments[planetById[next.source].department].stock.filter(l=>`product:${planetById[next.source].department}:${l.productId}`===next.materialId).reduce((n,l)=>n+l.quantity,0);
                preview.append(el('span','',`${count(available)} ${MATERIALS[next.materialId].name} available at ${location(next.source)}`));
                if(onInventory&&next.source==='earth'&&available<1)preview.append(button('Open inventory',()=>onInventory(next.materialId)));
            }
            reason.textContent=compatible||(offer.canAssign&&offer.queued?`Starts after the current round trip${ship.availableAt>sim.elapsed?` and ${time(ship.availableAt-sim.elapsed)} route cooldown`:''}.`:offer.reason??'');
            confirm.disabled=!!compatible||!offer.canAssign;confirm.textContent=!ship.source?'Start job':offer.queued?'Confirm next job':'Confirm job';
            release.hidden=!ship.source;release.disabled=ship.pendingRoute?.source===null;
        }
        sources();editor.append(field('Job',select),loadField,preview,reason,confirm,release);refreshers.push(update);
    }
    function equipment(host,ship){
        if(!sim.crafting.unlocked)return;
        const available=Object.entries(SHIP_EQUIPMENT).filter(([id,def])=>!network.equipment(ship).has(id)&&sim.workshop.accessible(def.material)&&(!def.research||sim.workshop.researchComplete(def.research)));
        if(!available.length)return;
        const section=el('details','fleet-equipment'),note=el('p','network-note','Pause the ship to fit equipment when it returns to the dock.');section.append(el('summary','','Special equipment'),note);
        refreshers.push(()=>note.hidden=ship.state==='loading');
        for(const [id,def]of available){const row=el('div','network-refit'),item=material(def.material,def.quantity,sim),fit=button('',()=>act(()=>network.refit(ship.id,id),'Equipment fitted.'));row.append(item,fit);section.append(row);
            refreshers.push(()=>{const q=network.refitOffer(ship.id,id);fit.textContent=`Fit ${def.name} · ${economyMoney(q.cost)}`;fit.disabled=!q.canBuy;fit.title=q.reason??'';item.querySelector('strong').textContent=`${count(def.quantity)} needed / ${count(sim.crafting.inventory[def.material]?.quantity??0)} held`;});}
        host.append(section);
    }
    function requests(){
        if(!sim.crafting.unlocked){body.append(createFeatureLock(`Verdara · Level ${CRAFTING.unlockLevel}`));return;}
        const grid=el('div','network-demand-grid');body.append(grid);
        for(const p of owned()){
            const card=el('article','network-demand'),goods=el('div'),progress=el('progress'),numbers=el('p'),reward=el('strong'),choose=button('Choose ship',()=>{
                const d=network.demand(p.id,false);
                if(d.stocked+1e-7>=d.quantity){act(()=>network.useSupply(p.id),'Supplies used.');return;}
                if(!sim.workshop.accessible(d.materialId))return;
                selected=null;draft={source:'earth',destination:p.id,mode:'supply',materialId:d.materialId};tab='fleet';render();
            });
            card.dataset.supplyPlanet=p.id;card.classList.toggle('focused',p.id===planetId);progress.max=1;card.append(el('h3','',p.name),goods,progress,numbers,reward,choose);grid.append(card);
            refreshers.push(()=>{const d=network.demand(p.id,false);goods.replaceChildren(material(d.materialId,d.quantity,sim));goods.querySelector('strong').textContent=`${count(d.quantity)} needed / ${count(d.stocked)} local`;progress.value=d.completed?1:Math.min(1,d.stocked/d.quantity);numbers.textContent=`${d.completed?`${count(d.quantity)} used`:`${count(d.stocked)} at planet`} · ${count(d.incoming)} on the way`;
                reward.textContent=d.bonusUntil>sim.elapsed?`+${Math.round(d.activeStrength*100)}% ${d.activeKind} · ${time(d.bonusUntil-sim.elapsed)}`:`+${Math.round(d.strength*100)}% ${d.kind} for ${time(d.duration)}`;
                choose.disabled=d.completed||d.stocked+1e-7<d.quantity&&!sim.workshop.accessible(d.materialId);choose.textContent=d.completed?'Used':d.stocked+1e-7>=d.quantity?'Use':sim.workshop.accessible(d.materialId)?'Choose ship':'Recipe locked';choose.title=`Request refreshes in ${time(d.endsAt-sim.elapsed)}`;});
        }
    }
    function shipyard(){
        const grid=el('div','network-demand-grid fleet-shipyard');body.append(grid);
        function purchase(type,build){act(()=>{if(!network.purchase(type,build))return false;selected=network.state.ships.at(-1).id;draft=null;tab='fleet';return true;},'Ship ready. Choose its job.');}
        for(const [type,def]of Object.entries(SHIP_TYPES)){
            const role=SHIP_ROLES[type],card=el('article','network-demand fleet-hull');card.dataset.shipClass=type;
            card.append(el('h3','',def.name),el('strong','fleet-role',role.title),el('p','',role.cargo),el('small','',role.ability),el('p','fleet-class-stats',`${def.capacity}× base hold · ${def.speed}× base speed`));
            const fit=shipCargoTypes({type,equipment:[]}).map(k=>CARGO_NAMES[k]).join(' · ');card.append(el('small','fleet-cargo-types',`Suited to: ${fit}`));
            const buy=button('',()=>purchase(type,false));card.append(buy);refreshers.push(()=>{const q=network.purchaseOffer(type);buy.textContent=`Buy ship · ${economyMoney(q.cost)}`;buy.disabled=!q.canBuy;buy.title=q.reason;});
            if(def.materials.length){const build=el('details','fleet-build'),make=button('',()=>purchase(type,true));build.append(el('summary','','Build with materials'));
                for(const need of def.materials){const row=material(need.id,need.quantity,sim);build.append(row);refreshers.push(()=>row.querySelector('strong').textContent=`${count(need.quantity)} needed / ${count(sim.crafting.inventory[need.id]?.quantity??0)} held`);}
                build.append(make);card.append(build);refreshers.push(()=>{const q=network.purchaseOffer(type,true);make.textContent=`Build ship · ${economyMoney(q.cost)}`;make.disabled=!q.canBuy;make.title=q.reason;});}
            grid.append(card);
        }
    }
    function refresh(){if(structure()!==signature){render();return;}for(const fn of refreshers)fn();}
    render();return {refresh,destroy(){root.remove();}};
}
