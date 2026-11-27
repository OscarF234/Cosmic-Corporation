# IdleEmpire - Scalable Business Network

## Identity and guiding rule

Small Canadian company -> global corporation -> interplanetary enterprise ->
interstellar business empire -> galactic conglomerate.

**More expansion means more possibilities, not more repetitive clicking.**
Products remain the heart of the game. Around 30 eventual departments each have
roughly 50 ordinary, exotic, futuristic, mythical and cosmic discoveries. The
current seven catalogs and their 350 products remain intact. Optimization is
rewarding, experimentation is recoverable, and imperfect networks still earn.
Players increasingly set strategy while routine production/distribution runs.

## Two complementary views

**Factory:** smooth cartoon side-view industrial cutaway. Department-colored
machinery, conveyors, cargo lifts, product illustrations, scanners and low wheeled
pallet robots provide activity. No humans or humanoid characters. Backgrounds
stay subdued; interactive equipment has strong silhouettes. UI keeps angular
frames, structured spacing and beveled buttons. Existing generated fixture PNGs
and smooth product art are reused. There is no active pixel-art spaceship.

Foundry House: Fresh Picks / Primal Cuts on level 1; Golden Crust / Cosmic Sips
on level 2; Crunch Central / maintenance on level 3; outbound shipping at grade;
logistics and control below. Atelier Works retains footwear/clothing ownership
and upgrades. Both buildings currently belong to **one Canada HQ manufacturing
location** and run even when their view is inactive. Shops fit out existing bays,
up to five production lines, without stretching the exterior.

**Business Network:** a single pan/zoom canvas with illustrated location nodes,
capacity-weighted infrastructure links and representative moving cargo markers.
Filters show technology or a particular product without multiplying routes.
Shortcuts expose Canada HQ, recent locations, infrastructure and bottlenecks.
Keyboard/select controls supplement dragging; the sidebar works on small screens.

## First implemented milestone

- Canada HQ manufactures all owned departments numerically, once per second.
- A built-in refrigerated road connection to the Montreal home market lets a
  zero-balance company earn immediately. It can be paused but not dismantled.
- United States, Europe and Africa are markets with different prices/demand.
- Halifax is a purchasable Atlantic hub: connect by road, then build sea freight
  to Europe/Africa. Direct air cargo is a faster, more expensive alternative.
- Drag a connected node to a destination (or use source/destination controls).
  Preview construction, distance, vehicle tier, capacity, time, cold equipment
  and a sample shipment expense. **Only Confirm spends construction money.**
- Infrastructure carries multiple departments. Refrigerated meat cannot use
  standard links. Cargo mass, handling and refrigeration change freight costs
  and capacity use. Quality tiers change speed, efficiency and capacity.
- Production fills a shared factory warehouse. Existing stock retains its
  manufacturing value when later product levels are upgraded.
- Automatic dispatch finds cheapest eligible paths and chooses profitable markets
  against demand, available stock, remaining shared capacity and a freight budget.
- Deliveries arrive in aggregated accounting batches and credit sale proceeds
  minus freight exactly once. Construction and recurring expenses are separate.
- Pause, upgrade or dismantle routes. Dismantling refunds all paid construction
  and capacity upgrades; dispatched deliveries finish. No loans or penalties.
- Corporate policies control international exports, freight budget per simulated
  minute, allocation priority and warehouse reserve. Manual group investment
  upgrades lowest-level lines within a one-time spending cap. It never purchases
  infrastructure or departments automatically.
- Existing factory upgrades still work: line speed changes production; dispatch
  scanners add throughput; cargo handling/lift speed boosts throughput; cargo
  capacity expands numerical warehouse space. Legacy save identifiers are retained.
- Saves persist stock, transit, budgets, clock fraction, revenues and routes as
  optional versioned network state, with validation. Old factory saves migrate.

These are fictional, accelerated game costs/times, not real logistics estimates.
A unit is an aggregate production quantity and can be fractional.

## One map and semantic zoom

All displayed clusters derive from **one graph**, with original member IDs:

| Scale | Display | Management |
| --- | --- | --- |
| Local | Factories, markets, hubs, individual infrastructure | Direct construction and inspection |
| Earth | Regional clusters, combined capacities | Corporate policies and group investment |
| Planetary | Earth aggregates every current location | Same controls, optional drill-in |
| Interstellar | Sol aggregates every current location | Same controls, optional drill-in |

