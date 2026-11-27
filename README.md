# IdleEmpire - Specialized Factories & Dynamic Markets

A Phaser / JavaScript / Vite idle manufacturing game. One memorable Canadian
factory supplies many destinations through shared logistics infrastructure.
Factory art is smooth cartoon 2D with machinery and no humanoids. UI is now dark,
angular and accented with restrained cyan, teal and violet neon glows.

## Run

From `C:\dev\IdleEmpire\IdleEmpire`:

```powershell
npm.cmd install
npm.cmd run dev-nolog
```

Open **http://localhost:8080** (or the port Vite prints).
`npm.cmd test` runs regressions; `npm.cmd run build-nolog` creates `dist/`.
No runtime dependencies were added.

Git checkpoint immediately before the specialized-market changes: **f691392**.
Earlier original-project checkpoint: **607b209**.

## Test the playable milestone

1. Start or import an existing save. Canada HQ manufactures owned products and
   exports to Montreal through a starter refrigerated road link, earning from $0.
2. On **Network**, drag Canada HQ onto United States or Europe. Check source,
   destination, technology, construction price, capacity, delivery time and freight
   estimate. Road suits local trade; air reaches overseas. **Cancel** spends nothing;
   **Confirm** purchases infrastructure and opens the destination panel.
3. In that market panel choose Canada HQ, a department or exact current product,
   a standing policy and priority. Inspect estimated unit profit including freight,
   production and import fees. **Save supplier assignment** starts automatic exports.
   Infrastructure alone does not opt a new market into supply.
4. Try fixed maximum units/minute, a share of factory output, or excess inventory.
   Edit/remove suppliers without rebuilding routes. Remaining demand, inventory,
   shared capacity, cold equipment, budgets and positive margin constrain shipments.
5. For cheaper ocean freight, construct Halifax, connect Canada by road and Halifax
   to Europe/Africa by sea. Meat needs refrigeration on **every** leg. Assign suppliers
   to those destinations. Higher-priority destinations receive available goods first.
6. Click markets to compare category demand, limited forecasts, price estimates,
   current suppliers, inbound products and delivered revenue/cost/net breakdowns.
   Four-hour cycles and occasional event badges create opportunities. No reroll
   occurs on reload, and in-flight prices remain locked through demand changes.
7. Scroll/pinch to zoom, drag empty map space to pan, or focus the canvas and use
   arrows. Region/Earth/Sol summaries aggregate the same graph. Recent places,
   route picker, Bottlenecks, Empire overview and corporate policies stay accessible.
8. Switch to **Factory**. Existing departments, all 350 products, independent line
   levels, five-line limit, hold upgrades, Build and Manage remain. Click machines,
   cargo lift, supply room or control room for upgrades. Both building views produce.
9. Build > Save exports/imports/resets progress. Reload after a break: production,
   demand cycles, pending shipments, policies, stock and balances resume, with a
   catch-up notice for longer absences. Purchases wait until catch-up completes.

To test expansion quickly, export a save, edit top-level `money`, then import.
To observe cycles quickly in a test save, change `network.markets.cycleSeconds`
to `120`. Production defaults remain four hours; saved games retain their configured
interval. Changing it is a local tuning/test action and re-bases cycle reservations.

## Editing and architecture

- `src/game/data/markets.js`: four-hour interval, demand/trend/event tuning, regional
  baselines/import fees, Canada specialization and operating-cost rate.
- `src/game/data/businessNetwork.js`: location nodes, road/sea/air tuning, cargo
  profiles, capacities, manufacturing/warehouse coefficients.
- `src/game/simulation/MarketEconomy.js`: saved seed/clock, smooth demand, temporary
  events, limited forecast and shared cycle purchasing reservations.
- `src/game/simulation/ShippingAssignments.js`: category/product supplier policies,
  priorities, allocation percentages and per-minute limits.
- `src/game/simulation/BusinessNetwork.js`: inventory, eligible routing, shared
  capacity, dispatch, locked transit quotes, profit ledgers and offline chunks.
- `src/game/simulation/EmpireSimulation.js`: existing catalog/equipment state to
  production descriptors; specialization, inventory and bulk product investment.
- `src/game/simulation/networkGraph.js`: Dijkstra and semantic aggregation.
- `src/game/simulation/networkSave.js`, `saveGame.js`: validation and legacy migration.
- `src/game/ui/marketManagement.js`: compact market and supplier controls.
- `src/game/ui/businessNetworkView.js`: map input, construction preview/confirmation,
  selectors, filters, overview, corporate controls and event badges.
- `public/neon-ui.css`: dark/neon skin for network, upgrade, build and management UI.
- `public/network.css`, `public/network/atlas.svg`: responsive map layout/base art.
- `src/game/rendering/HeadquartersRenderer.js`, `FactoryAutomationArt.js`: industrial
  cutaway, fixture art, current products, conveyors, cargo lifts and pallet robots.
- `src/game/data/`: preserved product catalogs, descriptions and unlock requirements.

The UI never calculates income or reserves shipments. The centralized numerical
simulation owns those operations; cargo animations only represent it. Historical
ship/cashier/stocker identifiers remain internal compatibility keys for buildings,
dispatch equipment and cargo automation. Old people renderers are inactive.

## Current scope and limits

One playable Canada factory includes the two preserved building groups; there is
no factory at every market. All seven current departments remain usable. Canada
has +10% food output. Germany/Japan/Brazil/Mars facilities are future investments,
not fake selectable factories. The logistics model supports multiple supplier
factories, covered by tests; buying/configuring a second facility is next.

Markets have finite category and total unit capacity per cycle. Unsold products
stay in the warehouse. Every shipment must have positive estimated profit and
meet its assignment's minimum. Operating expense is attached to stock and deducted
when sold; no fixed wage/debt drain exists. Freight budgets cover newly committed
freight; imports/production costs are separately accounted at delivery. Costs,
travel times and units are fictional game tuning. The balance needs playtesting.

Earlier factory and network saves migrate. Network schema v2 persists seed, clock,
reservations, suppliers, inventory/transit, expense accounts, wall time and pending
catch-up. Imported old market net survives; old per-market cost breakdowns cannot
be reconstructed. Full simulation snapshots stay deterministic after reload.
Closed-session catch-up is exact one-second accounting in bounded chunks; very
long absences can take time. Bulk investment currently caps at 1,000 upgrades/action.

The dispatcher is a priority/profit heuristic, not a global optimizer. No raw
material chains, extra factories, discoverable market gates, space facilities,
research or prestige were added. Curvature Propulsion remains the exact planned
interstellar milestone, preserving the corporation rather than resetting it.

Next: a German specialist factory with independent manufacturing and a distinctive
world theme; more destinations after that. See **GAME_DESIGN.md** for the updated
few-factories/many-markets design.

Model and real UI-controller tests cover demand stability/events, two-factory
shared demand, assignment editing, conservation, margin/capacity limits, cold chain,
save migration and offline continuation. Factory render-command PNGs in `art/previews/`
are layout previews, not browser screenshots. Real browser/touch rasterization still
needs a manual visual pass.
