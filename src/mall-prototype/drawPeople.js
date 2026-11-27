import { ink } from './drawMall.js';
import { project } from './layout.js';

// One local illustration per person, anchored at the feet for predictable overlap.
export function createPerson(scene) {
    const container = scene.add.container();
    const g = scene.add.graphics();
    container.add(g);
    return { container, g };
}

export function drawPerson(view, person, time) {
    const { container, g } = view;
    const at = project(person.x, person.y);
    container.setPosition(at.x, at.y).setDepth(at.y);
    g.clear();
    const step = person.walking ? Math.sin(person.distance * 0.24) : 0;
    const bob = Math.abs(step) * 1.4;
    const gesture = person.role || person.wait > 0 ? Math.sin(time * 3.5) * 1.4 : 0;
    const back = person.walking && person.headingY < -0.3 && person.headingX < 0.4;
    const skin = person.skin, shirt = person.shirt;
    const ellipse = (x, y, w, h, color, outline = false) => {
        g.fillStyle(color).fillEllipse(x, y, w, h);
        if (outline) g.lineStyle(1.6, ink).strokeEllipse(x, y, w, h);
    };
    const round = (x, y, w, h, r, color, outline = true) => {
        g.fillStyle(color).fillRoundedRect(x, y, w, h, r);
        if (outline) g.lineStyle(1.6, ink).strokeRoundedRect(x, y, w, h, r);
    };
    g.fillStyle(0x253746, 0.18).fillEllipse(2, 1, 28, 13);
    round(-9, -12 + step * 2, 7, 12, 3, 0x384963);
    round(2, -12 - step * 2, 7, 12, 3, 0x384963);
    round(-11, -4 + step * 2, 10, 5, 2.5, 0xfff4da);
    round(1, -4 - step * 2, 10, 5, 2.5, 0xfff4da);
    round(-12, -29 - bob, 24, 23, 9, shirt);
    round(-9, -25 - bob, 4, 12, 2, 0xffffff, false);
    g.fillStyle(shirt, 0.55).fillRoundedRect(-9, -25 - bob, 4, 12, 2);
    round(-16, -25 - bob + step * 2 + gesture, 7, 15, 3.5, skin);
    round(9, -25 - bob - step * 2 - gesture, 7, 15, 3.5, skin);
    if (person.role) {
        round(-7, -24 - bob, 14, 16, 2, 0xffedc9);
        g.fillStyle(shirt).fillRect(-7, -13 - bob, 14, 3);
        ellipse(3, -20 - bob, 3, 3, 0xffbd4c);
    } else if (person.id === 2) {
        g.lineStyle(2, 0xe4f5eb).lineBetween(-8, -22 - bob, 8, -22 - bob);
        g.lineStyle(2, 0xe4f5eb).lineBetween(-8, -16 - bob, 8, -16 - bob);
    }

    const hy = -38 - bob;
    if (person.id === 1) ellipse(12, hy - 2, 15, 22, person.hair, true);
    ellipse(0, hy - 2, 31, 31, person.hair, true);
    ellipse(-13, hy + 4, 7, 9, skin, true);
    ellipse(13, hy + 4, 7, 9, skin, true);
    round(-12, hy - 6, 24, 24, 10, skin);
    // The hair mass, fringe and upper highlight read as volume from above.
    ellipse(-4, hy - 9, 24, 17, person.hair, true);
    ellipse(8, hy - 5, 12, 14, person.hair, true);
    g.lineStyle(2.5, 0xffffff, 0.2).beginPath().arc(-3, hy - 5, 10, 3.5, 5.1).strokePath();
    if (person.id === 0) {
        ellipse(-12, hy - 12, 13, 13, person.hair, true);
        round(-14, hy - 9, 8, 5, 2, 0xffd36a);
    }
    if (back) {
        ellipse(0, hy + 1, 28, 24, person.hair);
        g.lineStyle(2, ink).beginPath().arc(0, hy + 1, 14, 0, Math.PI).strokePath();
    } else {
        const look = person.walking ? Math.sign(person.headingX - person.headingY) * 1.5 : 0;
        for (const x of [-5, 5]) {
            ellipse(x + look, hy + 6, 4, 6, ink);
            ellipse(x + look - 0.6, hy + 4.8, 1.3, 1.6, 0xffffff);
        }
        ellipse(-8, hy + 11, 4, 2, 0xe88a7d);
        ellipse(8, hy + 11, 4, 2, 0xe88a7d);
        g.lineStyle(1.3, ink).beginPath().arc(0 + look, hy + 10, 2.4, 0.15, Math.PI - 0.15).strokePath();
    }
    if (person.role) {
        round(-14, hy - 17, 28, 12, 6, 0xfff4d7);
        ellipse(1, hy - 7, 27, 7, shirt, true);
        ellipse(0, hy - 12, 6, 6, shirt);
    }
    if (!person.role && person.visits > 0) {
        // A small shopping bag makes the loop's intent readable without UI counters.
        g.lineStyle(2, ink).strokeRoundedRect(11, -20 - bob, 8, 10, 4);
        round(8, -14 - bob, 14, 15, 3, 0xffd57f);
        ellipse(15, -7 - bob, 5, 5, 0x238f78);
    }
}
