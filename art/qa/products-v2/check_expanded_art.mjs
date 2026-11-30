// Read-only resolver/visibility regression check for the expanded art catalog.
import assert from 'node:assert/strict';
import { readFile, access, writeFile } from 'node:fs/promises';
import { productArt, isProductArtPending } from '../../../src/cosmic/productArt.js';
import { newIndustries } from '../../../src/cosmic/industryCatalogs.js';

const jobs = JSON.parse(await readFile('art/product-art-jobs-v2.json', 'utf8'));
const assets = JSON.parse(await readFile('art/product-art-v2.json', 'utf8')).assets;
const approved = new Set(assets.map(asset => asset.id));
let checked = 0;
for (const job of jobs) {
    if (!approved.has(job.id)) continue;
    const expected = `./assets/products-v2/${job.id}.png`;
    assert.equal(productArt(job), expected);
    await access(`public/${expected.slice(2)}`);
    checked++;
}
let visible = 0, pending = 0;
for (const industry of newIndustries) {
    for (const product of industry.catalog) {
        assert.equal(product.artStatus, 'pending', 'Art import must not mutate catalog progression data');
        assert.equal(isProductArtPending(product), !approved.has(product.id), product.id);
        approved.has(product.id) ? visible++ : pending++;
    }
}
const report = { checkedEntries: checked, uniquePNGs: approved.size, expandedVisible: visible, expandedPending: pending };
await writeFile('art/qa/products-v2/expanded-resolver-validation.json', JSON.stringify(report, null, 2)+'\n');
console.log(JSON.stringify(report));
