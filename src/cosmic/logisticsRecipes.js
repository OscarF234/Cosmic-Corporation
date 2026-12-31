import {researchInvestment} from './researchBalance.js';
// Every new intermediate has a recurring demand or fleet/research use.
const raw=(department,id,quantity)=>({id:`product:${department}:${id}`,quantity});
const made=(id,quantity)=>({id:`crafted:${id}`,quantity});
const recipe=(id,name,level,seconds,ingredients,purpose)=>({id:`crafted:${id}`,name,planetId:'venus',level,seconds,legacySeconds:seconds,output:8,kind:'crafted',ingredients,purpose});
export const LOGISTICS_RECIPES=[
    recipe('hydroponic-nutrients','Hydroponic Nutrients',500,12,[raw('fruit','apple',4),raw('beverage','bottled-water',2)],'Recurring agricultural demand; filter production and agriculture research.'),
    recipe('coolant-cell','Coolant Cell',550,16,[raw('beverage','bottled-water',4),raw('meat','chicken-breast',2)],'Volcanic demand, refrigerated holds and plasma fuel.'),
    recipe('thermal-panels','Thermal Panels',600,20,[raw('clothing','plain-t-shirt',4),raw('bakery','white-bread',2)],'Ice-world demand; environmental shielding and ship hulls.'),
    recipe('atmosphere-filter','Atmosphere Filter',650,24,[made('hydroponic-nutrients',2),made('thermal-panels',2)],'Desert/industrial demands; sealed water tanks and navigation circuits.'),
    recipe('cargo-frame','Cargo Frame',700,25,[raw('footwear','flip-flops',4),made('thermal-panels',2)],'Fleet manufacture, cargo refits and recurring industrial demand.'),
    recipe('reinforced-alloy','Reinforced Alloy',750,35,[made('cargo-frame',2),made('coolant-cell',2)],'Heavy hulls, shielding, industrial demand and advanced materials research.'),
    recipe('navigation-circuit','Navigation Circuit',800,40,[made('atmosphere-filter',2),raw('toy','teddy-bear',2),raw('snack','potato-chips',2)],'Precision-world demand; fleet propulsion and ship assembly.'),
    recipe('refrigeration-unit','Refrigeration Unit',850,50,[made('coolant-cell',4),made('cargo-frame',2)],'Build cold-chain freighters or retrofit any courier.'),
    recipe('plasma-fuel','Plasma Fuel',900,60,[made('coolant-cell',2),made('hydroponic-nutrients',2),raw('snack','potato-chips',2)],'Ice-world demand and curvature-drive manufacture.'),
    recipe('freighter-hull','Freighter Hull',1000,90,[made('reinforced-alloy',4),made('thermal-panels',2),made('cargo-frame',2)],'Manufacture specialized global cargo ships.'),
    recipe('curvature-core','Curvature Core',1250,180,[made('navigation-circuit',4),made('reinforced-alloy',4),made('plasma-fuel',4)],'Curvature research, advanced freighters and propulsion retrofits.')
];

const tech=(id,name,branch,level,requires,recipe,materials=[],extra={})=>({id,name,branch,level,requires,recipe:recipe?`crafted:${recipe}`:undefined,materials,cost:researchInvestment({world:0,level,levels:6}),description:recipe?`Unlock ${LOGISTICS_RECIPES.find(r=>r.id===`crafted:${recipe}`).name}. ${LOGISTICS_RECIPES.find(r=>r.id===`crafted:${recipe}`).purpose}`:name,...extra});
export const LOGISTICS_RESEARCH=[
    tech('network-agriculture','Hydroponic Supply','Agriculture',500,[],'hydroponic-nutrients'),
    tech('network-cooling','Cold-chain Engineering','Logistics',550,[],'coolant-cell'),
    tech('network-thermal','Thermal Fabrication','Industrial',600,[],'thermal-panels'),
    tech('network-filters','Atmospheric Filtration','Agriculture',650,['network-agriculture','network-thermal'],'atmosphere-filter',[made('hydroponic-nutrients',8)]),
    tech('network-frames','Modular Cargo Frames','Logistics',700,['network-thermal'],'cargo-frame',[made('thermal-panels',8)]),
    tech('network-alloy','Reinforced Materials','Materials',750,['network-frames','network-cooling'],'reinforced-alloy',[made('cargo-frame',8)]),
    tech('network-circuits','Autonomous Navigation','Propulsion',800,['network-filters'],'navigation-circuit',[made('atmosphere-filter',8)]),
    tech('network-reefer','Refrigerated Freight','Logistics',850,['network-cooling','network-frames'],'refrigeration-unit',[made('coolant-cell',8)]),
    tech('network-fuel','Plasma Refining','Propulsion',900,['network-cooling','network-agriculture'],'plasma-fuel',[made('hydroponic-nutrients',8)]),
    tech('network-hulls','Freighter Assembly','Industrial',1000,['network-alloy'],'freighter-hull',[made('reinforced-alloy',8)]),
    tech('network-core','Curvature Field Components','Materials',1250,['network-fuel','network-circuits','network-alloy'],'curvature-core',[made('navigation-circuit',8)]),
    tech('network-curvature','Curvature Freight Integration','Propulsion',1500,['network-core','network-hulls'],null,[made('curvature-core',16),made('freighter-hull',16)],{icon:'crafted:curvature-core',description:'Apply CURVATURE PROPULSION to freighters and distant-world assignments. Existing corporate Curvature Propulsion also grants this capability.'})
];
