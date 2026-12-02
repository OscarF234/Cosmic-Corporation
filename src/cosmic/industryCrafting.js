import {homePlanetByDepartment} from './data.js';

const legacyDepartments=new Set(['fruit','bakery','clothing','meat','footwear','snack','beverage','frost','toy']);
const raw=(department,slug,quantity=2)=>({id:`product:${department}:${legacyDepartments.has(department)?slug:`${department}-${slug}`}`,quantity});
const made=(slug,quantity=2)=>({id:`crafted:${slug}`,quantity});
const chains=[];
const chain=(department,recipes)=>{
    const planet=homePlanetByDepartment[department];
    chains.push(...recipes.map(([id,name,ingredients],tier)=>({id:`crafted:${id}`,name,planetId:planet.id,
        level:[500,1000,1750][tier],seconds:[10,18,28][tier],legacySeconds:[10,18,28][tier],output:8,
        ingredients,kind:'crafted',purpose:`Upgrade material for ${planet.name}; reused in later production chains.`})));
};

chain('bakery',[
 ['apple-toast-pack','Apple Toast Pack',[raw('bakery','white-bread',4),raw('fruit','apple')]],
 ['berry-breakfast-box','Berry Breakfast Box',[made('apple-toast-pack'),raw('bakery','blueberry-muffin'),made('strawberry-puree',1)]],
 ['orchard-pastry-hamper','Orchard Pastry Hamper',[made('berry-breakfast-box'),raw('bakery','croissant'),made('fruit-preserve',1)]]
]);
chain('clothing',[
 ['everyday-outfit','Everyday Outfit',[raw('clothing','plain-t-shirt'),raw('clothing','denim-jeans')]],
 ['layered-workwear','Layered Workwear',[made('everyday-outfit'),raw('clothing','flannel-shirt'),raw('clothing','knit-sweater')]],
 ['tailored-wardrobe','Tailored Wardrobe Set',[made('layered-workwear'),made('everyday-outfit',1),raw('clothing','denim-jacket'),raw('clothing','trench-coat')]]
]);
chain('meat',[
 ['chicken-sandwich-pack','Chicken Sandwich Pack',[raw('meat','chicken-breast'),raw('bakery','white-bread')]],
 ['barbecue-slider-box','Barbecue Slider Box',[raw('meat','ground-beef'),raw('bakery','dinner-roll'),made('chicken-sandwich-pack',1)]],
 ['frontier-meal-box','Frontier Meal Box',[made('barbecue-slider-box'),raw('meat','beef-steak'),made('pressed-apple-juice',1)]]
]);
chain('footwear',[
 ['weekend-travel-kit','Weekend Travel Kit',[raw('footwear','canvas-sneakers'),raw('clothing','plain-t-shirt')]],
 ['hiking-wardrobe','Hiking Wardrobe',[made('weekend-travel-kit'),raw('footwear','hiking-boots'),raw('clothing','cargo-shorts')]],
 ['expedition-wardrobe','Expedition Wardrobe',[made('hiking-wardrobe'),made('weekend-travel-kit',1),raw('clothing','trench-coat'),raw('footwear','house-slippers')]]
]);
chain('snack',[
 ['sweet-salty-box','Sweet and Salty Snack Box',[raw('snack','potato-chips'),raw('snack','salted-pretzels'),raw('fruit','banana')]],
 ['orchard-trail-mix','Orchard Trail Mix',[made('sweet-salty-box',1),raw('snack','trail-mix'),raw('fruit','blueberry')]],
 ['movie-night-hamper','Movie Night Hamper',[made('orchard-trail-mix'),made('sweet-salty-box',1),raw('snack','butter-popcorn'),raw('snack','chocolate-bar')]]
]);
chain('beverage',[
 ['orchard-fruit-punch','Orchard Fruit Punch',[raw('beverage','bottled-water'),raw('fruit','orange'),made('pressed-apple-juice',1)]],
 ['refreshment-crate','Refreshment Crate',[made('orchard-fruit-punch'),raw('beverage','milk'),raw('snack','chocolate-bar')]],
 ['picnic-drinks-hamper','Picnic Drinks Hamper',[made('refreshment-crate'),made('sweet-salty-box',1),raw('beverage','iced-tea')]]
]);
chain('frost',[
 ['berry-ice-pops','Berry Ice Pops',[raw('frost','ice-cubes'),raw('fruit','strawberry'),made('pressed-apple-juice',1)]],
 ['cookie-sundae-kit','Cookie Sundae Kit',[raw('frost','vanilla-ice-cream'),raw('bakery','chocolate-chip-cookie'),raw('frost','chocolate-sundae',1)]],
 ['frozen-party-buffet','Frozen Party Buffet',[made('berry-ice-pops',1),made('cookie-sundae-kit'),made('movie-night-hamper',1),raw('frost','frozen-pizza')]]
]);
chain('toy',[
 ['playtime-starter-set','Playtime Starter Set',[raw('toy','rubber-duck'),raw('toy','teddy-bear')]],
 ['build-race-set','Build and Race Set',[made('playtime-starter-set',1),raw('toy','toy-car'),raw('toy','building-blocks')]],
 ['birthday-party-kit','Birthday Party Kit',[made('build-race-set'),made('playtime-starter-set',1),made('sweet-salty-box',1),made('berry-ice-pops',1)]]
]);
chain('vegetable',[
 ['garden-salad-box','Garden Salad Box',[raw('vegetable','tomato'),raw('vegetable','cucumber'),raw('vegetable','lettuce')]],
 ['harvest-lunch-box','Harvest Lunch Box',[made('garden-salad-box',1),made('chicken-sandwich-pack',1),raw('vegetable','potato')]],
 ['harvest-feast-hamper','Harvest Feast Hamper',[made('harvest-lunch-box'),made('garden-salad-box',1),raw('vegetable','bell-pepper'),made('frontier-meal-box',1)]]
]);
chain('plant',[
 ['mixed-flower-bouquet','Mixed Flower Bouquet',[raw('plant','daisy'),raw('plant','rose'),raw('plant','sunflower')]],
 ['lavender-sachet','Lavender Sachet',[raw('plant','lavender'),raw('clothing','cotton-tank-top',1)]],
 ['botanical-gift-basket','Botanical Gift Basket',[made('mixed-flower-bouquet'),made('lavender-sachet'),made('pressed-apple-juice',1)]]
]);
chain('cosmetic',[
 ['botanical-hand-cream','Botanical Hand Cream',[raw('cosmetic','hand-cream'),raw('plant','lavender'),raw('plant','rose')]],
 ['berry-bath-set','Berry Bath Set',[raw('cosmetic','bath-bomb'),raw('cosmetic','face-wash'),made('strawberry-puree',1)]],
 ['botanical-spa-hamper','Botanical Spa Hamper',[made('botanical-hand-cream'),made('berry-bath-set'),made('lavender-sachet',1)]]
]);
chain('furniture',[
 ['reading-nook-set','Reading Nook Set',[raw('furniture','bookshelf'),raw('furniture','rocking-chair'),raw('furniture','desk-lamp')]],
 ['floral-vanity-set','Floral Vanity Set',[raw('furniture','vanity-desk'),raw('furniture','wooden-stool'),made('mixed-flower-bouquet',1),raw('cosmetic','lip-balm',1)]],
 ['furnished-studio-kit','Furnished Studio Kit',[made('reading-nook-set'),made('floral-vanity-set',1),raw('furniture','wardrobe',1),raw('furniture','sofa',1)]]
]);
chain('kitchen',[
 ['meal-prep-kit','Meal Prep Kit',[raw('kitchen','mixing-bowl'),raw('kitchen','chefs-knife'),raw('kitchen','cutting-board')]],
 ['garden-cooking-set','Garden Cooking Set',[made('meal-prep-kit',1),raw('kitchen','frying-pan'),raw('vegetable','potato'),raw('vegetable','carrot')]],
 ['home-chef-workstation','Home Chef Workstation',[made('garden-cooking-set'),made('meal-prep-kit',1),raw('furniture','dining-table',1),made('harvest-lunch-box',1)]]
]);
chain('media',[
 ['readers-collection','Readers Collection',[raw('media','paperback-novel'),raw('media','poetry-collection'),raw('media','mystery-novel')]],
 ['illustrated-story-chest','Illustrated Story Chest',[raw('media','picture-book'),raw('media','comic-book'),made('readers-collection',1),raw('toy','building-blocks',1)]],
 ['reading-lounge-bundle','Reading Lounge Bundle',[made('readers-collection'),made('illustrated-story-chest',1),made('reading-nook-set',1)]]
]);
chain('gaming',[
 ['tabletop-game-set','Tabletop Game Set',[raw('gaming','playing-cards'),raw('gaming','chess-set'),raw('gaming','dice-set')]],
 ['family-game-night','Family Game Night',[made('tabletop-game-set',1),raw('gaming','board-game-box'),made('sweet-salty-box',1)]],
 ['immersive-game-collection','Immersive Game Collection',[made('family-game-night'),made('tabletop-game-set',1),raw('gaming','retro-console'),raw('media','comic-book',1)]]
]);
chain('electronic',[
 ['connected-desk-kit','Connected Desk Kit',[raw('electronic','wireless-mouse'),raw('electronic','usb-flash-drive'),raw('electronic','tablet')]],
 ['portable-media-station','Portable Media Station',[made('connected-desk-kit',1),raw('electronic','laptop'),raw('electronic','earbuds'),raw('electronic','power-bank')]],
 ['home-entertainment-hub','Home Entertainment Hub',[made('connected-desk-kit',1),made('portable-media-station'),raw('electronic','bluetooth-speaker'),made('family-game-night',1)]]
]);
chain('mineral',[
 ['polished-gem-set','Polished Gem Set',[raw('mineral','quartz-pebble'),raw('mineral','amethyst-cluster'),raw('mineral','jade-stone')]],
 ['crystal-display-set','Crystal Display Set',[made('polished-gem-set',1),raw('mineral','agate-geode'),raw('furniture','coffee-table',1)]],
 ['illuminated-crystal-exhibit','Illuminated Crystal Exhibit',[made('crystal-display-set'),made('polished-gem-set',1),raw('furniture','desk-lamp',1),raw('electronic','tablet',1)]]
]);
chain('jewelry',[
 ['crystal-charm-bracelet','Crystal Charm Bracelet',[raw('jewelry','beaded-bracelet'),raw('mineral','amethyst-cluster')]],
 ['gemstone-pendant-set','Gemstone Pendant Set',[raw('jewelry','pendant-necklace'),raw('mineral','rose-quartz'),made('crystal-charm-bracelet',1)]],
 ['jewelers-display-suite','Jewelers Display Suite',[made('gemstone-pendant-set'),made('crystal-charm-bracelet',1),made('floral-vanity-set',1),made('crystal-display-set',1)]]
]);
chain('collectible',[
 ['archive-starter-pack','Archive Starter Pack',[raw('collectible','postage-stamp'),raw('collectible','vintage-coin'),raw('collectible','trading-card')]],
 ['museum-display-set','Museum Display Set',[made('archive-starter-pack',1),raw('collectible','porcelain-figurine'),made('crystal-display-set',1)]],
 ['curator-archive-suite','Curator Archive Suite',[made('museum-display-set'),made('archive-starter-pack',1),raw('electronic','usb-flash-drive',1),raw('furniture','bookshelf',1)]]
]);
chain('pet',[
 ['pet-enrichment-pack','Pet Enrichment Pack',[raw('pet','pet-food-bowl'),raw('pet','chew-toy'),raw('pet','catnip-mouse')]],
 ['travel-companion-kit','Travel Companion Kit',[raw('pet','pet-carrier'),raw('pet','dog-leash'),made('pet-enrichment-pack',1)]],
 ['pet-lounge-habitat','Pet Lounge Habitat',[made('travel-companion-kit'),made('pet-enrichment-pack',1),raw('furniture','sofa',1),raw('pet','cat-scratching-post',1)]]
]);
chain('outdoor',[
 ['hikers-supply-pack','Hikers Supply Pack',[raw('outdoor','hiking-boots'),raw('outdoor','backpack'),raw('outdoor','water-bottle')]],
 ['basecamp-meal-kit','Basecamp Meal Kit',[made('hikers-supply-pack',1),raw('outdoor','tent',1),made('harvest-lunch-box',1),raw('media','travel-guide',1)]],
 ['expedition-camp-bundle','Expedition Camp Bundle',[made('basecamp-meal-kit'),made('hikers-supply-pack',1),raw('outdoor','camping-lantern'),made('portable-media-station',1)]]
]);
chain('vehicle',[
 ['cargo-bicycle-kit','Cargo Bicycle Kit',[raw('vehicle','bicycle'),raw('outdoor','backpack'),raw('outdoor','bicycle-helmet')]],
 ['delivery-fleet-kit','Delivery Fleet Kit',[made('cargo-bicycle-kit'),raw('vehicle','delivery-van',1),made('connected-desk-kit',1)]],
 ['expedition-motor-pool','Expedition Motor Pool',[made('delivery-fleet-kit'),made('cargo-bicycle-kit',1),raw('vehicle','pickup-truck',1),made('expedition-camp-bundle',1)]]
]);
chain('robotic',[
 ['warehouse-service-kit','Warehouse Service Kit',[raw('robotic','robot-vacuum'),raw('robotic','warehouse-sorting-robot')]],
 ['autonomous-cargo-team','Autonomous Cargo Team',[made('warehouse-service-kit',1),raw('robotic','delivery-robot'),made('delivery-fleet-kit',1)]],
 ['exploration-robot-network','Exploration Robot Network',[made('autonomous-cargo-team'),made('warehouse-service-kit',1),raw('robotic','underwater-inspection-robot'),made('expedition-camp-bundle',1)]]
]);
chain('alchemy',[
 ['botanical-cleaner','Botanical Cleaner',[raw('alchemy','soap-solution'),raw('alchemy','botanical-extract'),raw('plant','lavender')]],
 ['crystal-growth-kit','Crystal Growth Kit',[raw('alchemy','salt-crystal-solution'),raw('mineral','quartz-pebble'),made('botanical-cleaner',1)]],
 ['luminous-garden-elixir','Luminous Garden Elixir',[made('crystal-growth-kit'),made('botanical-cleaner',1),raw('alchemy','glowing-tonic'),made('mixed-flower-bouquet',1)]]
]);
chain('arcane',[
 ['crystal-focus-kit','Crystal Focus Kit',[raw('arcane','rune-stone'),raw('arcane','crystal-ball'),made('polished-gem-set',1)]],
 ['enchanted-field-kit','Enchanted Field Kit',[made('crystal-focus-kit',1),raw('arcane','wooden-wand'),made('luminous-garden-elixir',1),raw('media','travel-guide',1)]],
 ['runic-observatory','Runic Observatory',[made('enchanted-field-kit'),made('crystal-focus-kit',1),raw('media','encyclopedia',1),raw('electronic','tablet',1)]]
]);
chain('aerospace',[
 ['survey-payload-kit','Survey Payload Kit',[raw('aerospace','model-rocket'),raw('aerospace','satellite-dish'),raw('electronic','usb-flash-drive')]],
 ['orbital-explorer-package','Orbital Explorer Package',[made('survey-payload-kit',1),raw('aerospace','lunar-rover',1),made('exploration-robot-network',1)]],
 ['deep-space-expedition-kit','Deep Space Expedition Kit',[made('orbital-explorer-package'),made('survey-payload-kit',1),raw('aerospace','space-capsule',1),made('portable-media-station',1)]]
]);
chain('alien',[
 ['xeno-specimen-set','Xeno Specimen Set',[raw('alien','alien-pebble'),raw('alien','glowing-fungus'),raw('alien','strange-shell')]],
 ['first-contact-field-kit','First Contact Field Kit',[made('xeno-specimen-set',1),raw('alien','bioluminescent-lantern'),made('orbital-explorer-package',1)]],
 ['xeno-ecology-habitat','Xeno Ecology Habitat',[made('first-contact-field-kit'),made('xeno-specimen-set',1),raw('pet','fish-tank',1),made('crystal-growth-kit',1)]]
]);
chain('chrono',[
 ['calibrated-chronometer','Calibrated Chronometer',[raw('chrono','stopwatch'),raw('chrono','pocket-watch'),raw('mineral','quartz-pebble')]],
 ['navigator-timepiece-set','Navigator Timepiece Set',[made('calibrated-chronometer',1),raw('chrono','star-chart'),raw('outdoor','compass')]],
 ['orbital-time-observatory','Orbital Time Observatory',[made('navigator-timepiece-set'),made('calibrated-chronometer',1),raw('chrono','astronomical-clock',1),made('survey-payload-kit',1)]]
]);
chain('oddity',[
 ['anomalous-tableware','Anomalous Tableware',[raw('oddity','floating-spoon'),raw('oddity','bottomless-mug')]],
 ['pocket-weather-collection','Pocket Weather Collection',[raw('oddity','cloud-in-a-jar'),raw('oddity','miniature-lightning-storm'),made('calibrated-chronometer',1)]],
 ['anomaly-research-exhibit','Anomaly Research Exhibit',[made('anomalous-tableware',1),made('pocket-weather-collection'),made('museum-display-set',1),made('first-contact-field-kit',1)]]
]);

