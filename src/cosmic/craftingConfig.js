// Build 5 cash formulas are unchanged. Verdara teaches crafting; other planets
// use their own discovered products as materials over the same level range.
export const CRAFTING={version:1,unlockLevel:500,planet:'venus',department:'fruit',
    maximumInventory:1e30,maximumValue:1e290,maxQueue:20,maxBatch:1000,repeatBatchLimit:2,
    bands:[
        {from:501,to:600,materials:[{id:'product:fruit:apple',quantity:3}]},
        {from:601,to:675,materials:[{id:'crafted:pressed-apple-juice',quantity:2}]},
        {from:676,to:750,materials:[{id:'crafted:strawberry-puree',quantity:2}]},
        {from:751,to:825,materials:[{id:'crafted:berry-compote-pilot',quantity:3}]},
        {from:826,to:900,materials:[{id:'crafted:orchard-smoothie',quantity:3}]},
        {from:901,to:950,materials:[{id:'crafted:mixed-fruit-juice',quantity:3}]},
        {from:951,to:975,materials:[{id:'crafted:glazed-fruit-mix',quantity:4}]},
        {from:976,to:1000,materials:[{id:'crafted:corporate-fruit-crate',quantity:4}]}
    ],
    // Catalog indexes resolve to stable product IDs in planetMaterialCosts.js.
    otherPlanetBands:[
        {from:501,to:600,products:[{index:0,quantity:3}]},
        {from:601,to:675,products:[{index:1,quantity:3}]},
        {from:676,to:750,products:[{index:2,quantity:3}]},
        {from:751,to:825,products:[{index:0,quantity:2},{index:3,quantity:2}]},
        {from:826,to:900,products:[{index:1,quantity:2},{index:4,quantity:2}]},
        {from:901,to:950,products:[{index:2,quantity:2},{index:3,quantity:2}]},
        {from:951,to:975,products:[{index:0,quantity:2},{index:4,quantity:3}]},
        {from:976,to:1000,products:[{index:0,quantity:2},{index:1,quantity:2},{index:4,quantity:2}]}
    ]
};
