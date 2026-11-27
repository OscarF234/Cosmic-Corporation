# Idle Empire - Industrial Headquarters

A side-view cartoon management game built with Phaser, JavaScript and Vite.
The playable game at `/` now uses an industrial retail-production headquarters.

## Run

From this inner `IdleEmpire` folder:

```sh
npm install
npm run dev-nolog
```

Open http://localhost:8080. In PowerShell use `npm.cmd` if `npm.ps1` is blocked.
`npm run build-nolog` creates `dist/`. `npm test` runs the regression suite.

## The new foundation

Foundry House contains three retail levels around a central elevator:
Fresh Picks / Primal Cuts, Golden Crust / Cosmic Sips, and Crunch Central /
maintenance. Reception is below retail, with logistics and operations underneath.
The ground-level entrance feeds reception; customers and stockers use the lift.

Fresh Picks still starts with one level-1 stall, cashier and stocker. Department
prices, all 350 products, sale multipliers, upgrades and the shared company
balance are unchanged. Click a display, register, lift, supply room or operations
room to open its existing controls. Holding upgrade buttons still accelerates.

Build buys departments, fit-out permits, visitor access and advertising. After
the first five departments, Atelier Works costs $20,000 and houses Sole Society
and Aesthetic Attires at their original prices. Manage switches the visible
building. Both sites keep trading. Existing fashion ownership carries over.

Each shop supports five stalls. Unused space is a shuttered fit-out section;
opening stalls changes the interior without stretching the building. Drag to
pan and scroll/pinch to zoom. The camera opens close to active retail and
reception rather than fitting every department onto one screen.

## Art and UI

The active scene uses smooth high-DPI rendering, larger cartoon figures,
separate generated counters, a produce shelf, cold cabinet and bakery oven.
Backgrounds use quiet concrete, steel, windows and restrained department colors.
Product portraits and small world products share scalable cartoon SVG artwork.
UI uses rectangular workshop panels, beveled buttons and readable sans-serif
text. The previous pixel-art world assets are retained as reference only.

Generated PNGs: `public/assets/headquarters/`.
Original generated sources: `art/source/headquarters/`.
Built-in imagegen prompts and provenance: `art/headquarters-prompts.json`.
Render-command previews: `art/previews/headquarters-normal.png` and
`headquarters-core.png`. These are layout previews, not browser screenshots.

## Saves

The browser key `idle-empire-save` and version-1 format remain compatible.
Money, sales, product levels, inventory, independent stalls, cashiers, stockers,
elevator levels, advertising and second-site purchases restore. Old ship and
port purchases become buildings and reception access. Transient journeys restart.
Build > Save contains export, import and confirmed reset controls.

Starting money remains `this.money = 0` in
`src/game/simulation/ShipSimulation.js`, inherited by HeadquartersSimulation.
For an existing balance, export a save, edit its top-level `money`, then import.

## Editing map

- `src/game/scenes/HeadquartersScene.js`: active scene, saves, input and menus.
- `src/game/rendering/HeadquartersRenderer.js`: building, fixtures, layering and character motion.
- `src/game/data/headquarters.js`: colors, building names and view-coordinate mapping.
- `src/game/ui/headquartersCamera.js`: opening scale, focus and zoom limits.
- `src/game/art/headquartersAssets.js`: PNG and product texture loading.
- `src/game/art/cartoonProducts.js`: smooth product illustrations.
- `public/industrial-ui.css`, `public/icons/industrial/`: angular UI and icons.
- `src/game/simulation/HeadquartersSimulation.js`: reception arrivals and shared departures.
- `src/game/simulation/ShipSimulation.js`: reused economy, workers, queues and lift logic.
- `src/game/data/spaceship.js`: existing simulation addresses and ownership groups.
- `src/game/data/`: existing department catalogs, descriptions, prices and unlock thresholds.
- `tests/headquarters.test.js`: save migration, shopping/restocking, access queues, geometry, clicks and camera.

Historical `ship`, `selectedShip` and `isSpaceship` identifiers remain internally
for save and UI compatibility. They no longer select spaceship artwork. The old
mall and pixel renderers are not the active scene.

Next: dedicated walk-cycle animation, richer later-department fixtures, and
clearer visual feedback when equipment upgrades. New mechanics remain deferred.
