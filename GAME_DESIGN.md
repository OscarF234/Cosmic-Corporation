# Idle Empire - Industrial Business Complex

## Vision

Build a relaxed, watchable corporation inside a side-view cutaway industrial
commercial headquarters: part factory, part warehouse, part multi-department
retail business. The business ecosystem can grow into future production areas,
utilities, wings and secondary buildings. Absurd product discoveries retain the
game's personality. Prestige and further catalogs are outside this iteration.

## Principles

- Optimization rewards experimentation; imperfect choices still progress.
- Clear silhouettes, useful equipment and readable circulation take priority.
- Keep foreground customers, workers and fixtures prominent against quiet walls.
- Compact active sections should feel intentional; expansion space has a visible
  closed or under-construction state, rather than empty unassigned floor.
- Preserve useful simulation and saves while replacing an unsuitable renderer.
- Keep JavaScript readable, simulation separate, and runtime dependencies minimal.

## Art direction

Original smooth cartoon 2D art, with confident slate outlines, clean cel shading
and warm highlights. Concrete, steel and muted windows form the neutral base.
Department accents and merchandise supply the saturation. There is no pixel
filtering, spaceship hull, space background, suburban map or overhead supermarket.
Characters have larger expressive heads and readable workwear. Simple walking
sway, idle motion, carried goods and progress bars make activity legible.

UI is structured and angular: rectangular panels, narrow borders, beveled gold
purchase buttons, slate headers and clear sans-serif typography. Upgrade panels
retain their established compact grouping and functional controls.

## Starting layout

```text
FOUNDRY HOUSE
Level 3    Crunch Central     | Lift | Plant & Maintenance
Level 2    Golden Crust       | Lift | Cosmic Sips
Level 1    Fresh Picks        | Lift | Primal Cuts
Ground     Reception / public gallery / entrance
Lower      Logistics & Supply| Lift | Operations / Control

ATELIER WORKS (purchased after the first five departments)
Level 1    Sole Society       | Lift | Aesthetic Attires
Ground     Reception / public gallery / entrance
Lower      Logistics & Supply| Lift | Operations / Control
```

The exterior is a grounded steel-and-concrete building with a flat roof, rooftop
ventilation, structural piers and a service basement. Small shop purchases fit
out existing rooms. Five stall slots per shop remain; unused sections are closed
fit-out bays. Major new buildings are deliberate purchases, not random extensions.
Only one building is displayed at a time; both continue operating.

## Department identities

- Fresh Picks: green enamel, timber produce bins and colorful back shelves.
- Primal Cuts: burgundy counters, refrigerated glass and cold-storage cabinets.
- Golden Crust: golden wood, pastry glazing and amber-lit deck ovens.
- Cosmic Sips: blue-green counters, coolers and colorful drink dispensers.
- Crunch Central: energetic orange accents, snack shelving and packaged goods.
- Sole Society: violet boutique fixtures, display platforms and footwear.
- Aesthetic Attires: rose accents, garment rails and a fitting area.

Fresh Picks, Primal Cuts and Golden Crust receive the first generated modular
fixture set. Later departments have simpler smooth fixtures to establish the
new language without building an entire new asset collection in one change.

## Preserved gameplay

One level-1 fruit stall, cashier and stocker start the business. Unlock order:
meat $100, bakery $500, beverages $2,000, snacks $8,000, footwear $32,000,
clothing $128,000. The fashion building costs $20,000 after five departments.
Department sale bonuses remain x1 through x64. All 350 products and discovery
thresholds remain, with independent product/speed levels for purchased stalls.

Customers enter reception, ride to an owned shop, queue for products, take one
item, check out and return to reception. Each building has a shared exit queue.
Stockers collect supplies on the lower level and use the same lift to replenish
missing inventory. Paid lift, worker, cashier and stall upgrades remain functional.
Advertising and paid visitor access preserve their existing costs, visitor limits
and income effects. No vehicle simulation is added.

## Scale and implementation

The camera starts near the active shop, not in a whole-building overview.
Characters are 66 world pixels tall, fixtures have readable proportions, and
unused structural gaps are compressed. Pan and zoom remain bounded to the site.
The interface remains usable on narrow screens; players pan rather than receive
microscopic figures just to fit both room columns.

HeadquartersRenderer maps the existing simulation addresses into a taller,
compact building view. Its inverse projection handles clicks. HeadquartersSimulation
reuses the existing economy/worker/lift engine and adapts only arrivals and shared
reception departures. The save key and version stay unchanged; historical ship
field names are compatibility details, not active theme or artwork.

## Validation and next scope

Check old-save round trips, shopping, one-item stock consumption, real restocking,
paid fixtures, ground-level access, elevator queues, click projection, camera
scale, fleet-to-building switching and production builds. Inspect starting,
expanded and fashion-building render previews at normal scale.

Next improve dedicated character walk cycles and individual upgrade animations,
then bring the later-department fixtures to the core set's illustration quality.
Do not add production chains, new departments or prestige until this foundation
has been evaluated.
