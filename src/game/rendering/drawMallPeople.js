import { mallColors } from './mallDrawing.js';
const ink = mallColors.ink;
import { projectWorld as project, personDrawDepth } from './mallProjection.js';

// One local illustration per person, anchored at the feet for predictable overlap.
export function createPerson(scene) {
    const container = scene.add.container();
    const g = scene.add.graphics();
    container.add(g);
    return { container, g };
}

// Deliberately simple figures: a blank round head, colored body and small limbs.
export function drawPerson(view, person, time, fixtures = []) {
    const { container, g } = view;
    const at = project(person.x, person.y);
    container.setPosition(at.x, at.y).setDepth(personDrawDepth(person, fixtures));
    g.clear();
    const step = person.walking ? Math.sin((person.walkTime ?? 0) * 14) : 0;
    const bob = Math.abs(step);
    const gesture = person.working ? Math.sin(time * 6) * 1.5 : 0;
    const round = (x, y, w, h, r, color) => g.fillStyle(color).fillRoundedRect(x, y, w, h, r);
    g.fillStyle(0x344a59, 0.15).fillEllipse(1, 1, 23, 10);
    round(-7, -10 + step * 2, 6, 10, 3, 0x43556b);
    round(1, -10 - step * 2, 6, 10, 3, 0x43556b);
    round(-13, -26 - bob + step * 2 + gesture, 6, 14, 3, person.skin);
    round(7, -26 - bob - step * 2 - gesture, 6, 14, 3, person.skin);
    round(-9, -29 - bob, 18, 23, 7, person.shirt);
    g.fillStyle(person.skin).fillCircle(0, -37 - bob, 10);
    if (person.role) {
        // A single cap and apron distinguish staff without adding facial detail.
        round(-11, -46 - bob, 22, 7, 3, 0xffffff);
        round(-5, -24 - bob, 10, 15, 2, 0xffffff);
    }
    if (!person.role && person.visits > 0) {
        g.lineStyle(2, 0xb9833e).strokeRoundedRect(10, -19 - bob, 6, 8, 3);
        round(8, -13 - bob, 11, 13, 2, 0xffce68);
    }
}

const shirts = [0xffbd4c, 0xa58be2, 0x50acd3, 0xf4837a, 0x68bea1];
const skins = [0xf1b887, 0xa46b50, 0xf5ccaa, 0xd39a72];
export function updateMallPeople(scene, views, customers, employees, time, fixtures = []) {
    const alive = new Set();
    for (const person of [...customers, ...employees]) {
        const key = `${person.role ?? 'customer'}:${person.id}`;
        alive.add(key);
        if (!views.has(key)) {
            const view = createPerson(scene);
            view.container.setScale(0.54);
            view.cargo = scene.add.image(0, -17, 'product-apple').setDisplaySize(14, 15).setVisible(false);
            view.container.add(view.cargo);
            views.set(key, view);
        }
        const view = views.get(key);
        const seed = Math.imul(person.id + 1, 2654435761) >>> 0;
        drawPerson(view, { ...person, shirt: ['cashier', 'server'].includes(person.role)
            ? (person.department === 'meat' ? 0xe9817e : 0x359d8c)
            : person.role === 'stocker' ? 0x6e9bc6 : shirts[seed % shirts.length],
            skin: skins[(seed >>> 4) % skins.length],
            visits: person.hasPaid ? 1 : 0 }, time, fixtures);
        const g = view.g;
        if (person.role === 'stocker' && person.carriedApples > 0) {
            g.fillStyle(0xe8aa51).fillRoundedRect(-11, -21, 22, 16, 3);
            g.lineStyle(1.5, ink).strokeRoundedRect(-11, -21, 22, 16, 3);
            g.lineStyle(2, 0xb87945).lineBetween(-10, -11, 10, -11);
        }
        view.cargo.setVisible((person.role === 'stocker' && person.carriedApples > 0) || (person.hasApple && !person.hasPaid));
        if (view.cargo.visible) {
            view.cargo.setTexture(`product-${person.product?.id ?? person.productId ?? 'apple'}`);
            view.cargo.setPosition(person.role === 'stocker' ? 0 : 15, -18);
        }
        if (person.service) {
            g.fillStyle(0xfff6de).fillRoundedRect(-17, -59, 34, 7, 3.5);
            g.lineStyle(1, ink, 0.6).strokeRoundedRect(-17, -59, 34, 7, 3.5);
            const width = 30 * Math.max(0, Math.min(1, person.serviceProgress));
            if (width > 0) g.fillStyle(person.service === 'checkout' ? 0x54bf9b : 0xffc35d)
                .fillRoundedRect(-15, -57, width, 3, Math.min(1.5, width / 2));
        }
    }
    for (const [key, view] of views) if (!alive.has(key)) { view.container.destroy(); views.delete(key); }
}
