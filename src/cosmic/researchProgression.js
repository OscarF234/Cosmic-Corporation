// Product branches share a starting workshop, then open related industries.
// Entries are department IDs, in their research expansion order.
export const RESEARCH_BRANCHES = [
    {id:'food',name:'Food & Drink',anchor:'recipe-tropical',departments:['bakery','meat','snack','beverage','frost','vegetable','pet']},
    {id:'lifestyle',name:'Everyday Goods',anchor:'recipe-smoothie',departments:['clothing','footwear','toy','plant','cosmetic','furniture','media','collectible','outdoor']},
    {id:'industry',name:'Industry',anchor:'recipe-compote',departments:['kitchen','gaming','electronic','mineral','jewelry','vehicle','robotic','alchemy']},
    {id:'frontier',name:'Frontier',anchor:'recipe-botanical-cleaner',departments:['arcane','aerospace','alien','chrono','oddity']}
];
export const RESEARCH_PREREQUISITES = {
    'recipe-puree':['recipe-pressed-apple-juice'],
    'recipe-smoothie':['recipe-puree'],
    'recipe-tropical':['recipe-smoothie','recipe-compote'],
    'recipe-preserve':['recipe-compote'],
    'craft-speed-1':['recipe-pressed-apple-juice'],
    'craft-station-2':['recipe-pressed-apple-juice'],
    'network-agriculture':['recipe-pressed-apple-juice'],
    'network-cooling':['recipe-pressed-apple-juice'],
    'network-thermal':['recipe-pressed-apple-juice']
};
export const RESEARCH_PACING={treeVersion:2,costFactor:1.1,craftDurationFactor:1.12};