Only Earth locations are implemented. Earth/Sol are summaries, not playable space
content. Zooming changes detail, never simulation ownership or accuracy. Internal
cluster routes are hidden; intercluster capacities sum. Future region/planet/system
anchors and spatial clustering should extend this projection without duplicating
the economy. Future nodes must retain stable factory/region/planet/system IDs.

## Architecture and deterministic economy

`BusinessNetwork` owns numerical inventory, market demand, infrastructure,
capacity allocation, aggregated transit and revenue. `EmpireSimulation` adapts
existing departments/upgrades into production descriptors. `networkGraph` handles
pathfinding and semantic grouping. The DOM/Canvas network view and Phaser factory
renderer read those models; visual animation never determines delivery accuracy.

The first solver is deliberately straightforward deterministic Dijkstra plus
priority/margin allocation, not a global optimizer. Stable one-second ticks and
five-second arrival buckets avoid simulating boxes or vehicles individually.
Factory stock has a finite capacity; production pauses when full. The freight
budget limits newly committed expenses per simulated minute; charges settle on
arrival. Turning down a budget does not cancel existing commitments.

Current scale is small. Before large deployments: cache topology/cargo paths,
batch production descriptors, use dirty aggregate summaries, and benchmark many
factories. Preserve deterministic ordering and conservation tests. Only optimize
measured costs. Simulate inactive factories numerically, without their scenes.

## Progressive automation and blueprints (planned)

Early: discover products, choose individual equipment upgrades and a few routes.
Midgame: automatic distribution, regional policies, reusable factory blueprints,
bulk department investment and bottleneck suggestions.
Late: budgeted automatic construction/capacity upgrades, regional expansion,
planetary specialization and corporate investment policies.
Endgame: systems are strategic business regions, managed with a handful of goals.
Individual facility control remains optional at every stage.

Blueprints will contain department/product IDs, machinery layout/configuration,
target levels, production priorities, shipping needs and automation settings.
They describe desired configuration, never copied money/inventory. Preview local
construction cost and regional/resource modifiers before manual placement or an
explicitly enabled budget policy commissions them. Partial affordability should
produce a clear staged plan, not irreversible losses or hundreds of clicks.

Policy scopes will resolve department -> factory -> region -> planet -> system
-> corporation. Local overrides inherit sensible defaults. Budgets and permissions
must prevent expensive automated construction unless expressly enabled. Higher
scopes provide summed production, revenue, shortages and export capacity without
forcing routine drill-down. Alerts should surface actionable exceptions.

## Earth, space and Curvature Propulsion (planned)

Expand Earth coverage to South America, East Asia and Oceania, with distinct
resources, costs, infrastructure and demand. Compare exporting with expensive
regional manufacturing; both should be viable. Mature Earth should automate
before Moon, Mars and orbital distribution become important. Planets can specialize.

Interplanetary freight uses conventional advanced spacecraft. Interstellar trade
is gated by the exact technology name **CURVATURE PROPULSION**. Its breakthrough
requires major energy, aerospace, research, space-manufacturing and corporate
milestones. It opens systems, advanced freighters and products while preserving
the corporation. It is **not a prestige reset**. The current route validator keeps
interstellar routes unavailable; research and space nodes are not implemented.

At galactic scale, invest in a system manufacturing hub and strategic policies,
not hundreds of identical factory purchases. Optional future prestige must not
replace this capability progression or erase the mature network by necessity.

## Next milestones and present limits

1. Balance the Canadian production/export loop; improve throughput/inventory
   inspection and automate low-risk allocations with understandable explanations.
2. Add one regional factory, local cost modifiers and blueprint preview/placement;
   generalize group selection and costs beyond the current single factory.
3. Regional inherited policies, exception alerts, explicit budgeted automation,
   measured graph/performance improvements and closed-session idle accounting.
4. Lunar/Mars/orbital expansion and planetary aggregate controls.
5. Research milestones, CURVATURE PROPULSION, systems and interstellar coordination.

No blueprint placement, autonomous construction, space facilities, research or
new departments are part of this milestone. No raw-material input chain or
material production cost is modeled yet; recurring expenses currently mean freight.
Full browser-closed offline earnings are not implemented; background tabs and
inactive building views continue through the shared clock. Bulk product investment
has a 1,000-upgrade safety limit per action. The new production/freight balance
needs playtesting; preserved product prices do not imply identical old shop income.
