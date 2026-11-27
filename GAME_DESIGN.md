# IdleEmpire - Specialized Factories & Dynamic Markets

## Identity

**Factories provide progression and identity. Markets provide changing
opportunities. Logistics provides meaningful decisions.**

The company begins in Canada and grows into a global, planetary and eventually
interstellar corporation. Own a limited, memorable collection of specialist
factories supplying many simpler destinations. Do not build a factory in every
country or turn expansion into thousands of identical purchases. Products remain
the heart of progression: current seven departments and all 350 products survive;
roughly 30 departments with ordinary-to-cosmic catalogs are a long-term ambition.

Optimization rewards strategy without demanding constant intervention. Poor
investments are recoverable, shipping policies remain useful through demand
changes, and manual control is optional. More reach must mean more possibilities,
not more repetitive clicking.

## Factory view and specialization

Smooth colorful cartoon side-view industrial cutaway: quiet steel/concrete walls,
readable equipment, animated conveyors, cargo lifts, scanners and wheeled pallet
robots. **No humans or humanoid characters; no pixel art or spaceship hull.**
Original equipment art and strong silhouettes provide department identity.
Angular UI now uses dark navy frames, cyan/teal and violet accents, restrained
neon glows, clear typography and rigid purchase controls. World art remains colorful.

Canada HQ specializes in food/everyday goods, with +10% food manufacturing output.
Existing fashion ownership remains valid. It currently contains both saved building
groups: Foundry House and Atelier Works. These are two views of one Canadian
manufacturing location, not newly invented international factories.

Foundry House retains Fresh Picks / Primal Cuts, Golden Crust / Cosmic Sips, and
Crunch Central / maintenance. Logistics and operations support every department.
Atelier Works retains Sole Society and Aesthetic Attires. Existing unlock order,
prices, 50-product catalogs, independent line levels, speed upgrades, building
ownership and five-line limit remain. Inactive building views keep manufacturing.
Unused bays stay shuttered instead of stretching the exterior.

Potential future investments: Germany (apparel/luxury), Japan (electronics/gaming/
robotics), Brazil (agriculture/natural products), Mars (advanced industry).
Specialization bonuses encourage choices; they should not make alternatives
useless. New facilities need distinctive art, bonuses, department opportunities,
construction costs, inventory and profit accounting. None are playable yet.

## Network and infrastructure

One pan/zoom network displays factories, hubs and market destinations. Original
illustrations, color-coded capacity-weighted links, animated representative cargo,
labels, selection glows and event badges keep it game-like. Source/destination
controls supplement drag connections. Canada, recent places, route inspection and
bottleneck shortcuts avoid excessive drill-down.

A physical connection carries many categories. Construction is quoted separately
from freight expenses, with technology, quality, distance, time, capacity, sample
shipment cost and refrigerated equipment. **Only explicit Confirm spends money.**
No policy constructs expensive connections automatically.

Road, sea and air each have tradeoffs. Cargo mass, handling and cold-chain needs
change expense/capacity. Meat requires refrigeration on every leg. Quality increases
capacity and speed and improves efficiency within that transport type; air does
not become universally cheaper than ships. Routes can pause, upgrade, or dismantle
with full construction recovery. Dispatched deliveries still complete.

The home road link to Montreal supports progress from zero cash. United States,
Europe and Africa are destinations, not factories. Halifax is an optional purchased
Atlantic hub. Land freight to Halifax plus ocean freight competes with direct air.
All costs/times are forgiving fictional game values, not real logistics estimates.

## Dynamic markets

Every destination has category baseline demand, purchasing capacity, selling-price
modifiers, import fees and its own active suppliers. `MARKET_RULES.cycleSeconds`
defaults to **14,400 seconds / four real-world hours**. A saved seed and saved clock
origin drive deterministic keyed noise, slow trends and smoothly interpolated
fluctuations. Reloading does not reroll demand. New cycles evolve opportunities;
modest price changes and limited slowdowns preserve viable ordinary routes.

Data-driven temporary events include Food Festival, Fashion Boom, Supply Shortage
and Economic Slowdown. Definitions specify category lists, demand/price factors,
duration and color. Seeded schedules give events a start/end and affected market;
short ramps avoid abrupt shocks. Map badges and market panels expose active events.
Forecasts show only rising/easing/steady tendencies, not complete future prices.

Purchasing capacity is measured in aggregate units per cycle, both by category
and across the market. A short replenishing demand allowance prevents an entire
cycle being sold instantly. Dispatch reserves remaining demand across **all**
suppliers. Extra goods stay in inventory; no forced dumping or huge oversupply
penalty. Trend changes can pause new orders without undoing promised deliveries.

## Standing suppliers and automatic logistics

Shipping assignments are separate from infrastructure. Each instruction contains:
factory ID, market ID, category, optional exact product, policy, destination priority,
output share / quantity cap, and minimum net profit. One factory can supply many
markets; a market can accept many factories. Multiple products share physical routes.

