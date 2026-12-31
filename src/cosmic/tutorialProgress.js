import {planets,departmentById} from './data.js';
import {CRAFTING} from './craftingConfig.js';
import {retailUnlocked} from './retailRules.js';

const home=s=>s.planets.venus.departments.fruit.value;
const feature=(id,title,text,target,available)=>({id,title,text,target,available});
export const TUTORIALS=[
    feature('welcome','Your corporation','Planets manufacture products. Cargo ships carry them to Earth. Money is earned when goods are sold, not when they are made. Select a planet to manage it.','#planet-panel',()=>true),
    feature('products','Product levels','Product levels increase sale value and advance your next discovery. The progress bar shows the next product and its multiplier.','[data-upgrade="value"]',s=>home(s)>1),
    feature('discovery','New products','Discoveries permanently improve this department’s earning potential. The large illustration shows the current product; open the collection to inspect discoveries.','.product-hero',s=>home(s)>=departmentById.fruit.catalog[1].unlockLevel),
    feature('deliveries','Actual deliveries','Only delivered sales add cash. Goods may instead be held in inventory. The income readout measures actual receipts, not a promise of future revenue.','#income',s=>s.stats.delivered>0),
    feature('fleet','Your global fleet','Buy ships in Shipyard and assign them to a route. You can queue a new route while travelling: the ship finishes its round trip before switching. A five-minute cooldown applies when assignments take effect.','#fleet-open',s=>home(s)>=100||s.logistics.ships.length>1),
    feature('expansion','Another production world','Each established planet produces independently. New planets need an allocated ship; they do not receive a free fleet. Select this world to see its products and upgrades.','planet',s=>planets.filter(p=>s.planets[p.id].owned).length>1),
    feature('inventory','Store or sell','Inventory holds delivered goods and crafted products. Store ingredients you want to use; automatically sold goods generate money instead of remaining here.','#inventory-open',s=>s.crafting.unlocked),
    feature('crafting','Craft useful products','Choose a recipe, supply its ingredients, then craft. Jobs produce their output over time. Components can pay for upgrades, equipment, ships, research and optional planetary demands.','#craft-open',s=>s.crafting.unlocked),
    feature('research','Research branches','Research unlocks recipes, faster crafting and additional stations. Check prerequisites and ingredient costs before purchasing. Research is an investment, not a reset.','#research-open',s=>home(s)>=CRAFTING.unlockLevel),
    feature('demands','Optional planetary demands','Fleet → Planetary Demands shows current requests, upcoming resources and rewards. Supply real resources for a timed bonus. Missing a request never stops normal production.','.planet-network-summary',s=>s.crafting.unlocked),
    feature('split','Split production','Production can now be divided among discovered products on this planet. Use the product selector to set shares, keeping older ingredients in production.','.product-hero',s=>planets.some(p=>s.workshop.canSplit(p.id))),
    feature('retail','Retail destinations','Retail destinations are available in Inventory / Distribution. Allocate stocked goods and keep ingredient reserves so retail and crafting can work together.','#inventory-open',s=>retailUnlocked(s)),
    feature('equipment','Specialized shipping','Tankers, cold-chain freighters and heavy haulers have different holds and speeds. Inspect compatibility and refit equipment in Fleet before assigning a supply route.','#fleet-open',s=>s.logistics.ships.some(ship=>ship.type!=='courier')),
    feature('curvature','CURVATURE PROPULSION','Curvature-capable ships can serve distant worlds. Buy a curvature freighter or refit a docked ship with the required components. Your existing corporation is retained.','#fleet-open',s=>s.workshop.researchComplete('network-curvature'))
];

export const createTutorialProgress=(seen=[])=>({version:1,enabled:true,seen:[...seen]});
export const availableTutorials=sim=>TUTORIALS.filter(step=>step.available(sim));
export const pendingTutorials=sim=>sim.tutorial.enabled?availableTutorials(sim).filter(step=>!sim.tutorial.seen.includes(step.id)):[];
export function validateTutorialProgress(state){
    return state===undefined||!!state&&state.version===1&&typeof state.enabled==='boolean'
        &&Array.isArray(state.seen)&&state.seen.length<=128&&new Set(state.seen).size===state.seen.length
        &&state.seen.every(id=>typeof id==='string'&&/^[a-z0-9:-]{1,100}$/.test(id));
}

// Screen coordinates only; this never changes a camera or the simulation.
export function tutorialPlacement(target,width,height,cardWidth=340,cardHeight=220){
    const pad=14,gap=42,clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
    const w=Math.min(cardWidth,width-pad*2),h=Math.min(cardHeight,height-pad*2);
    const center={x:clamp(target.x+target.width/2,pad,width-pad),y:clamp(target.y+target.height/2,pad,height-pad)};
    const x=clamp(center.x-w/2,pad,width-w-pad);
    const above=target.y>=h+gap+pad;
    const y=clamp(above?target.y-h-gap:target.y+target.height+gap,pad,height-h-pad);
    const start={x:clamp(center.x,x+16,x+w-16),y:above?y+h:y};
    const end={x:center.x,y:above?clamp(target.y-5,pad,height-pad):clamp(target.y+target.height+5,pad,height-pad)};
    return {x,y,width:w,arrow:{x:start.x,y:start.y,length:Math.hypot(end.x-start.x,end.y-start.y),angle:Math.atan2(end.y-start.y,end.x-start.x)}};
}
