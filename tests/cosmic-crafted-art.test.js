import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CRAFTING_RECIPES} from '../src/cosmic/craftingRecipes.js';
import {materialArtwork,materialIcon} from '../src/cosmic/materialArt.js';

test('every crafted recipe resolves to an existing PNG and its real product name',()=>{
    const document={createElement:tag=>({tag,children:[],append(child){this.children.push(child);}})};
    for(const recipe of CRAFTING_RECIPES){
        const src=materialArtwork(recipe.id);
        assert.ok(src,`${recipe.name} has no artwork`);
        const file=new URL('../public/'+src.replace(/^\.\//,''),import.meta.url);
        assert.equal(fs.readFileSync(file).subarray(0,8).toString('hex'),'89504e470d0a1a0a',recipe.name);
        const icon=materialIcon(recipe.id,document);
        assert.equal(icon.title,recipe.name);
        assert.equal(icon.children[0].alt,recipe.name);
        assert.equal(icon.children[0].src,src);
    }
});
