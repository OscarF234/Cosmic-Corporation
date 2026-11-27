import { writeFileSync } from 'node:fs';
import { fruits } from '../src/game/data/products.js';
import { clothing } from '../src/game/data/clothing.js';
import { footwear } from '../src/game/data/footwear.js';
import { snacks } from '../src/game/data/snacks.js';
import { beverages } from '../src/game/data/beverages.js';
import { bakery } from '../src/game/data/bakery.js';
import { meats } from '../src/game/data/meats.js';
import { fruitIcon } from '../src/game/ui/fruitIcons.js';

const escape = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const products = [...fruits, ...meats, ...bakery, ...beverages, ...snacks, ...footwear, ...clothing];
const cards = products.map(product => {
    const category = product.category ?? 'fruit';
    return `<article data-category="${category}" data-name="${escape(product.name.toLowerCase())}">
        <div class="stage"><img src="${escape(fruitIcon(product))}" width="160" height="160" loading="lazy" alt="${escape(product.name)}" /></div>
        <h2>${escape(product.name)}</h2>
    </article>`;
}).join('\n');

// Standalone HTML also works in the production build; it imports no game modules.
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Idle Empire - Product art collection</title>
  <link rel="stylesheet" href="./fonts.css" />
  <style>
    * { box-sizing: border-box; }
    body { --icon-size: 64px; margin: 0; background: #101b2e; color: #ede7cf; font-family: "Pixelify Sans", monospace; }
    main { max-width: 1100px; margin: auto; padding: 36px 20px; }
    h1 { margin: 0 0 10px; font-size: 28px; }
    p { color: #adc5cd; line-height: 1.5; margin: 0 0 24px; }
    nav, .settings { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
    button, select, input { padding: 10px 14px; border: 2px solid #638499; border-radius: 0; background: #2a4056; color: #ede7cf; font: inherit; }
    button { cursor: pointer; }
    button[aria-pressed="true"] { border-color: #90cbb1; background: #355c56; }
    input { flex: 1; min-width: 160px; }
    label { display: flex; gap: 8px; align-items: center; font-size: 14px; }
    #count { margin: 20px 0 14px; font-size: 14px; }
    .collection { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; }
    article { display: grid; justify-items: center; gap: 14px; padding: 22px 12px 16px; border: 2px solid #4c6b82; border-radius: 0; background: #24374d; }
    article[hidden] { display: none; }
    h2 { margin: 0; text-align: center; font-size: 14px; line-height: 1.3; }
    .stage { display: grid; place-items: center; width: 144px; height: 144px; border-radius: 0; background-color: #c5c4b8; background-image: conic-gradient(#aeb4ae 25%, transparent 0 50%, #aeb4ae 0 75%, transparent 0); background-size: 16px 16px; }
    .stage img { width: var(--icon-size); height: var(--icon-size); image-rendering: pixelated; }
    body.dark .stage { background: #172338; }
    a { display: inline-block; margin-top: 28px; color: #a3d6bb; }
    @media (max-width: 400px) { .collection { grid-template-columns: repeat(2, minmax(0, 1fr)); } .stage { width: 132px; height: 140px; } }
  </style>
</head>
<body>
  <main>
    <h1>Product art collection</h1>
    <p>All 350 fruit, meat, bakery, beverage, snack, footwear and clothing sprites on a shared 32-pixel grid. The same art appears in the ship and upgrade screens. Names are shown here for art review.</p>
    <nav aria-label="Product category">
      <button type="button" data-filter="all" aria-pressed="true">All 350</button>
      <button type="button" data-filter="fruit" aria-pressed="false">Fruit 50</button>
      <button type="button" data-filter="meat" aria-pressed="false">Meat 50</button>
      <button type="button" data-filter="bakery" aria-pressed="false">Bakery 50</button>
      <button type="button" data-filter="beverage" aria-pressed="false">Drinks 50</button>
      <button type="button" data-filter="snack" aria-pressed="false">Snacks 50</button>
      <button type="button" data-filter="footwear" aria-pressed="false">Footwear 50</button>
      <button type="button" data-filter="clothing" aria-pressed="false">Clothing 50</button>
      <input id="search" type="search" aria-label="Find a product" placeholder="Find a product" />
    </nav>
    <div class="settings">
      <label>Icon size <select id="size"><option value="32">32 px</option><option value="64" selected>64 px</option><option value="128">128 px</option></select></label>
      <button id="background" type="button" aria-pressed="false">Dark background</button>
    </div>
    <p id="count" role="status">350 products</p>
    <div class="collection">${cards}</div>
    <a href="./">Back to the shop</a>
  </main>
  <script>
    const cards = [...document.querySelectorAll('article')];
    const filters = [...document.querySelectorAll('[data-filter]')];
    const search = document.getElementById('search');
    let category = 'all';
    function update() {
      const query = search.value.trim().toLowerCase();
      for (const card of cards) card.hidden = (category !== 'all' && card.dataset.category !== category) || !card.dataset.name.includes(query);
      document.getElementById('count').textContent = cards.filter(card => !card.hidden).length + ' products';
    }
    for (const button of filters) button.addEventListener('click', () => {
      category = button.dataset.filter;
      for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
      update();
    });
    search.addEventListener('input', update);
    document.getElementById('size').addEventListener('change', event => document.body.style.setProperty('--icon-size', event.target.value + 'px'));
    document.getElementById('background').addEventListener('click', event => {
      const dark = document.body.classList.toggle('dark');
      event.currentTarget.setAttribute('aria-pressed', String(dark));
      event.currentTarget.textContent = dark ? 'Checkerboard background' : 'Dark background';
    });
  </script>
</body>
</html>`;

writeFileSync(new URL('../public/product-preview.html', import.meta.url), html, 'utf8');
console.log(`Built preview with ${products.length} product icons.`);