Policies:
- Demand responsive: automatically fill demand up to a percentage of factory output.
- Fixed maximum: ship at most a configured quantity per simulated minute.
- Excess inventory: use stock left after higher-priority instructions.
- Every policy checks positive margin, inventory, cold chain, shared route capacity,
  remaining market demand, corporate reserve and freight budget.

The deterministic dispatcher ranks explicit priorities and category preferences,
then profit. It chooses cheapest eligible paths through existing infrastructure;
it is not a global optimizer. Percentage limits are maximum allocations, not promises
or guaranteed equal shares. Unused quota is harmless. All unfinished goods remain
available, and standing instructions survive demand cycles and reloads.

New markets require supplier assignments after infrastructure construction. The
home market has starter excess policies so a fresh company works immediately.
Importing the earlier network save automatically preserves its connected exports.
Players can inspect, edit or remove instructions without rebuilding physical routes.

## Production, costs and accounting

`EmpireSimulation` converts the existing purchased equipment/catalog state into
production descriptors. Canada food bonuses and machinery levels affect rates.
Line speed, dispatch scanners, cargo handling and lift speed improve throughput;
capacity upgrades enlarge numerical storage. The warehouse is shared across lines.
Production pauses at capacity. World displays and portraits show current recipes.

Stock carries weighted manufacturing value and operating cost; later upgrades do
not reprice old stock. Delivery quotes lock selling price, freight, production cost
and import fees when dispatched. Arrival credits **gross revenue minus all costs**
once. Operating cost is a configurable percentage of manufactured base value and
is accounted when sold; there is no wage/debt drain on a paused factory. Costs of
unsold stock remain attached to inventory. This is a simplified, forgiving economy.

The market panel shows current demand/trend, price estimates, remaining cycle
units, purchasing capacity, inbound products, active/potential suppliers, shipping
capacity and net margin. Empire overview shows production, delivered net income,
factory accounts, strongest markets, underserved markets, bottlenecks and events.

## Architecture, time and saves

| Responsibility | Owner |
| --- | --- |
| Catalogs, product progression and equipment purchases | Existing department/upgrade systems |
| Production and specialization | EmpireSimulation + factoryProfiles |
| Numerical stock, routes, capacity, dispatch and revenue | BusinessNetwork |
| Seeded demand, events, reservations and forecasts | MarketEconomy |
| Supplier instructions and quota state | ShippingAssignments |
| Cheapest paths / semantic grouping | networkGraph |
| View and controls | Phaser factory renderer + DOM/Canvas network UI |
| Save validation/migration | networkSave + saveGame |

Production/delivery advance in deterministic one-second numerical ticks; five-second
arrival buckets aggregate cargo. There are no physical box/vehicle simulations.
Noise/event schedules and reservation totals are cached without changing results.
A saved wall timestamp and pending-absence counter resume closed-session idle time
in bounded chunks. Catch-up retains unfinished work in saves and blocks purchases
until the backlog finishes, preventing new upgrades from applying retroactively.
There is no offline income cap. Very long absences take time to process; batch
fast-forward is future work. Active/inactive views use the same simulation clock.

Browser key/top-level save version stay compatible. Optional network schema v2
adds demand seed/clock, cycle reservations, supplier policies, separate expense
accounts, wall time and pending offline work. Old factory and v1 network saves
migrate without losing balances, catalogs, upgrades or built routes. Historical
market net is retained on migration; pre-milestone market expense detail is not
reconstructed. Exports/imports/reset remain in Build > Save.

## Semantic zoom and long-term scope

The same graph groups locations into regions, then Earth, then Sol. Nodes retain
factory/region/planet/system IDs; links aggregate capacities and hide internal
connections. Higher-level corporate policies remain available without drill-down.
Current Earth/Sol nodes are summaries, not new playable space content.

Later add Lunar/Martian markets before requiring local factories. A Martian facility
is a major investment, weighed against costly imports. Orbital hubs, planetary
specialization and transport types extend the existing factory-market model.

Interstellar trade requires **CURVATURE PROPULSION**. Energy, aerospace, research,
space manufacturing and corporate milestones make it a major breakthrough.
It unlocks capabilities without resetting the corporation. Star systems become
summarized networks supplied by a small strategic factory portfolio. Routine
management stays automatic. No galaxy, research tree or prestige is implemented.

## Next milestones

1. Balance/playtest Canadian production, forecasts, allocations and market clarity.
2. Add a distinctive German specialist factory as a meaningful purchase, with
   independent inventory/department configuration and direct supplier selection.
3. Add more discoverable destinations and richer production machines; improve
   recommendations, forecasts and long-absence fast-forward after measurement.
4. Add planetary destinations and specialized interplanetary infrastructure.
5. Implement research and CURVATURE PROPULSION, then aggregated interstellar trade.

Reusable configurations and inherited group policies remain useful later, but
hundreds of cloned factories are no longer a design goal. No new departments or
factories have been added simply to inflate content in this milestone.
