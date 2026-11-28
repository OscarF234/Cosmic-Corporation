# IdleEmpire - Planet Hubs, Markets and Logistics

## Identity and player experience

Unique factory hubs -> exciting products -> changing market opportunities ->
logistics decisions -> colonization -> a larger space corporation.

Start on the fictional planet **Aster Vale**, never Earth. A small collection of
memorable colony factories supplies many simpler destination markets. Each planet
has **one main factory complex, one integrated spaceport and one network node**.
Factory wings are internal views of the same hub, not additional map locations.

More expansion must mean more possibilities, not more repetitive clicking.
Standing policies handle routine distribution. Optimization rewards strategy;
unprofitable shipments wait, investments are recoverable and imperfect layouts
remain viable. Players make major construction/colonization decisions explicitly.

## Current playable milestone

- Aster Vale: hydroponics/everyday goods, +10% food manufacturing output, one port.
- Luma Exchange: nearby starter destination with a free refrigerated shuttle link.
- Kite Anchorage: cargo consortium requiring a one-time trading-access contract.
- Helio Bazaar: everyday goods market.
- Velour Arcade: premium trading station.
- Ember Caravan: frontier market flotilla.

All are in **Lumen Reach**. Stations are destinations, not additional owned planets
or factory hubs. No colonization purchase is simulated yet. System identity and
single-hub validation support a later, meaningful second colony milestone.

## Departments and production

Preserve the existing seven departments and 350 products:
Fresh Picks, Primal Cuts, Golden Crust, Cosmic Sips, Crunch Central, Sole Society
and Aesthetic Attires. Existing unlock order, costs, independent product levels,
processing upgrades, five-line limit and hold-to-upgrade behavior remain.

Provision Works contains paired food floors; Atelier Wing contains footwear and
clothing within the same complex. Cargo automation, scanners, lifts and production
lines influence aggregate manufacturing/storage. Both wings produce while inactive.
Specializations are bonuses, not restrictive category bans.

Factory rendering is a compact 2D side-view cutaway. Automated machinery,
conveyors, cargo lifts, products and low wheeled pallet systems provide motion.
**No humans, humanoid robots, pixel art, shopping crowds or spaceship hull.**
Rooms appear at a readable scale; construction reveals additional floors and
purchased lines expand usable floor space. The camera pans rather than shrinking
all future content into one tiny screen.

## Markets and demand

Markets have category baselines, prices, import fees and finite purchasing capacity.
Demand combines deterministic gradual trends, bounded fluctuations and temporary
category events. The saved seed plus elapsed real-world game clock determines
four-hour cycles; reloads cannot reroll demand. Forecasts show limited trend direction.

Events are data-driven: Food Festival, Fashion Boom, Supply Shortage, Economic
Slowdown and Luxury Craze. Definitions specify categories, duration, demand and
price effects; the scheduler supplies market identity/start/end. Future categories
can add Technology Rush without changing the scheduler.

Reserve demand at dispatch across all suppliers. In-flight shipment prices lock.
No infinite full-price sales: excess inventory waits when demand, route capacity,
budgets or profitability disallow dispatch. Combined suppliers share remaining
market demand. No destructive oversupply penalties are required.

## Infrastructure and shipment assignments

Infrastructure is a shared physical connection, independent of products. Create it
by dragging between nodes, inspect the quote, then Confirm or Cancel. Quotes show
technology, range, construction cost, capacity, delivery time and sample freight.
Cargo shuttles favor short-range low-cost trade; bulk freighters carry more cargo;
express couriers trade expense for speed. Cold-chain requirements apply on every leg.

A shipment assignment selects factory, market, category or current product,
priority, allocation/quantity and minimum profit. Standing policies adjust to demand,
maintain a fixed maximum rate, or allocate excess. Routing uses existing eligible
connections; automation never buys expensive infrastructure without a future explicit
budget policy. Routes can be paused, upgraded or dismantled with investment recovery.

Production, inventory, operating cost, freight, imports and delivered net revenue
are centralized numerical calculations. Visual cargo is representative, not an
individual package simulation. Offline progress resumes the same calculations.

## Map, UI and visual direction

A fullscreen space network is the primary navigation surface. Smooth pan/zoom,
illustrated planet/station nodes, colored capacity-weighted routes, cargo markers,
events, hover/selection glows and clear labels support strategic play. Wider scales
aggregate the same graph into sectors/system/network groups. Future distant systems
must retain policy controls without forcing planet-by-planet menu traversal.

A compact sidebar shows active categories first, small portraits, market reports,
suppliers and profitability. Overview, investment and distribution are collapsible.
Enter the factory from Aster Vale; return via Trade network. No bottom view tabs.
Keep angular/beveled dark navy UI with restrained cyan, teal and violet glows.

Use smooth, dimensional, product-first cartoon artwork. Machines are joined
rectangular modules with subtle bevels, quiet solid bodies, dark product chambers
and a few integrated neon accents. Reuse panels, windows, vents, pipes, light strips
and conveyors. Products are the detailed visual stars, displayed prominently in
machine windows rather than floating as small labels above decorative equipment.

Department identity comes from silhouette, accent color and one or two signature
modules: green/cyan produce chamber, pink chilled case, amber oven/storage unit,
turquoise twin liquid tanks, orange/lime hopper-packager, purple/cyan fabrication
plinth, and magenta/blue garment press. Structural room backgrounds stay subdued.
No noisy illustrated room walls or detailed machine PNGs are used in the active
factory. Planet and station artwork remains separate from this equipment style.

## Persistence and implementation boundaries

Preserve outer save keys, money, department upgrades and product catalogs. Network
version 3 migrates Earth-era nodes/vehicles to their fictional equivalents while
preserving numerical investments, stock, assignments, seed/clock and transit quotes.
Keep migration separate from world data, simulation, rendering and UI.

Current scope is one working colony, five markets, shared infrastructure, standing
suppliers, deterministic demand/events, numerical profits and aggregated controls.
No new departments, entire galaxy, factory blueprints or expansive policy framework
is required for this milestone.

## Next milestones

The Fresh Picks presentation milestone now separates actual manufacturing,
dispatch and paid delivery events. Product scans/pop, small particles, cargo signals,
named sale receipts and delivery-only cash feedback illustrate this loop. Compact
stock/transit, rolling delivered profit, explicitly potential income and unlock
progress make the source of money inspectable in the world. Effects never award
cash or drive production. Other departments will adopt distinct animation patterns
after Fresh Picks is evaluated. Reduced effects, volume/mute, pooling, cooldowns,
coalescing and no screen shake remain requirements. Synthesized audio is temporary.

1. A second visually distinct colonizable planet: significant explicit cost, one hub,
   independent production/storage, specialization and supplier comparisons.
2. More deliberate department machinery and destination identities; transport
   efficiency/capacity choices and clear bottleneck feedback.
3. Budgeted automation, group investment targets and reusable factory policies,
   driven by actual player repetition rather than speculative abstractions.
4. Interplanetary network growth, mature-colony aggregation and additional markets.
5. **CURVATURE PROPULSION**: a major research/infrastructure breakthrough enabling
   interstellar freight without prestige resets or loss of the existing corporation.

Large networks should become more strategic, not more demanding to operate.
