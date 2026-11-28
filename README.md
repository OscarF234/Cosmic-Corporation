# IdleEmpire - Aster Vale Trade Network

A Phaser / JavaScript / Vite idle space-business game. Start on **Aster Vale**, a
fictional colony in Lumen Reach. One factory complex and its integrated Vale
Spaceport supply several orbital destination markets. Fewer memorable production
hubs, many markets, and standing logistics policies keep expansion manageable.

## Run

From `C:\dev\IdleEmpire\IdleEmpire`:

```powershell
npm.cmd install
npm.cmd run dev-nolog
```

Open **http://localhost:8080**, or the port Vite prints.
`npm.cmd test` runs regressions. `npm.cmd run build-nolog` builds `dist/`.
No runtime dependencies were added.

Checkpoint before this planet migration and visual pass: **21b8a50**.
Earlier working-network checkpoints: `f691392` and `607b209`.

## Test the playable milestone

1. The fullscreen network starts at Aster Vale with a free refrigerated shuttle
   connection to **Luma Exchange**. Fresh Picks produces and earns automatically.
2. Drag Aster Vale to **Helio Bazaar** or **Velour Arcade**. Inspect construction
   cost, freight estimate, delivery time, capacity and cold-chain equipment.
   Cancel spends nothing; Confirm purchases infrastructure. Short-range shuttles,
   high-capacity freighters and fast couriers have different tradeoffs.
3. Click a connected market. Select goods and save a supplier assignment. A route
   alone does not automatically add a new market to the shipping policy. One link
   carries multiple categories using shared capacity. Meat needs refrigeration on
   every leg. Market demand and purchasing capacity are finite.
4. Try Adjust to demand, Fixed maximum/minute, and Allocate excess inventory.
   Edit priorities and minimum profit. Inventory, route capacity, freight budget
   and demand limit dispatch; unprofitable/excess goods stay in storage.
5. Inspect delivered revenue, freight, operating costs, import fees, net profit,
   inbound products, demand trends and events. Four-hour demand is deterministic
   from the saved seed and clock; reload does not reroll it. In-flight prices lock.
6. Scroll/pinch to zoom, drag empty space to pan, or focus the canvas and use arrow
   keys. Wider views aggregate destinations into sectors and the same star-system
   network. Recent locations, route inspection and bottleneck shortcuts remain.
7. Select Aster Vale and choose **Enter Aster Vale factory**. Click a production
   line, scanner, cargo lift, automation room or hub control to upgrade. Build
   retains department purchases and factory-wing access. Manage switches wings.
   **Trade network** returns to the map; there are no bottom Factory/Network tabs.
8. Sidebar portraits are compact. Active departments appear first; **All 7
   departments** reveals the full demand/supplier list. Corporate distribution,
   empire overview and group investment are collapsed until needed.
9. Build > Save exports/imports/resets progress. Old Earth/Canada saves migrate
   locations and vehicles while retaining money, products, upgrades, inventory,
   assignments, route investments and in-flight quotes. Offline time resumes
   numerical production and deliveries; longer absences process in chunks.

For quick testing, export a backup, edit top-level `money`, and import it. To test
short demand cycles, change `network.markets.cycleSeconds` to `120` in a test save.
The production default is four hours. Changing the cycle duration re-bases demand
reservations, so use a disposable test save.

## Architecture and tuning

- `src/game/data/planets.js`: colony identity, single factory/port, specializations.
- `src/game/data/businessNetwork.js`: destinations, transport tiers, cargo classes,
  range, capacity and manufacturing/warehouse coefficients. Distances are fictional
  lane units. Historical `*Km` API field names remain internal compatibility keys.
- `src/game/data/markets.js`: four-hour demand interval, gentle trends, baselines,
  purchasing capacities, fees, operating costs and temporary event definitions.
- `src/game/simulation/MarketEconomy.js`: deterministic demand and reservations.
- `src/game/simulation/ShippingAssignments.js`: supplier/category/product policies.
- `src/game/simulation/BusinessNetwork.js`: inventory, routing, shared capacity,
  dispatch, locked shipment quotes, revenue/expense ledgers and offline chunks.
- `src/game/simulation/EmpireSimulation.js`: preserved equipment/catalog progression
  becomes numerical production. No human or humanoid agents are simulated.
- `src/game/simulation/planetMigration.js`, `networkSave.js`, `saveGame.js`: migration
  and validation. The outer save version/storage key remain unchanged; current
  network state is version 3. Existing versions 1 and 2 are migrated on import/load.
- `src/game/simulation/networkGraph.js`: pathfinding and semantic aggregation of
  the same underlying graph, without separate economies at each zoom level.
- `src/game/data/planetFactory.js`, `rendering/PlanetFactoryRenderer.js`: compact
  department layout, modular art assembly, cargo/conveyor animation and hit targets.
- `src/game/ui/businessNetworkView.js`, `marketManagement.js`: map gestures, explicit
  route confirmation, compact market controls and aggregated management.
- `public/neon-ui.css`: angular dark frames with cyan/teal/violet accents.

The centralized simulation determines income, inventory and shipping. Animations
represent that numerical state and never determine economic accuracy. Historical
ship/cashier/stocker identifiers remain internal contracts for saved building wings,
scanners and cargo automation. Legacy scene code is retained but inactive.

## Art and current limits

Generated **actual PNG assets** using the built-in `image_gen` tool: Aster Vale,
orbital station, hydroponic production line, modular wall and matching landscape.
Runtime textures are in `public/assets/aster-vale/`; originals are in
`art/source/aster-vale/`. Full prompts and provenance: `art/aster-vale-prompts.json`.
These are smooth cartoon images, not pixel art. Furniture, products and walls stay
separate layers; no whole-room flattened illustration replaces interactions.

The active factory now uses **product-first modular machinery** for all seven
departments. Shared beveled panels, dark display chambers, pipes, vents and a few
neon strips form distinct silhouettes. Detailed product textures sit inside each
machine at 56-70 world pixels (previously 36), rasterized at 128px for smooth zoom.
Walls are quiet structural panels; the exterior landscape is subdued. Detailed
old room/machine PNGs remain archived but are not loaded by the active factory.
Destination markets still share one station sprite.

Edit `src/game/art/modularMachines.js` to change:

- `machineThemes`: body, bevel, neon and secondary accent colors per department.
- `machineDesigns`: local rectangular part recipes within a 180 x 112 unit.
- Each design's `product`: product position and size inside its window.
- Shared helpers: panel bevels, light-strip glow and conveyor style.

Products use the existing `cartoonProducts.js` collection. Room structure and hit
targets remain in `PlanetFactoryRenderer.js` and `planetFactory.js`. The art recipes
contain no economy settings. Layout previews under `art/previews/planet-factory-*.png`
replay renderer commands; they are not browser screenshots. The checkpoint before
this modular art pass is **52f4814**.

One playable colony includes Provision Works and Atelier Wing inside the **same
factory hub**. There is no separate factory at each market, second colonizable
planet, full galaxy, product loss during transit, or automatic infrastructure
construction. The model and supplier interface accept multiple factories, but the
current playable production provider is Aster Vale only. Market-first controllers,
unique-planet hub validation and system IDs prepare the next step.

Recommended next milestone: a distinct second colonizable planet with an explicit
construction investment, independent department/inventory progression, local bonuses
and visible supplier comparison. Later: more destination art, transport upgrades,
planet-scale aggregates and **CURVATURE PROPULSION** for interstellar connections.
It unlocks capabilities without resetting the existing corporation.
