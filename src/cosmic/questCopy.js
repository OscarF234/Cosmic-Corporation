import {planetById} from './data.js';
import {MATERIALS} from './craftingRecipes.js';
import {goalProgress} from './goalProgress.js';

// Presentation only: keep the underlying goal, completion and navigation intact.
export function questCopy(goal){
    const planet=planetById[goal.planetId]?.name,material=MATERIALS[goal.materialId]?.name;
    let title=goal.text,instructions=goal.detail??'Click to open this objective.';
    switch(goal.kind){
        case 'value': {
            title=`Upgrade ${planet} to level ${goal.targetLevel}`;
            const prefix=`Lv ${goal.targetLevel} · `;
            const benefit=goal.detail?.startsWith(prefix)?goal.detail.slice(prefix.length).replace(/\. Use Product Level\.$/,''):'';
            instructions=`${planet} → Product Level → Upgrade to Lv ${goal.targetLevel}.${benefit?` ${benefit}.`:''}`;
            break;
        }
        case 'assign':
            title=`Deliver ${planet}'s products to Earth`;
            instructions=goal.route?`Fleet → My ships → ship #${goal.shipId}. Confirm the prepared ${planet} → Earth export job.`
                :`Ship #${goal.shipId} is already queued. ${instructions}`;
            break;
        case 'buy-ship':
            title=`Expand ${planet}'s export fleet`;
            instructions=`${goal.text}. Fleet → Buy ships → Purchase, then assign the ship to ${planet} → Earth.`;
            break;
        case 'ship-upgrade':
            title=`Increase ship #${goal.shipId}'s cargo hold and speed`;
            instructions=`Fleet → My ships → ship #${goal.shipId} → Upgrade to Lv 2.`;
            break;
        case 'packaging':
            title=`Increase ${planet}'s production and shipping`;
            instructions=`${planet} → Production & Packing → Upgrade to milestone ${goal.targetLevel}.`;
            break;
        case 'retain':
            title=`Stockpile ${material}`;
            instructions=`Inventory → ${material} → turn Auto-sell off. Delivered items will stay in inventory.`;
            break;
        case 'select-product': {
            const resume=goal.id?.startsWith('resume:');
            title=resume?`Restore ${planet}'s export income`:`Build your ${material} stockpile`;
            instructions=`${planet} → select ${material} in the product row.${resume?'':' Turn Auto-sell off in Inventory to keep its deliveries.'}`;
            break;
        }
        case 'inventory':
            instructions=`Collect ${Math.ceil(goal.total)} × ${material} at Earth. Produce it on ${planet} with Auto-sell off; stock counts when cargo reaches Earth.`;
            break;
        case 'craft':
            instructions=`Craft → ${material}. ${instructions}`;
            break;
        case 'queue-help':
            title=`Resume ${material??MATERIALS[goal.recipeId]?.name??'queued'} crafting`;
            instructions='Craft → Craft Queue → review missing ingredients. Supply them, or cancel the waiting job and queue a smaller batch.';
            break;
        case 'research':
            title=goal.text.replace(/^Research /,'Unlock ');
            break;
        case 'review':
            title='Grow your corporation';
            break;
    }
    return {title,instructions};
}

// The main target stays visible while its current prerequisite lives in Details.
export function questGuide(simulation,action=simulation.nextGoal()) {
    const goal=goalProgress(simulation,action.objective??action),copy=questCopy(goal);
    const instructions=action.objective?[questCopy(action).instructions,copy.instructions]:[copy.instructions];
    const steps=[...new Set(instructions.filter(Boolean))];
    const screen=({fleet:'Fleet',research:'Research',inventory:'Inventory',queue:'Craft Queue',craft:'Craft',production:'Production'})[action.screen];
    return {goal,title:copy.title,steps,action,
        actionLabel:`Open ${screen??planetById[action.planetId]?.name??'Fleet'}`};
}
