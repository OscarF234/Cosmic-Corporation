import { departments } from '../data/departments.js';
import { formatMoney } from './formatNumber.js';

const make=(tag,className='',text='')=>{const el=document.createElement(tag);el.className=className;el.textContent=text;return el;};
const cash=value=>value<1?`$${value.toFixed(3)}`:formatMoney(value);
const productName=id=>departments.flatMap(d=>d.catalog).find(p=>p.id===id)?.name??id;

// UI reads quotes/reports from the simulation; it never allocates cargo or pays revenue.
export function createMarketManagement(container,network,marketId,{onChanged=()=>{},notify=()=>{}}={}) {
    const market=network.node(marketId),root=make('div','market-management');container.append(root);
    const portrait=make('img','market-portrait');portrait.src='./assets/aster-vale/trading-station.png';portrait.alt='Orbital trading station';root.append(portrait);
    root.append(make('span','network-eyebrow',`${market.region.toUpperCase()} / DESTINATION`),make('h2','',market.name));
    const event=make('div','market-event'),cycle=make('p','market-cycle');root.append(event,cycle);
    const categories=make('div','market-demand-list');root.append(categories);
    const rows=departments.map(d=>{
        const row=make('div','market-demand-row');row.dataset.department=d.type;
        const name=make('span','',d.name),demand=make('strong'),trend=make('small'),detail=make('small','market-demand-detail'),bar=make('div','market-demand-bar'),fill=make('i');bar.append(fill);
        row.append(name,demand,trend,detail,bar);categories.append(row);return{row,name,demand,trend,detail,fill};
    });
    const finances=make('div','market-finances');root.append(finances);
    root.append(make('h3','','Standing suppliers'));
    const list=make('div','market-suppliers');root.append(list);
    const form=make('div','market-supplier-form');root.append(form);
    const select=(label,values)=>{const wrapper=make('label','',label),field=make('select');values.forEach(([id,name])=>field.add(new Option(name,id)));wrapper.append(field);form.append(wrapper);return field;};
    const factories=network.nodes.filter(n=>n.kind==='factory'&&network.active(n));
    const factory=select('Factory',factories.map(f=>[f.id,f.name]));factory.value=factories[0]?.id??'';
    const category=select('Department',departments.map(d=>[d.type,d.name]));category.value='fruit';
    const product=select('Goods',[]),mode=select('Standing policy',[['demand','Adjust to demand'],['fixed','Fixed maximum / minute'],['excess','Allocate excess inventory']]);mode.value='demand';
    const number=(label,value,min,max)=>{const wrapper=make('label','',label),input=make('input');input.type='number';input.value=String(value);input.min=String(min);input.max=String(max);input.step='any';wrapper.append(input);form.append(wrapper);return input;};
    const allocation=number('Maximum share of factory output (%)',100,1,100),quantity=number('Maximum units / minute',12,.01,1e6);
    const priority=select('Destination priority',[[1,'Low'],[2,'Normal'],[3,'High'],[4,'Critical'],[5,'Highest']]);priority.value='2';
    const minimum=number('Minimum net profit / unit',0,0,1e100);
    const estimate=make('div','market-profit-estimate'),apply=make('button','upgrade-buy','Save supplier assignment');apply.type='button';form.append(estimate,apply);
    const note=make('p','network-muted','Assignments share existing infrastructure. Only profitable shipments leave; unmet demand stays available and excess goods remain in storage.');root.append(note);
    let supplierKey='',supplierViews=[],editingId=null,showAll=false;
    const expandCategories=make('button','market-expand','Show all departments');expandCategories.type='button';categories.after(expandCategories);expandCategories.addEventListener('click',()=>{showAll=!showAll;refresh();});
    function updateProducts(selected='') {
        const goods=[...new Map([...network.production(),...network.inventory(factory.value)].filter(p=>p.factoryId===factory.value&&p.department===category.value).map(p=>[p.productId,p])).values()];
        product.replaceChildren(new Option('All products in category',''),...goods.map(p=>new Option(productName(p.productId),p.productId)));product.value=goods.some(p=>p.productId===selected)?selected:'';
    }
    function updateEstimate() {
        quantity.parentElement.hidden=mode.value!=='fixed';allocation.parentElement.hidden=mode.value!=='demand';
        const quote=network.shipmentQuote(factory.value,marketId,category.value,product.value||null);
        apply.disabled=!quote.available;
        if(!quote.available){estimate.textContent=quote.reason;estimate.className='market-profit-estimate network-warning';return;}
        estimate.className='market-profit-estimate';estimate.replaceChildren(
            make('strong','',`Estimated net ${cash(quote.net)} / unit`),
            make('small','',`Sell ${cash(quote.sell)} / freight ${cash(quote.shipping)} / production ${cash(quote.operating)} / import ${cash(quote.imports)}`),
            make('small','',`${quote.capacity.toFixed(1)} shared units/s / ${quote.seconds.toFixed(0)}s delivery`));
        if(quote.net<=0)estimate.append(make('small','network-warning','Waiting for a positive margin. This policy will not send loss-making shipments.'));
    }
    function edit(assignment) {
        editingId=assignment.id;apply.textContent='Update supplier assignment';factory.value=assignment.factoryId;category.value=assignment.department;updateProducts(assignment.productId??'');mode.value=assignment.mode;allocation.value=assignment.allocation*100;quantity.value=assignment.unitsPerMinute;priority.value=String(assignment.priority);minimum.value=assignment.minProfit;updateEstimate();form.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    }
    function refresh() {
        const report=network.marketReport(marketId),seconds=Math.max(0,report.categories[0].nextCycleAt-network.markets.time(network.elapsed));
        cycle.textContent=`Cycle ${Math.floor(network.markets.cycleSeconds/3600)}h / next in ${Math.floor(seconds/3600)}h ${Math.ceil(seconds%3600/60)}m / limited forecast`;
        event.hidden=!report.event;event.textContent=report.event?`${report.event.name} / ${Math.ceil((report.event.endsAt-network.markets.time(network.elapsed))/60)}m left`:'';
        const active=new Set(network.production().map(p=>p.department));
        rows.forEach((row,i)=>{const data=report.categories[i];row.row.hidden=!showAll&&!active.has(data.department);row.demand.textContent=`${data.multiplier.toFixed(2)}x`;row.trend.textContent=data.forecast==='rising'?'RISING':data.forecast==='easing'?'EASING':'STEADY';
            row.detail.textContent=`${(data.rate*60).toFixed(0)}/min demand / ${Math.floor(data.remaining).toLocaleString()} cycle units left${data.quote.sell!==undefined?` / sell ${cash(data.quote.sell)}`:''}`;
            row.fill.style.width=`${Math.min(100,data.used/Math.max(1,data.categoryCapacity)*100)}%`;});
        expandCategories.textContent=showAll?'Show active departments':`All ${departments.length} departments`;
        const a=report.accounts;finances.replaceChildren(make('strong','',`Net delivered ${cash(a.net??0)}`),make('small','',`Revenue ${cash(a.gross??0)} / freight ${cash(a.freight??0)} / operations ${cash(a.operating??0)} / imports ${cash(a.imports??0)}`),make('small','',`${report.imports.reduce((s,b)=>s+b.quantity,0).toFixed(1)} products inbound / purchasing capacity ${Math.floor(report.categories[0].purchasingCapacity).toLocaleString()} units/cycle`));
        if(report.imports.length){const cargo=[...new Map(report.imports.map(b=>[b.productId,b])).values()];finances.append(make('small','',`Inbound goods: ${cargo.slice(0,4).map(b=>productName(b.productId)).join(', ')}${cargo.length>4?` +${cargo.length-4} more`:''}`));}
        const key=JSON.stringify(report.suppliers.filter(a=>showAll||active.has(a.department)).map(({window,shipped,...settings})=>settings));
        if(key!==supplierKey){supplierKey=key;supplierViews=[];list.replaceChildren();
            if(!report.suppliers.length)list.append(make('p','network-muted','No supplier assigned. Add a standing instruction below.'));
            for(const assignment of report.suppliers.filter(a=>showAll||active.has(a.department))){
                const card=make('article','market-supplier'),heading=make('strong','',`${network.node(assignment.factoryId).name} / ${assignment.productId?productName(assignment.productId):departments.find(d=>d.type===assignment.department).name}`);
                const details=make('small','',`${assignment.mode==='fixed'?`Up to ${assignment.unitsPerMinute}/min`:assignment.mode==='excess'?'Excess inventory':`Up to ${Math.round(assignment.allocation*100)}% output`} / priority ${assignment.priority}`);
                const routeQuote=make('small');supplierViews.push({assignment,element:routeQuote});
                const controls=make('div'),change=make('button','','Edit'),remove=make('button','','Remove');change.type=remove.type='button';change.addEventListener('click',()=>edit(assignment));remove.addEventListener('click',()=>{network.removeAssignment(assignment.id);onChanged();refresh();notify('Supplier removed. Existing shipments complete at their locked prices.');});controls.append(change,remove);card.append(heading,details,routeQuote,controls);list.append(card);
            }
        }
        for(const view of supplierViews){const a=view.assignment,q=network.shipmentQuote(a.factoryId,marketId,a.department,a.productId);view.element.textContent=q.available?`Net ${cash(q.net)}/unit / freight ${cash(q.shipping)} / capacity ${q.capacity.toFixed(1)}/s`:q.reason;}
        updateEstimate();
    }
    factory.addEventListener('change',()=>{updateProducts();updateEstimate();});category.addEventListener('change',()=>{updateProducts();updateEstimate();});
    for(const field of [product,mode,allocation,quantity,priority,minimum])field.addEventListener('change',updateEstimate);
    apply.addEventListener('click',()=>{if(!network.assignSupplier({factoryId:factory.value,marketId,department:category.value,productId:product.value||null,mode:mode.value,priority:Number(priority.value),allocation:Number(allocation.value)/100,unitsPerMinute:Number(quantity.value),minProfit:Number(minimum.value)}))return;if(editingId){const nextId=`${factory.value}|${marketId}|${category.value}|${product.value||'*'}`;if(editingId!==nextId)network.removeAssignment(editingId);}editingId=null;apply.textContent='Save supplier assignment';onChanged();refresh();notify('Standing supplier saved. Existing routes carry the selected goods automatically.');});
    factory.parentElement.hidden=factories.length===1;
    updateProducts();refresh();return{update:refresh};
}
