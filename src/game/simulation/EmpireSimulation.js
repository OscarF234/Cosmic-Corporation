import { HOME_FACTORY_ID } from '../data/planets.js';
import { HeadquartersSimulation } from './HeadquartersSimulation.js';
import { BusinessNetwork } from './BusinessNetwork.js';
import { factoryProfiles } from '../data/markets.js';
import { NETWORK_RULES } from '../data/businessNetwork.js';
import { upgradeCost, upgrades } from '../data/upgrades.js';
import { departmentShip } from '../data/spaceship.js';

// Preserve catalogs, purchased machines and the legacy save/UI contracts.
// The active economy is numerical production + freight, never shopper movement.
export class EmpireSimulation extends HeadquartersSimulation {
    constructor(marketOptions = {}) {
        super(); this.isEmpire = true; this.customers = [];
        this.network = new BusinessNetwork(this, () => this.productionLines(), {seed:Math.floor(Math.random()*4294967296),clockOrigin:Date.now()/1000,...marketOptions});
        this.seedInventory(); this.mirrorStock();
    }
    getBuildOffer() { const offer=super.getBuildOffer();return {...offer,location:`Aster Vale / ${this.stalls.length>=5?'Atelier Wing':'Provision Works'}`}; }
    getShipOffer() { return {...super.getShipOffer(),name:'Atelier Wing'}; }
    get employees() { return []; }
    get agents() { return []; }
    productionLines() {
        return this.stalls.flatMap((shop, shopIndex) => shop.displayLevels.map((_, displayIndex) => {
            const product = this.getProduct(shopIndex, undefined, displayIndex), robot = shop.operations.stockers[0];
            const lift = departmentShip(shopIndex) ? this.wingLiftLevels : this.liftLevels;
            const profile=factoryProfiles[HOME_FACTORY_ID];
            const ports = this.checkouts.filter(p => p.stallIndex === shopIndex).length;
            return { factoryId: HOME_FACTORY_ID, shopIndex, displayIndex, department: shop.type, productId: product.id, value: product.price, operatingCost: product.price*profile.operatingRate,
                rate: NETWORK_RULES.productionPerLine * NETWORK_RULES.baseServiceSeconds / this.serviceSeconds('servers', undefined, shopIndex, displayIndex)
                    * (1+(profile.productionBonus[shop.type]??0))
                    * (1 + shop.upgradeLevels.cashiers * NETWORK_RULES.dispatchSpeedBonus + (ports - 1) * NETWORK_RULES.extraScannerBonus
                        + robot.speedLevel * NETWORK_RULES.cargoSpeedBonus + lift.speed * NETWORK_RULES.liftSpeedBonus),
                capacity: NETWORK_RULES.storagePerLine + robot.capacityLevel * NETWORK_RULES.cargoStoragePerLevel + lift.capacity * NETWORK_RULES.liftStoragePerLevel };
        }));
    }
    seedInventory() {
        this.network.stock.clear();
        for (const line of this.productionLines()) {
            const shop = this.stalls[line.shopIndex];
            this.network.addStock(line, shop.operations.inventory.apples / shop.displaysBuilt);
        }
    }
    mirrorStock() {
        this.stalls.forEach((shop, i) => {
            const ids = new Set(shop.displayLevels.map((_,j)=>this.getProduct(i,undefined,j).id));
            const stock = this.network.inventory().filter(s=>s.department === shop.type && ids.has(s.productId)).reduce((sum,s)=>sum+s.quantity,0);
            shop.operations.inventory.apples = Math.min(shop.operations.inventory.capacity, Math.floor(stock));
        });
    }
    restoreNetworkProgress(data) {
        this.customers = [];
        if (data) this.network.restore(data); else this.seedInventory();
        this.mirrorStock();
    }
    bulkUpgrade(budget, scope = 'corporation') {
        if (!['corporation',HOME_FACTORY_ID,'canada'].includes(scope) || !Number.isFinite(budget) || budget <= 0) return { count: 0, spent: 0 };
        const limit = Math.min(this.money, budget), upgrade = upgrades.find(u=>u.id==='product');
        let spent = 0, count = 0;
        while (count < 1000) {
            const candidates = this.productionLines().map(line => ({ ...line, level: this.getDisplayLevels(line.shopIndex,line.displayIndex).product }))
                .filter(line=>line.level<upgrade.maxLevel).sort((a,b)=>a.level-b.level || a.shopIndex-b.shopIndex || a.displayIndex-b.displayIndex);
            const next = candidates[0]; if (!next) break;
            const cost = upgradeCost(upgrade,next.level); if (spent+cost>limit) break;
            if (!this.buyUpgrade('product',next.shopIndex,next.displayIndex)) break;
            spent += cost; count++;
        }
        return { count, spent };
    }
    update(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        this.network.advance(seconds); this.elapsed = this.network.elapsed; this.mirrorStock();
    }
}
