import { setWalkingRoute, followWalkingRoute } from './movement.js';

// Cars reserve a bay on arrival and keep it until they have driven off the map.
export class ParkingTraffic {
    constructor(site, spots) {
        this.site = site;
        this.spots = spots;
        this.cars = [];
        this.nextId = 0;
        this.completedTrips = 0;
        this.mergingCarId = null;
        this.entryX = site.driveway.x + site.driveway.width / 2 + 20;
        this.exitX = site.driveway.x + site.driveway.width / 2 - 20;
        this.entryY = site.parking.y + site.parking.height / 2 - 22;
        this.exitY = site.parking.y + site.parking.height / 2 + 22;
    }

    createCar(parked = false) {
        if (this.cars.length >= 24) return null;
        const spot = this.spots.find(candidate => !this.cars.some(car => car.spot.id === candidate.id));
        if (!spot) return null;
        const start = parked ? spot.center : { x: this.site.width + 40, y: this.site.road.y + 14 };
        // Keep new traffic from appearing on top of a car that is waiting to enter.
        if (!parked && this.cars.some(car => carsOverlap(car, start, 3))) return null;
        const car = {
            id: this.nextId++, spot, ...start, color: spot.car.color,
            state: parked ? 'parked' : 'arriving', customerId: null,
            speed: 112, currentSpeed: 0, headingX: parked ? 0 : -1,
            headingY: parked ? (spot.row === 0 ? -1 : 1) : 0, walking: false, walkTime: 0
        };
        if (!parked) setWalkingRoute(car, [
            { x: this.entryX, y: start.y }, { x: this.entryX, y: this.entryY },
            { x: spot.center.x, y: this.entryY }, spot.center
        ], 10);
        this.cars.push(car);
        return car;
    }

    depart(id) {
        const car = this.cars.find(candidate => candidate.id === id);
        if (!car || car.state !== 'parked') return;
        car.state = 'departing';
        car.waitingForMerge = true;
        setWalkingRoute(car, [
            { x: car.x, y: this.exitY }, { x: this.exitX, y: this.exitY },
            { x: this.exitX, y: this.site.road.y + this.site.road.height - 14 },
            { x: this.site.width + 40, y: this.site.road.y + this.site.road.height - 14 }
        ], 10);
    }

    update(seconds, pedestrians = []) {
        const parked = [];
        // Reserve one exit merge at a time. Opposite rows otherwise meet nose-to-nose.
        let merging = this.cars.find(car => car.id === this.mergingCarId);
        if (!merging || merging.state !== 'departing' || merging.x > merging.spot.center.x + 45) {
            this.mergingCarId = null;
            merging = null;
        }
        if (!merging) {
            merging = this.cars.find(car => car.waitingForMerge && this.canMerge(car));
            if (merging) {
                this.mergingCarId = merging.id;
                merging.waitingForMerge = false;
            }
        }
        // Departures have priority when a car is pulling out of a bay.
        const moving = this.cars.filter(car => car.state !== 'parked')
            .sort((a, b) => Number(b.state === 'departing') - Number(a.state === 'departing'));
        for (const car of moving) {
            if (car.waitingForMerge) continue;
            const previous = { x: car.x, y: car.y, pathIndex: car.pathIndex,
                headingX: car.headingX, headingY: car.headingY, walkTime: car.walkTime };
            const finished = followWalkingRoute(car, seconds);
            // Give a front-row departure room to cross the inbound lane before cars close the gap.
            const yieldToMerge = car.state === 'arriving' && merging?.spot.row === 0
                && merging.y < this.entryY + 35 && previous.x >= merging.spot.center.x + 35
                && car.x < merging.spot.center.x + 70 && Math.abs(car.y - this.entryY) < 35;
            if (yieldToMerge || this.cars.some(other => other !== car && carsOverlap(car, other, 3))
                || pedestrians.some(person => Math.abs(person.x - car.x) < 21 && Math.abs(person.y - car.y) < 21)) {
                Object.assign(car, previous, { currentSpeed: 0, walking: false });
                continue;
            }
            if (finished && car.state === 'arriving') {
                car.state = 'parked';
                car.headingX = 0;
                car.headingY = car.spot.row === 0 ? -1 : 1;
                parked.push(car);
            } else if (finished) {
                car.state = 'gone';
                this.completedTrips++;
            }
        }
        this.cars = this.cars.filter(car => car.state !== 'gone');
        return parked;
    }

    canMerge(car) {
        const x = car.spot.center.x;
        return !this.cars.some(other => {
            if (other === car) return false;
            const inCrossing = Math.abs(other.x - x) < 35
                && other.y > Math.min(car.y, this.exitY) - 35 && other.y < Math.max(car.y, this.exitY) + 35;
            const inExitLane = Math.abs(other.y - this.exitY) < 35
                && other.x > x - 35 && other.x < x + 70;
            return inCrossing || inExitLane;
        });
    }
}

export function carsOverlap(first, second, margin = 0) {
    // Reserve turning room as well as the body, so a following car cannot trap a turn.
    return Math.abs(first.x - second.x) < 32 + margin && Math.abs(first.y - second.y) < 32 + margin;
}
