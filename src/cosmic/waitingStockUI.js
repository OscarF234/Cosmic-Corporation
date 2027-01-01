import {planetById,departmentById} from './data.js';
import {productArt,isProductArtPending} from './productArt.js';
import {formatNumber} from '../game/ui/formatNumber.js';

const node=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const quantity=n=>n<.01?'<0.01':n<1000?n.toLocaleString('en-US',{maximumFractionDigits:2}):formatNumber(n);

// Read the planet's waiting lots only. Ships and Earth inventory have separate
// owners; showing a backlog must never transfer, revalue or sell those goods.
export function createWaitingStock(host,simulation,{planetId,compact=false,limit=Infinity,sortByQuantity=false}){
    const root=node('section','waiting-stock'),heading=node('h3','','Waiting to ship'),list=node('div','waiting-stock-list'),empty=node('p','waiting-stock-empty','No goods waiting');
    root.setAttribute('aria-label',`${planetById[planetId].name} products waiting to ship`);
    if(compact){root.className+=' waiting-stock-compact';heading.textContent='Top stock';}
    list.setAttribute('role','list');list.setAttribute('aria-label','Waiting products');list.tabIndex=0;
    root.append(heading,list,empty);host.append(root);
    const rows=new Map();let order='';
    function refresh(){
        let stock=new Map();
        for(const [department,d]of Object.entries(simulation.planets[planetId].departments)){
            for(const lot of d.stock){
                if(!Number.isFinite(lot.quantity)||lot.quantity<=0)continue;
                const key=`${department}:${lot.productId}`,product=departmentById[department]?.catalog.find(p=>p.id===lot.productId);
                if(!product)continue;
                const entry=stock.get(key)??{product,quantity:0};entry.quantity+=lot.quantity;stock.set(key,entry);
            }
        }
        if(sortByQuantity)stock=new Map([...stock].sort((a,b)=>b[1].quantity-a[1].quantity));
        stock=new Map([...stock].slice(0,limit));
        for(const [key,row]of rows)if(!stock.has(key)){row.root.remove();rows.delete(key);}
        for(const [key,entry]of stock){
            let row=rows.get(key);
            if(!row){
                const item=node('div','waiting-stock-item'),image=node('img'),name=node('span','waiting-stock-name',entry.product.name),amount=node('strong','waiting-stock-quantity');
                item.dataset.waitingProduct=key;item.setAttribute('role','listitem');
                if(!isProductArtPending(entry.product))image.src=productArt(entry.product);else image.hidden=true;
                image.alt='';image.decoding='async';image.draggable=false;
                item.append(image,name,amount);list.append(item);row={root:item,amount};rows.set(key,row);
            }
            row.amount.textContent=quantity(entry.quantity);
            row.root.title=`${entry.product.name}: ${entry.quantity.toLocaleString('en-US',{maximumFractionDigits:6})} units waiting to ship`;
        }
        const nextOrder=[...stock.keys()].join('|');
        if(order!==nextOrder){const top=list.scrollTop;list.replaceChildren(...[...stock.keys()].map(key=>rows.get(key).root));list.scrollTop=top;order=nextOrder;}
        empty.hidden=stock.size>0;list.hidden=stock.size===0;
    }
    refresh();return {refresh,destroy:()=>root.remove()};
}
