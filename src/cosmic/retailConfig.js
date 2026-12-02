// Retail is optional. Only complete baskets receive these premiums.
export const RETAIL={version:1,unlockPlanetOrder:4,bufferBaskets:5,maxBufferBaskets:30,
 capacity:[1,2,4,7],paybackMinutes:[20,45,90,180],craftEffortSecondsPerUnit:30};
const raw=(label,department,quantity=1)=>({label,...(Array.isArray(department)?{departments:department}:{department}),quantity,kind:'raw'});
const craft=(label,ids,quantity=1)=>({label,ids:ids.map(id=>`crafted:${id}`),quantity,kind:'crafted'});
const shop=(id,name,theme,multiplier,cycleSeconds,slots)=>({id,name,theme,multiplier,cycleSeconds,slots});
export const RETAILERS=[
 shop('outfit-boutique','Outfit Boutique','Everyday clothing and footwear',1.5,6,[raw('Clothing','clothing'),raw('Footwear','footwear')]),
 shop('lunch-counter','Lunch Counter','Fresh lunches from three worlds',1.6,8,[raw('Fruit','fruit'),raw('Bakery','bakery'),raw('Meat','meat')]),
 shop('produce-market','Premium Produce Market','A varied orchard selection',1.9,10,[raw('First fruit','fruit',3),raw('Different fruit','fruit'),raw('Bakery','bakery')]),
 shop('convenience-store','Convenience Store','Snacks, drinks and baked goods',1.75,8,[raw('Snacks','snack'),raw('Beverages','beverage',2),raw('Bakery','bakery')]),
 shop('family-grocery','Family Grocery Store','Daily household groceries',1.6,6,[raw('Fruit','fruit'),raw('Vegetables','vegetable',3),raw('Bakery','bakery')]),
 shop('dessert-cafe','Dessert Cafe','Fruit, refreshments and crafted desserts',2.2,15,[raw('Fruit','fruit'),raw('Beverages','beverage'),craft('Crafted dessert',['berry-ice-pops','cookie-sundae-kit','berry-breakfast-box','orchard-pastry-hamper'])]),
 shop('gourmet-restaurant','Gourmet Restaurant','Meat and vegetables with a prepared entree',2.5,20,[raw('Meat','meat'),raw('Vegetables','vegetable'),craft('Prepared entree',['frontier-meal-box','harvest-lunch-box','harvest-feast-hamper'])]),
 shop('home-market','Home Essentials Market','Furniture, plants and kitchenware',1.65,18,[raw('Furniture','furniture'),raw('Plants','plant'),raw('Kitchenware','kitchen',2)]),
 shop('tech-outlet','Connected Living Outlet','Electronics, games and assembled technology',2.35,20,[raw('Electronics','electronic',5),raw('Gaming','gaming'),craft('Technology bundle',['connected-desk-kit','portable-media-station','home-entertainment-hub'])]),
 shop('luxury-dining','Luxury Dining','Complete dining with an entree and refreshments',2.8,30,[raw('Meat','meat'),raw('Vegetables','vegetable'),craft('Crafted entree',['frontier-meal-box','harvest-feast-hamper']),craft('Crafted drink or dessert',['refreshment-crate','picnic-drinks-hamper','frozen-party-buffet','orchard-pastry-hamper'])]),
 shop('explorer-outfitters','Explorer Outfitters','Vehicles, equipment and expedition supplies',2.65,40,[raw('Outdoor equipment','outdoor'),raw('Vehicles','vehicle'),craft('Expedition supplies',['expedition-camp-bundle','expedition-motor-pool','exploration-robot-network'])]),
 shop('interstellar-luxury','Interstellar Luxury Retail','Exotic curiosities and advanced interplanetary assemblies',3,60,[raw('Exotic merchandise',['alien','chrono','oddity'],3),craft('Space expedition',['deep-space-expedition-kit']),craft('Alien habitat',['xeno-ecology-habitat']),craft('Jewelry display',['jewelers-display-suite'])]),
 shop('curiosity-gallery','Cosmic Curiosity Gallery','Anomalies, timepieces and assembled exhibits',2.9,45,[raw('Curiosities','oddity',3),raw('Timepieces','chrono'),craft('Curated exhibit',['anomaly-research-exhibit']),craft('Time observatory',['orbital-time-observatory'])])
];
export const RETAILER_BY_ID=Object.fromEntries(RETAILERS.map(r=>[r.id,r]));
for(const r of RETAILERS){
 if(r.multiplier<1.5||r.multiplier>3||r.multiplier>=2&&!r.slots.some(s=>s.kind==='crafted'))throw Error(`Invalid retail multiplier: ${r.id}`);
 if(!Number.isSafeInteger(r.cycleSeconds)||r.cycleSeconds<1||r.slots.length<2||!r.slots.every(s=>Number.isSafeInteger(s.quantity)&&s.quantity>0))throw Error(`Invalid retail basket: ${r.id}`);
}
