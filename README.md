# IdleEmpire - Canadian Factory & Business Network

Phaser, JavaScript and Vite. The main game now opens on a unified logistics map;
**Factory / Network** switches views without stopping production.

## Run and verify

From `C:\dev\IdleEmpire\IdleEmpire`:

```powershell
npm.cmd install
npm.cmd run dev-nolog
```

Open **http://localhost:8080** (Vite reports another port if occupied).
`npm.cmd test` runs regressions; `npm.cmd run build-nolog` creates `dist/`.
No new runtime dependencies were added.

Git checkpoint before this milestone: **607b209**.

## Try the milestone

1. Start fresh or import an existing save. Canada HQ automatically manufactures
   the owned products and sends them to Montreal via the home-market road link.
   Money arrives after delivery; the initial balance can be zero.
2. Drag Canada HQ onto United States. A construction preview appears. Change
   vehicle tier or equipment; inspect one-time cost versus recurring expense.
   Cancel to spend nothing, or **Confirm** to construct shared infrastructure.
   Alternatively select a location and use **Connect from this location**.
3. For sea exports, select Halifax and construct its hub. Connect Canada HQ to
   Halifax by road, then drag Halifax to Europe/Africa and choose sea freight.
   Meat needs refrigerated equipment **on every leg**. Air cargo can connect
   directly from Canada to international markets at a higher recurring cost.
4. Routes share capacity across all eligible products. Click an infrastructure
   line (or its picker) to inspect, pause, upgrade or dismantle it. All paid
   construction is recoverable; dispatched deliveries finish normally.
5. Watch production, net revenue/minute and cargo in transit. Bottlenecks jumps
   to saturated routes. Technology/product filters reduce clutter. Scroll/pinch
   to zoom, drag empty space to pan, or focus the canvas and use arrow keys.
6. Zoom out to regional, Earth and Solar System summaries of the same network.
   Corporate controls remain available: exports, freight spending cap, allocation
   priority, inventory reserve, and a one-time bulk product upgrade budget.
7. Switch to **Factory**. Click a display or scanner to upgrade its department;
   Build unlocks departments and line bays. Lift/logistics upgrades improve
   throughput/storage. All 350 products, independent levels, five-line limit,
   unlock order, hold upgrades and purchased buildings remain available.
8. Build > Save exports/imports/resets progress. Reload to verify stock, routes,
   pending deliveries, policies, money and all factory upgrades persist.

For a quick test without waiting, export a save, edit its top-level `money`, then
import it. This changes only your local game. Source starting money remains
`this.money = 0` in `src/game/simulation/ShipSimulation.js`.

## Architecture and editing

- `src/game/data/businessNetwork.js`: locations, cargo profiles, costs, capacity,
  transport tiers, production tuning and the exact CURVATURE PROPULSION name.
- `src/game/simulation/BusinessNetwork.js`: deterministic one-second production,
  stock, cheapest-path distribution, shared capacity, freight budgets and delivery.
- `src/game/simulation/EmpireSimulation.js`: existing upgrades/catalogs -> factory
  production; bulk investment; inactive buildings keep producing.
- `src/game/simulation/networkGraph.js`: pathfinding and semantic aggregation.
- `src/game/simulation/networkSave.js`, `saveGame.js`: optional network schema,
  validation and legacy migration. Existing browser key/version remain compatible.
- `src/game/ui/businessNetworkView.js`: map, drag preview/confirmation, selection,
  filters and corporate controls. `networkIllustrations.js`: original node art.
- `public/network/atlas.svg`, `public/network.css`: map artwork/responsive styling.
- `src/game/rendering/FactoryAutomationArt.js`: decorative conveyors/cargo robots.
- `HeadquartersScene.js`, `HeadquartersRenderer.js`: main scene, industrial cutaway,
  generated fixture PNGs and smooth product illustrations. No active humanoids.
- `public/industrial-ui.css`, `public/icons/industrial/`: angular controls/icons.
- `src/game/data/`: all existing product catalogs, descriptions, unlock thresholds.
- `tests/business-network.test.js`, `tests/network-view.test.js`: conservation,
  delivery, capacity, cold chain, costs, budgets, migration and real map gestures.

Legacy `ship`, `cashier`, `stocker`, `selectedShip` and related identifiers remain
internally for save/UI compatibility. In the active game these are industrial
buildings, dispatch equipment and cargo automation. Old renderers/simulations
are retained for reference and regression coverage, not selected by the main game.

## Scope and next steps

One Canadian manufacturing location, two owned building groups and four markets
are implemented. Regional clusters, Earth and Sol are real aggregate projections,
not additional playable space locations. Construction requires confirmation;
automation only distributes cargo through existing infrastructure.

Current solver prioritizes profitable eligible shipments and optional category
priority; it is not a global optimizer. Transport uses game-scaled distances and
batch arrival times. Supply/storage/cold equipment are modeled; raw-material
chains and local manufacturing costs are future work. A full browser-closed
idle calculation is not yet implemented. Inactive views/background tabs advance.
Product values and purchases persist, but revenue now follows manufacturing and
freight rather than physical customer checkout. Balance needs playtesting.

Next: regional factory + reusable blueprint, inherited group policies and budgeted
investment, then planetary logistics and eventual CURVATURE PROPULSION research.
See **GAME_DESIGN.md** for the long-term specification and boundaries.

Validation includes model/UI-controller tests and production build. Factory PNGs
in `art/previews/headquarters-*.png` are previews from recorded renderer commands,
not browser screenshots. Browser rasterization/real touch layout still needs a
manual pass at desktop and phone sizes.
