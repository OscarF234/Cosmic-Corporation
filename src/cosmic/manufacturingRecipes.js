import {departments, catalogWorlds} from './data.js';

// Recipes reference stable catalog IDs, independent of display names. Missing
// real ingredients fail immediately instead of creating phantom goods.
export const RAW_PRODUCTS = Object.fromEntries(departments.flatMap(d=>d.catalog.map(p=>{
    const id=`product:${d.type}:${p.id}`;
    return [id,{...p,id,productId:p.id,department:d.type,planetId:catalogWorlds.find(w=>w.department===d.type).id,kind:'product'}];
})));
const p=(department,productId,quantity=1)=>{
    const id=`product:${department}:${productId}`;
    if(!Object.hasOwn(RAW_PRODUCTS,id))throw new Error(`Unknown manufacturing ingredient: ${id}`);
    return {id,quantity};
};
const c=(id,quantity=1)=>({id:`crafted:${id}`,quantity});
const r=(id,name,group,seconds,ingredients)=>({id:`crafted:${id}`,name,group,seconds,ingredients});

export const RECIPES = [
    r('orchard-salad','Orchard Fruit Salad','Foods & desserts',20,[p('fruit','apple',2),p('fruit','banana')]),
    r('berry-compote','Mixed Berry Compote','Foods & desserts',35,[p('fruit','strawberry',2),p('fruit','blueberry',2)]),
    r('tropical-salad','Tropical Fruit Salad','Foods & desserts',40,[p('fruit','pineapple'),p('fruit','mango'),p('fruit','watermelon',2)]),
    r('orchard-party','Orchard Party Platter','Foods & desserts',90,[c('orchard-salad',2),c('berry-compote'),p('fruit','grape',2)]),
    r('fruit-toast','Fruit Breakfast Toast','Foods & desserts',45,[p('bakery','white-bread',2),c('berry-compote')]),
    r('banana-croissant','Banana Croissant','Foods & desserts',60,[p('bakery','croissant'),p('fruit','banana',2)]),
    r('peach-danish','Peach-Topped Danish','Foods & desserts',70,[p('bakery','danish-pastry'),p('fruit','peach',2)]),
    r('apple-pie-box','Apple Pie Gift Box','Foods & desserts',120,[p('bakery','apple-pie'),c('berry-compote'),p('fruit','apple',3)]),
    r('sandwich','Chicken Picnic Sandwich','Foods & desserts',80,[p('bakery','white-bread',2),p('meat','chicken-breast')]),
    r('picnic','Family Picnic Hamper','Foods & desserts',180,[c('sandwich',2),c('orchard-salad',2),p('snack','potato-chips')]),
    r('chocolate-banana','Chocolate Banana Bites','Foods & desserts',60,[p('fruit','banana',2),p('snack','chocolate-bar')]),
    r('berry-sundae','Berry Compote Sundae','Foods & desserts',90,[c('berry-compote'),p('frost','vanilla-ice-cream',2)]),
    r('icecream-sandwich-box','Cookie Ice Cream Sandwich Box','Foods & desserts',110,[p('bakery','chocolate-chip-cookie',2),p('frost','vanilla-ice-cream')]),
    r('banana-split','Deluxe Banana Split','Foods & desserts',150,[p('fruit','banana'),c('berry-sundae'),p('snack','chocolate-bar')]),
    r('dessert-tower','Celebration Dessert Tower','Foods & desserts',300,[c('banana-split',2),c('icecream-sandwich-box',2),p('bakery','macaron',3)]),
    r('garden-soup','Garden Vegetable Soup','Foods & desserts',100,[p('vegetable','vegetable-carrot',2),p('vegetable','vegetable-potato',2),p('vegetable','vegetable-tomato')]),
    r('garden-feast','Garden Harvest Feast','Foods & desserts',240,[c('garden-soup',2),p('bakery','dinner-roll',3),p('vegetable','vegetable-sweet-corn',2)]),
    r('fruit-water','Orchard Infused Water','Beverages',45,[p('beverage','bottled-water',2),p('fruit','orange'),p('fruit','strawberry')]),
    r('mango-lassi','Mango Lassi','Beverages',75,[p('fruit','mango',2),p('beverage','milk')]),
    r('mocha','Chocolate Mocha','Beverages',90,[p('beverage','espresso'),p('beverage','milk'),p('snack','chocolate-bar')]),
    r('fruit-float','Strawberry Watermelon Float','Beverages',100,[p('fruit','strawberry'),p('fruit','watermelon'),p('frost','vanilla-ice-cream'),p('beverage','sparkling-water')]),
    r('coffee-service','Café Tasting Service','Beverages',240,[c('mocha',2),p('bakery','croissant',2),p('kitchen','kitchen-japanese-tea-set')]),
    r('weekend-outfit','Weekend Outfit','Clothing & accessories',120,[p('clothing','plain-t-shirt'),p('clothing','denim-jeans'),p('footwear','canvas-sneakers')]),
    r('trail-outfit','Trail Expedition Outfit','Clothing & accessories',180,[p('clothing','flannel-shirt'),p('footwear','hiking-boots'),p('outdoor','outdoor-backpack')]),
    r('gala-outfit','Gala Evening Ensemble','Clothing & accessories',300,[p('clothing','evening-gown'),p('footwear','dress-shoes'),p('jewelry','jewelry-pearl-necklace')]),
    r('gem-brooch','Amethyst Accent Brooch','Clothing & accessories',180,[p('jewelry','jewelry-gemstone-brooch'),p('mineral','mineral-amethyst-cluster',2)]),
    r('rose-care','Rose Care Gift Set','Home & garden',120,[p('cosmetic','cosmetic-hand-cream'),p('cosmetic','cosmetic-bath-bomb'),p('plant','plant-rose',3)]),
    r('reading-corner','Cozy Reading Corner','Home & garden',180,[p('furniture','furniture-bookshelf'),p('furniture','furniture-desk-lamp'),p('media','media-paperback-novel',3)]),
    r('breakfast-nook','Breakfast Nook','Home & garden',240,[p('furniture','furniture-dining-table'),p('furniture','furniture-dining-chair',2),p('kitchen','kitchen-toaster')]),
    r('terrarium','Amethyst Terrarium','Home & garden',210,[p('plant','plant-glass-terrarium'),p('plant','plant-bioluminescent-moss'),p('mineral','mineral-amethyst-cluster')]),
    r('garden-retreat','Indoor Garden Retreat','Home & garden',480,[c('terrarium',2),p('furniture','furniture-hanging-chair'),p('plant','plant-bonsai-tree')]),
    r('studio','Creator Studio','Electronics',300,[p('electronic','electronic-laptop'),p('electronic','electronic-digital-camera'),p('electronic','electronic-usb-flash-drive',2)]),
    r('gaming-station','Complete Gaming Station','Electronics',360,[p('electronic','electronic-desktop-computer'),p('gaming','gaming-game-controller'),p('gaming','gaming-gaming-keyboard'),p('furniture','furniture-ergonomic-gaming-chair')]),
    r('smart-home','Connected Home Kit','Electronics',300,[p('electronic','electronic-smart-home-hub'),p('electronic','electronic-smartphone'),p('furniture','furniture-desk-lamp',2)]),
    r('robot-starter','Robotics Learning Kit','Robotics',240,[p('robotic','robotic-toy-robotic-arm'),p('robotic','robotic-line-following-robot'),p('electronic','electronic-tablet')]),
    r('pet-robot','Robot Companion Bundle','Robotics',360,[p('robotic','robotic-robot-dog'),p('pet','pet-smart-collar'),p('electronic','electronic-power-bank',2)]),
    r('warehouse','Automated Warehouse Cell','Robotics',600,[p('robotic','robotic-warehouse-sorting-robot',2),p('robotic','robotic-autonomous-forklift'),p('electronic','electronic-home-server')]),
    r('smart-workshop','Connected Robot Workshop','Robotics',900,[c('robot-starter',2),c('warehouse'),p('electronic','electronic-3d-printer')]),
    r('field-lab','Mobile Field Laboratory','Advanced technology',480,[c('studio'),p('outdoor','outdoor-solar-camping-kit'),p('alchemy','alchemy-crystal-growth-solution')]),
    r('crystal-drive','Prismatic Data Array','Advanced technology',600,[p('electronic','electronic-crystal-data-drive',2),p('mineral','mineral-quartz-pebble',4),p('electronic','electronic-photonic-processor')]),
    r('quantum-node','Quantum Network Node','Advanced technology',900,[p('electronic','electronic-quantum-circuit-board',2),c('crystal-drive'),p('electronic','electronic-quantum-entanglement-router')]),
    r('repair-swarm','Autonomous Repair Swarm','Advanced technology',1200,[p('robotic','robotic-nanobot-colony',2),c('quantum-node'),p('electronic','electronic-micro-fusion-battery')]),
    r('lunar-survey','Lunar Survey Package','Aerospace',600,[p('aerospace','aerospace-lunar-rover'),p('aerospace','aerospace-space-probe'),p('outdoor','outdoor-compass',2)]),
    r('orbital-observatory','Orbital Observatory Package','Aerospace',900,[p('aerospace','aerospace-orbital-telescope'),p('aerospace','aerospace-communication-satellite'),c('crystal-drive')]),
    r('colony-supply','Colony Supply Mission','Aerospace',1200,[p('aerospace','aerospace-cargo-shuttle'),c('garden-feast',3),c('warehouse')]),
    r('deep-space-lab','Deep Space Research Laboratory','Aerospace',1800,[c('field-lab'),c('orbital-observatory'),p('aerospace','aerospace-orbital-habitat')]),
    r('arcane-timekeeper','Enchanted Timekeeper','Cosmic manufacturing',900,[p('chrono','chrono-mechanical-orrery'),p('arcane','arcane-rune-stone',3),p('mineral','mineral-moonstone',2)]),
    r('starlight-garden','Starlight Conservatory','Cosmic manufacturing',1500,[c('garden-retreat'),p('plant','plant-stardust-fern',2),p('alien','alien-pocket-nebula-moss')]),
    r('nebula-banquet','Nebula Banquet','Cosmic manufacturing',1800,[c('dessert-tower'),c('garden-feast',2),p('fruit','apple',4),p('frost','nebula-ice-cream')]),
    r('stellar-rescue','Stellar Rescue Fleet','Cosmic manufacturing',2400,[c('repair-swarm'),p('aerospace','aerospace-phoenix-class-starship'),p('robotic','robotic-search-and-rescue-robot',2)]),
    r('chronal-archive','Chronal Memory Archive','Cosmic manufacturing',2700,[c('quantum-node'),c('arcane-timekeeper'),p('media','media-memory-film-crystal',3),p('chrono','chrono-time-locked-safe')]),
    r('cosmic-sanctuary','Cosmic Creature Sanctuary','Cosmic manufacturing',3000,[p('pet','pet-celestial-creature-sanctuary'),c('starlight-garden'),p('alien','alien-starwhale-pearl',2)]),
    r('genesis-expedition','Genesis Expedition Ark','Cosmic manufacturing',3600,[c('deep-space-lab'),c('stellar-rescue'),c('nebula-banquet',2),p('aerospace','aerospace-starborn-ark')]),
    r('reality-garden','Garden Beyond Reality','Cosmic manufacturing',4200,[c('cosmic-sanctuary'),c('chronal-archive'),p('oddity','oddity-pocket-sized-universe'),p('vegetable','vegetable-genesis-seed-pod',2)])
];
// Universe 1 chains reuse its available industries. Retired recipes above stay
// in the registry for archived saves, but inaccessible suppliers never get orders.
RECIPES.push(
    r('harvest-box','Harvest Lunch Box','Foods & desserts',100,[c('garden-soup'),p('bakery','dinner-roll',2),p('meat','chicken-breast')]),
    r('tea-biscuit-service','Tea and Biscuit Service','Beverages',90,[p('beverage','iced-tea',2),p('bakery','chocolate-chip-cookie',3)]),
    r('alien-welcome-box','Alien Welcome Box','Alien trade',120,[p('alien','alien-alien-pebble',2),p('alien','alien-glowing-fungus'),c('orchard-salad')]),
    r('xeno-display','Xeno Curiosity Display','Alien trade',180,[p('alien','alien-strange-shell',2),p('alien','alien-bioluminescent-lantern'),c('alien-welcome-box')]),
    r('crystal-keepsake','Crystal Keepsake Set','Crystal crafts',150,[p('mineral','mineral-quartz-pebble',3),p('mineral','mineral-amethyst-cluster'),p('alien','alien-alien-coin')]),
    r('mineral-lantern','Prismatic Lantern','Crystal crafts',240,[c('crystal-keepsake'),p('mineral','mineral-rose-quartz',2),p('alien','alien-bioluminescent-lantern')]),
    r('living-power-cell','Living Power Cell','Living machinery',180,[p('living','living-living-battery',2),p('living','living-breathing-circuit'),p('mineral','mineral-quartz-pebble',3)]),
    r('self-mending-lamp','Self-Mending Lamp','Living machinery',300,[c('living-power-cell'),c('mineral-lantern'),p('living','living-regenerative-cable',2)]),
    r('symbiotic-garden-kit','Symbiotic Garden Kit','Living machinery',360,[p('living','living-mechanical-seed',3),p('vegetable','vegetable-carrot',4),c('living-power-cell')]),
    r('moonlight-lantern','Moonlight Lantern','Celestial crafts',240,[p('celestial','celestial-bottled-moonlight',2),p('mineral','mineral-quartz-pebble',3),c('mineral-lantern')]),
    r('aurora-observatory','Living Aurora Observatory','Celestial crafts',480,[p('celestial','celestial-aurora-crystal',2),c('self-mending-lamp'),p('living','living-symbiotic-sensor',2)]),
    r('stellar-exhibition','Universe 1 Stellar Exhibition','Celestial crafts',600,[c('xeno-display'),c('crystal-keepsake'),c('symbiotic-garden-kit'),c('moonlight-lantern')])
);
export const RECIPE_BY_ID=Object.fromEntries(RECIPES.map(r=>[r.id,r]));
export const RESOURCES={...RAW_PRODUCTS,...Object.fromEntries(RECIPES.map(r=>[r.id,{...r,kind:'crafted'}]))};
export const rawId=(department,productId)=>`product:${department}:${productId}`;

