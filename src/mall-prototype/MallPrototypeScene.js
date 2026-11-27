import { Scene } from 'phaser';
import { fruits } from '../game/data/products.js';
import { meats } from '../game/data/meats.js';
import { fruitIcon } from '../game/ui/fruitIcons.js';
import { drawMall } from './drawMall.js';
import { createPerson, drawPerson } from './drawPeople.js';
import { project, workers } from './layout.js';
import { Walkers } from './Walkers.js';

export class MallPrototypeScene extends Scene {
    constructor() { super('MallPrototype'); }

    preload() {
        const products = [fruits[0], fruits[1], fruits[2], fruits[11], meats[0], meats[1], meats[5]];
        for (const product of products) {
            const icon = fruitIcon(product);
            const source = icon.startsWith('data:')
                ? `data:image/svg+xml;base64,${btoa(decodeURIComponent(icon.split(',')[1]))}`
                : icon;
            this.load.svg(`mall-${product.id}`, source, { width: 96, height: 96 });
        }
    }

    create() {
        drawMall(this);
        this.walkers = new Walkers();
        this.workerPeople = workers.map((worker, id) => ({ ...worker, id: id + 3, walking: false, wait: 1 }));
        this.people = [...this.walkers.people, ...this.workerPeople];
        this.views = this.people.map(() => createPerson(this));
        this.fitCamera();
        this.scale.on('resize', this.fitCamera, this);
        const recenter = () => this.fitCamera();
        document.getElementById('recenter').addEventListener('click', recenter);
        this.events.once('shutdown', () => {
            this.scale.off('resize', this.fitCamera, this);
            document.getElementById('recenter').removeEventListener('click', recenter);
        });
        this.input.on('pointermove', (pointer) => {
            if (!pointer.isDown) return;
            const camera = this.cameras.main;
            camera.scrollX -= (pointer.x - pointer.prevPosition.x) / camera.zoom;
            camera.scrollY -= (pointer.y - pointer.prevPosition.y) / camera.zoom;
        });
        this.input.on('wheel', (_pointer, _objects, _dx, dy) => {
            const camera = this.cameras.main;
            camera.setZoom(Math.max(this.fitZoom * 0.8, Math.min(this.fitZoom * 2.2, camera.zoom * Math.exp(-dy * 0.001))));
        });
    }

    fitCamera() {
        const camera = this.cameras.main;
        // Bounds include the cornice and floor slab, with room for the page controls.
        this.fitZoom = Math.min(this.scale.width / 1060, this.scale.height / 720);
        camera.setZoom(this.fitZoom);
        const center = project(330, 230);
        camera.centerOn(center.x, center.y - 31);
    }

    update(time, delta) {
        if (!this.walkers) return;
        this.walkers.update(delta / 1000);
        for (let i = 0; i < this.people.length; i++) drawPerson(this.views[i], this.people[i], time / 1000);
    }
}