export const INDUSTRY_RECIPES=chains;
export const INDUSTRY_RECIPES_BY_PLANET=Object.fromEntries(Object.values(homePlanetByDepartment).filter(p=>p.order>0).map(p=>[p.id,chains.filter(r=>r.planetId===p.id)]));

// Each entry corresponds to the established upgrade bands. Tier references
// resolve to the planet's recipes; raw references keep older products useful.
// Recipes are introduced before their first required band, allowing stockpiles.
export const INDUSTRY_UPGRADE_MATERIALS=[
 null,
 [{tier:0,quantity:2}],
 [{tier:0,quantity:2},{raw:0,quantity:1}],
 [{tier:1,quantity:2},{tier:0,quantity:1}],
 [{tier:1,quantity:2},{raw:4,quantity:1}],
 [{tier:1,quantity:2},{tier:0,quantity:1}],
 [{tier:1,quantity:2},{raw:0,quantity:1}],
 [{tier:2,quantity:2},{tier:0,quantity:1}],
 [{tier:2,quantity:2},{tier:1,quantity:1}],
 [{tier:2,quantity:2},{raw:0,quantity:1}],
 [{tier:2,quantity:2},{tier:0,quantity:1},{tier:1,quantity:1}],
 [{tier:2,quantity:2},{tier:0,quantity:1}],
 [{tier:2,quantity:2},{tier:1,quantity:1}],
 [{tier:2,quantity:3},{tier:0,quantity:2},{tier:1,quantity:2}],
 [{tier:2,quantity:3},{tier:1,quantity:2},{tier:0,quantity:1}],
 [{tier:2,quantity:3},{tier:1,quantity:2},{tier:0,quantity:2}]
];
