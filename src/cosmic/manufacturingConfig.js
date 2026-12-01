// Optional economy. No parameter here changes baseline planetary production.
export const MANUFACTURING = {
    version: 1, unlockLevel: 500, maxQueue: 30, maxBatch: 100, maxInventory: 1e30,
    maximumValue: 1e290, craftedValueGain: 1.15,
    planning: {maximumCapacityPercent:25,collectionSeconds:60},
    market: { interval: 1800, slots: 3, quantities: [3, 5, 8],
        rewardSecondsMin: 90, rewardSecondsMax: 600, planningReward: .8,
        ingredientReward: 1.5, starterTokens: 3, tokens: [3, 5, 8],
        rewardTypes: {
            supply:{name:'Supply contract',cash:1,tokens:1},
            wholesale:{name:'Wholesale cash contract',cash:2,tokens:0},
            commission:{name:'Corporate Token commission',cash:0,tokens:3}
        } },
    achievements: [{id:'first-craft', crafted:1, tokens:2}, {id:'workshop-25',crafted:25,tokens:5},
        {id:'workshop-250',crafted:250,tokens:12}, {id:'orders-10',orders:10,tokens:10}],
    automation: [
        {id:'repeat',name:'Production manager',cost:6,description:'Repeat a recipe while ingredients are available. Repeats yield to your queued jobs.'},
        {id:'workshop',name:'Second workshop',cost:12,description:'Run two crafting jobs independently.'},
        {id:'planner',name:'Supply manager',cost:15,description:'Switch between needed ingredients automatically, one product per planet. Includes intermediate recipes.'},
        {id:'orders',name:'Market manager',cost:18,description:'Automatically fulfill stocked orders. Reserved goods remain protected.'}
    ]
};
