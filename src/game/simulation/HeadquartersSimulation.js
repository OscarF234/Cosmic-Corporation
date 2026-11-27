import { ShipSimulation } from './ShipSimulation.js';
import { EXTRA_DOCKS, TRANSFER_FLOOR } from '../data/spaceship.js';
import { BUILDINGS } from '../data/headquarters.js';

// Economy, queues, elevator rides and saved progress keep their existing owner.
// Old `ship` fields are compatibility keys; sites now represent real buildings.
export class HeadquartersSimulation extends ShipSimulation {
    constructor() {
        super();
        this.isHeadquarters = true;
        this.docks[0].floor = TRANSFER_FLOOR;
        this.shuttle.y = this.floorDeck(TRANSFER_FLOOR).walkY;
        for (const customer of this.customers) {
            customer.floor = TRANSFER_FLOOR; customer.y = this.shuttle.y;
        }
    }

    getShipOffer() { return { ...super.getShipOffer(), name: BUILDINGS[1].name }; }
    getBuildOffer() {
        const offer = super.getBuildOffer(), index = Math.min(this.stalls.length, 6);
        const floor = [1, 1, 2, 2, 3, 1, 1][index];
        return { ...offer, location: `${BUILDINGS[index >= 5 ? 1 : 0].name} / Level ${floor}` };
    }
    groundEntrance(dock) {
        dock.floor = dock.shipId ? 16 : TRANSFER_FLOOR;
        dock.shuttle.y = this.floorDeck(dock.floor).walkY;
        dock.shuttle.phase = 'docked'; dock.shuttle.x = 94;
    }
    addDepartment(type) {
        super.addDepartment(type);
        this.docks.forEach(dock => this.groundEntrance(dock));
    }
    addDock() { super.addDock(); this.groundEntrance(this.docks.at(-1)); }

    // Public entrances stay open. Reuse arrival budgets and visitor limits,
    // without spaceship departures or a new vehicle simulation.
    updateShuttle(seconds, dock = this.docks[0]) {
        this.groundEntrance(dock);
        const entrance = dock.shuttle, budget = dock.id === 0 ? this : dock;
        entrance.phase = 'docked'; entrance.x = 94;
        const rate = dock.id === 0 || dock.shipId === 1 ? this.getCustomerRate() : EXTRA_DOCKS[dock.id - 1].perMinute;
        budget.arrivalBudget = Math.min(6, budget.arrivalBudget + rate / 60 * seconds);
        budget.boardingTimer -= seconds;
        const blocked = this.customers.some(person => this.floorDeck(person.floor).walkY === entrance.y
            && ['arriving', 'boardingShip'].includes(person.state) && person.x < 160);
        if (!blocked && budget.arrivalBudget >= 1 && budget.boardingTimer <= 0 && this.spawnCustomer(dock))
            budget.boardingTimer = 1.1;
    }

    updateCustomer(customer, seconds) {
        // Former independent vehicle exits now share one reception vestibule.
        // Use one departure queue per building so purchased access stages cannot
        // create several customers standing in exactly the same doorway.
        if (customer.state !== 'waitingDeparture') { super.updateCustomer(customer, seconds); return; }
        customer.walking = false;
        const queue = this.customers.filter(person => person.shipId === customer.shipId && person.state === 'waitingDeparture')
            .sort((a, b) => a.departureSince - b.departureSince || a.id - b.id);
        const boarding = this.customers.some(person => person.shipId === customer.shipId && person.state === 'boardingShip' && person.x > 178);
        const index = queue.indexOf(customer), target = 194 + (index + Number(boarding)) * 28;
        if (this.move(customer, target, seconds) && index === 0 && !boarding) customer.state = 'boardingShip';
        customer.y = this.floorDeck(customer.floor).walkY;
    }
}
