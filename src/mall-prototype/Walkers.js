import { customerRoutes } from './layout.js';

// Deliberately tiny, deterministic presentation model. It never imports a renderer,
// touches localStorage, or changes the live game's simulation.
export class Walkers {
    constructor() {
        const outfits = [
            { shirt: 0xffbe49, skin: 0xf1b887, hair: 0x6b3c32 },
            { shirt: 0x9d7ce0, skin: 0x9d624d, hair: 0x302b3c },
            { shirt: 0x48a9d1, skin: 0xf5ccaa, hair: 0xcd6846 },
        ];
        this.people = customerRoutes.map((route, id) => ({
            ...outfits[id], id, route, target: 1, x: route[0][0], y: route[0][1],
            wait: id * 1.8, waitDuration: id * 1.8, headingX: 1, headingY: 0,
            walking: false, distance: 0, time: 0, visits: 0,
        }));
    }

    update(seconds) {
        // No catch-up leaps if this visual study is backgrounded.
        const dt = Math.min(Math.max(seconds, 0), 0.05);
        for (const person of this.people) {
            person.time += dt;
            person.walking = false;
            if (person.wait > 0) { person.wait = Math.max(0, person.wait - dt); continue; }
            const [x, y, pause = 0] = person.route[person.target];
            const dx = x - person.x, dy = y - person.y;
            const distance = Math.hypot(dx, dy);
            const step = Math.min(distance, dt * (35 + person.id * 2));
            if (distance > 0) {
                person.headingX = dx / distance;
                person.headingY = dy / distance;
                person.x += person.headingX * step;
                person.y += person.headingY * step;
                person.distance += step;
                person.walking = true;
            }
            if (distance <= step) {
                person.target = (person.target + 1) % person.route.length;
                person.wait = pause;
                person.waitDuration = pause;
                if (pause > 2) person.visits++;
            }
        }
    }
}
