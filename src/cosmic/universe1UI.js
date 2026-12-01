import {planetById} from './data.js';
import {UNIVERSE1 as U} from './universe1Config.js';
import {planetPortrait} from './planetArt.js';
import {mapPlanetRevealed} from './mapProgression.js';
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
export function createUniverse1UI(host,simulation,{onChange=()=>{},onSelect=()=>{}}={}){
    const root=el('div','earth-market universe-one'),summary=el('p','earth-summary'),grid=el('div','hidden-world-grid'),hooks=[];
    root.append(summary,el('p','earth-help','Corporate Tokens from Earth orders purchase permanent hidden-world charters. Unlock worlds in order; develop all 50 products and reach the actual level cap to complete each world.'),grid);host.append(root);
    for(const definition of U.hidden){
        const world=planetById[definition.id],card=el('article','hidden-world-card');card.dataset.hiddenWorld=world.id;
        const heading=el('div','earth-recipe-heading'),image=el('img','hidden-world-portrait');image.src=planetPortrait(world);image.alt=`${world.name} silhouette`;
        const identity=el('div');identity.append(el('h3','',world.name),el('small','',world.title));heading.append(image,identity);
        const price=el('strong','hidden-world-price'),requirements=el('ul','hidden-world-requirements'),progress=el('p'),button=el('button');button.type='button';
        button.addEventListener('click',()=>{if(!simulation.planets[world.id].owned){if(!simulation.buyPlanet(world.id))return;onChange();}onSelect(world.id);});
        card.append(heading,price,requirements,progress,button);grid.append(card);
        hooks.push(()=>{
            const offer=simulation.planetOffer(world.id),p=simulation.universe1Progress().worlds.find(p=>p.id===world.id);
            image.classList.toggle('is-mystery',!p.unlocked);image.alt=p.unlocked?world.name:`${world.name} silhouette`;
            price.textContent=p.chartered?'Permanent charter secured':`${offer.tokenBalance.toLocaleString()} / ${definition.tokens.toLocaleString()} Corporate Tokens`;
            const text=offer.needs.map(n=>n.label).join('|');if(requirements.dataset.signature!==text){requirements.dataset.signature=text;requirements.replaceChildren(...offer.needs.map(n=>el('li','',n.label)));}
            progress.textContent=p.lifetimeComplete?`Completed! ${p.discovered} / 50 current products - Level ${p.level} / ${p.maxLevel}`:p.unlocked?`${p.discovered} / 50 products - Level ${p.level} / ${p.maxLevel}`:'50 products await discovery. Products remain hidden until explored.';
            button.textContent=p.unlocked?'Visit planet':p.chartered?'Re-establish planet':`Unlock - ${definition.tokens} Corporate Tokens`;
            button.disabled=p.unlocked?!mapPlanetRevealed(simulation,world.id):!offer.canBuy;
        });
    }
    function refresh(){const p=simulation.universe1Progress();summary.textContent=`${simulation.manufacturing.tokens.toLocaleString()} Corporate Tokens - Hidden planets completed ${p.completed} / ${p.total}${p.complete?' - UNIVERSE 1 COMPLETE':''}`;hooks.forEach(fn=>fn());}
    refresh();return {refresh,destroy:()=>root.remove()};
}
