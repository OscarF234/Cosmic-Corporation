import {planets} from '../src/cosmic/data.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {materialBandsForPlanet} from '../src/cosmic/planetMaterialCosts.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { toyDepartment, toys } from '../src/game/data/toys.js';
import { departmentById, homePlanetByDepartment } from '../src/cosmic/data.js';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { captureCosmicSave, validateCosmicSave } from '../src/cosmic/save.js';
import { ownWorld } from './helpers/cosmic-fixtures.js';
test('Toy Galaxy has all fifty requested names in exact order and distinct IDs', () => {
    assert.deepEqual(toys.map(p => p.name), [
        'Rubber Duck', 'Teddy Bear', 'Toy Car', 'Building Blocks', 'Yo-Yo', "Rubik's Cube", 'Toy Train',
        'Action Figure', 'Plush Bunny', 'Remote Control Car', 'LEGO Castle', 'Model Airplane', 'Robot Toy',
        'Dinosaur Figurine', 'RC Helicopter', 'Marble Run', 'Mechanical Dragon', 'Miniature Race Track',
        'Transforming Robot', 'Remote Control Tank', 'Holographic Puzzle', 'Magnetic Levitation Train',
        'Programmable Robot Dog', 'Hoverboard Toy', 'Laser Tag Blaster', 'Hologram Projector',
        'Miniature Space Shuttle', 'Plasma Globe', 'Anti-Gravity Drone', 'Self-Building LEGO City',
        'Clockwork Griffin', 'Enchanted Music Box', 'Phoenix Plushie', 'Floating Crystal Puzzle',
        'Mechanical Unicorn', 'Dragon Egg Hatchery', 'Living Chess Set', 'Pocket Dimension Dollhouse',
        'Miniature Floating Island', 'Celestial Dragon Automaton', 'Stardust Kaleidoscope', 'Nebula Snow Globe',
        'Comet Racing Drone', 'Quantum Puzzle Cube', 'Black Hole Marble Run', 'Galaxy-in-a-Bottle',
        'Time-Traveling Toy Train', 'Singularity Spinning Top', 'Universe Creation Kit', 'Omniverse Playset'
    ]);
    assert.equal(new Set(toys.map(p => p.id)).size, 50);
    assert.ok(toys.every(p => p.category === 'toy' && p.description && p.color && p.shape));
});


test('Toy Galaxy owns its planet and retains all fifty discoveries through its own economy',()=>{
    const s=new CosmicSimulation(),p=homePlanetByDepartment.toy;s.money=1e200;ownWorld(s,p.id);
    assert.deepEqual(p.departments,['toy']);assert.equal(s.product(p.id,'toy').name,'Rubber Duck');
    s.advance(4);assert.ok(s.cargo.some(c=>c.planetId===p.id&&c.items.every(i=>i.department==='toy')));
    for(const world of planets.filter(world=>world.order<p.order)){ownWorld(s,world.id);s.planets[world.id].departments[world.department].value=4800;}s.workshop.unlock(false);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.id);
    // Supply the new local material bands before buying through the collection.
    for(const band of materialBandsForPlanet(p.id))for(const i of band.materials)addMaterial(s.crafting.inventory,i.id,i.quantity*(band.to-band.from+1),0);
    while(s.buyUpgrade(p.id,'toy','level','max')){}assert.equal(s.product(p.id,'toy').name,'Omniverse Playset');
    assert.equal(s.discoveries.filter(k=>k.startsWith('toy:')).length,50);assert.equal(s.progress(p.id,'toy').next,null);
    validateCosmicSave(captureCosmicSave(s));
});
