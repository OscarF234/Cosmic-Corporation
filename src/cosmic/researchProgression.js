// Product branches share a starting workshop, then open related industries.
// Entries are department IDs, in their research expansion order.
export const RESEARCH_BRANCHES = [
    {id:'food',name:'Food & Drink',anchor:'recipe-pressed-apple-juice',departments:['bakery','meat','snack','beverage','frost','vegetable','pet']},
    {id:'lifestyle',name:'Everyday Goods',anchor:'recipe-pressed-apple-juice',departments:['clothing','footwear','toy','plant','cosmetic','furniture','media','collectible','outdoor']},
    {id:'industry',name:'Industry',anchor:'recipe-pressed-apple-juice',departments:['kitchen','gaming','electronic','mineral','jewelry','vehicle','robotic','alchemy']},
    {id:'frontier',name:'Frontier',anchor:'recipe-pressed-apple-juice',departments:['arcane','aerospace','alien','chrono','oddity']}
];
export const RESEARCH_PREREQUISITES = {
    'recipe-puree':['recipe-pressed-apple-juice'],
    'recipe-smoothie':['recipe-pressed-apple-juice'],
    'recipe-tropical':['recipe-pressed-apple-juice'],
    'recipe-preserve':['recipe-puree'],
    'craft-speed-1':['recipe-pressed-apple-juice'],
    'craft-station-2':['recipe-pressed-apple-juice'],
    'network-agriculture':['recipe-pressed-apple-juice'],
    'network-cooling':['recipe-pressed-apple-juice'],
    'network-thermal':['recipe-pressed-apple-juice']
};
export const RESEARCH_PACING={treeVersion:2,costFactor:1.1,craftDurationFactor:1.12,prerequisiteCostFactor:1.1};
