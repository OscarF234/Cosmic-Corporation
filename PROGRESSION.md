# Progression: campaign and department comebacks

The current balance is progression version 3. Products remain the main reward,
but a world now needs a developed local economy before opening the next one.
The opening should offer frequent purchases and discoveries while keeping each
world a distinct chapter. This is an initial balance for player tuning.

The easier pacing pass keeps existing product levels and expedition requirements.
It lowers upgrade, breakthrough, shipping and expansion costs instead of adding
income inflation. Existing saves receive the cheaper prices immediately.

## What the player sees

The main panel shows delivered income, waiting goods, the selected product and
its next discovery. Potential income and in-transit quantities sit inside a
closed **Production & shipping details** disclosure. Upgrade rows show their
direct improvement, without another potential-income estimate on every row.

A single campaign goal leads through Orange, Golden Crust, Croissant, its first
breakthrough, and the Mars expedition. Clicking it selects the relevant world
and department. Later departments appear after the previous one opens. Cargo
controls appear at product level 25; engine controls appear at fleet level 3.
Research opens from the HUD. The discovery map starts with Venus and a Mars
preview. Establishing Mars reveals Europa; establishing Europa reveals Aurora,
Cinder and Elysium together on separate outer orbits. Previously owned outer
worlds remain visible when loading older saves.

The camera fits only revealed orbital bands, so zooming out cannot expose an
empty full-size map at the start. Each planet purchase also increases the
zoom-in limit. Revealing a wider frontier refits the view; later purchases
within the revealed frontier preserve the current camera position. Reset and
prestige restore the opening bounds. Revealed worlds can be inspected before
Curvature research, while their purchase buttons retain research and expedition
requirements. The rules live in `src/cosmic/mapProgression.js`.

## Smaller earnings and a longer product ladder

The first Apple is worth $0.75 rather than $5. The initial production rate is
still 0.7 units/sec. Manufacturing and departures do not credit cash; the first
arrival delivers 2.8 Apples for $2.10 after ten seconds.

Active department multipliers are now close together: fruit 1, bakery 1.6,
clothing 2.4, meat 2, footwear 2.8, snack 2.2, beverage 2.5, frost 3 and toy 3.5.
This removes the old 64-times clothing advantage. World factors remain separate.

Discovery levels begin 1, 10, 25, 50, 75, 100, 150, 200, 250 and 300. Later gaps
are 75, then 100, then 150 levels. All fifty products remain in their original
order, with the final discovery at level 4,800. Product multipliers grow by
1.45 per discovery instead of doubling. Ordinary levels add $0.035 to base
value before product and department multipliers.

Value upgrades use half the previous base cost, with a $3 minimum instead of $4.
The additional effort per discovered product is 4% instead of 7%.
Value-upgrade cost pressure grows from 1 to nearly 2.5 during a product's level
range, then resets at the next discovery. Buying more of the same upgrade
therefore becomes less efficient; a new product restores its appeal. This is
relative economic falloff, with no time decay or punishment for going offline.

## Breakthroughs bring departments back

Each department has a separately purchased breakthrough track. A breakthrough
requires discovering its named product. Its first tier multiplies the value of
new goods by four; later tiers multiply it by two. Existing stock and cargo keep
their manufacture values. Subsequent milestones come every five products.

Golden Crust begins at Croissant, level 75, with **Artisan ovens**. Fresh Picks
gets **Orchard renewal** at Pineapple, level 150. The stagger lets bakery lead,
then fruit catch up, rather than permanently replacing the older department.
Bakery returns again with **Pastry workshop** and **Celebration kitchen**.
Other tracks include Prime selection, Crunch lab, Precision soles, Tailoring
studio, Blending studio, Sundae workshop and Imagination workshop.

The next breakthrough is one card, introduced after level 25. Its required
product is shown before it becomes purchasable. A first breakthrough costs 30
units of its milestone product's value; later costs scale with existing
breakthroughs. They are meaningful investments, not automatic multipliers.

## Home departments and opening costs

Earth remains headquarters. There are 450 distinct products across nine catalogs.

| World | Department order | Opening costs after the first department |
|---|---|---|
| Venus | Fresh Picks, Golden Crust, Aesthetic Attires | $50, $10,000 |
| Mars | Primal Cuts, Sole Society, Crunch Central | $4,000, $800 |
| Europa | Cosmic Sips, Frost & Freeze, Toy Galaxy | $3,600, $12,000 |

Opening a department also requires relevant products in an earlier department.
For example, Orange introduces Golden Crust; fashion requires developed fruit
and bakery; frozen goods follow Cosmic Sips; toys follow frozen goods and drinks.

## Expeditions require preparation

These are product and fleet requirements, never real-time wait gates. Cash alone
cannot skip them. Already owned planets remain owned when importing older saves.

| Destination | Preparation | Establishment cost |
|---|---|---|
| Mars | Fresh Picks 100, Golden Crust 75, Venus fleet 5 | $12,000 |
| Europa | Primal Cuts 300, Crunch Central 150, Golden Crust 675 and three breakthroughs, Aesthetic Attires 75, Mars fleet 10 | $100,000 |
| Aurora | Cosmic Sips 150, Frost & Freeze 150, Toy Galaxy 250, Europa fleet 15, Curvature research | $25M |
| Cinder | Aurora fruit 300, bakery 300, snacks 150, fleet 18 | $250M |
| Elysium | Cinder meat 675, beverages 300, snacks 300, fleet 22 | $2.5B |

Later worlds have chapters too, preventing a cash spike from opening the entire
second system at once. Once every world is open, goals cycle toward departments
with fewer purchased breakthroughs so older collections get revisited.

## Production and ships

Production upgrades retain 14% growth through level 21 and 4.5% growth after
that. Their costs start at $20 and grow by 1.55 per level instead of $40 and
1.7. Fleet costs start at $40 and grow by 1.65 instead of $60 and 1.8. Engine
costs start at $35 and grow by 1.28 instead of $70 and 1.32. World factors still
apply. These changes make production and transport investments useful sooner.

Production and fleet levels extend to 100. Separate engine upgrades
extend to 200, reducing travel time continuously and adding 1.5% of initial
fleet capacity per engine level through improved turnaround. There is no old
two-second journey floor. Engine upgrades remain useful even after travel takes
less than a second because fleet throughput still improves.

The economy settles in deterministic one-second aggregate ticks; subsecond ETAs
are displayed as estimates. Tests explicitly verify increased actual receipts
from engine level 150 to 151, rather than checking only a decreasing label.

## Saves and reset

Version 1 and 2 saves translate to the same product and their fraction toward
the next one. Cash, discovered IDs, research, owned worlds, production/fleet
levels, and the exact values of waiting stock and in-flight goods are retained.
New engine levels start at 1 and breakthrough tiers at 0. The previous world
layout migration still merges duplicate departments, conserves all goods, and
splits mixed cargo without double payments. Historical schemas are validated
before migration and the result is validated again.

A fresh run demonstrates the new opening balance. An older save may already
have the required products, worlds or much more cash. This update does not take
those away. Data / Settings offers an explicit reset with confirmation and a
backup option; no reset is automatic.

Save validation allows small relative rounding differences between lifetime
manufacturing, shipping and receipt totals. Those counters accumulate in
different batch sizes; a fixed absolute tolerance incorrectly rejected valid
long-running games and paused autosave on reload. Actual accounting mismatches
remain invalid. Writes validate before replacing stored progress, retain a
previous valid save in a separate backup key, and recover that copy if the
primary is missing or damaged. Reset updates both copies. Storage failures
report their reason without crashing startup or deleting the existing save.

Returning after at least five seconds shows a simple **Welcome back** screen
with time away and actual delivered offline earnings. Absences beyond eight
hours show both the full absence and the eight-hour earnings limit. Earnings
are credited and saved before the screen opens; Continue only dismisses it.
The presentation lives in `src/cosmic/offlineEarnings.js` and its small scoped
stylesheet, separate from the main UI so it can be polished independently.

## Measured pacing

Run `node scripts/progression-check.mjs 60`. The campaign probe starts with $25,
follows the displayed goal and selects investments within that department by
estimated payback, buying affordable breakthroughs and research. It makes one
decision per five seconds and never grants money or levels. It buys affordable
levels toward a discovery instead of banking the entire discovery's cost first.
Purchase timestamps also reveal gaps between actions. Its resulting save is
validated. These are automated measurements, not human playtest guarantees.

| Milestone | Campaign probe |
|---|---|
| Banana | 0:15 |
| Orange | 1:10 |
| Open Golden Crust | 1:35 |
| Croissant | 4:30 |
| Artisan ovens | 4:50 |
| Mars | 6:25 |
| Europa | 16:55 |
| Toy Galaxy | 19:20 |
| Aurora | 22:15 |
| Cinder | 28:40 |
| Elysium | 36:40 |

It has 22 distinct discoveries at ten minutes, 61 at twenty, 73 at thirty and
121 at sixty, with no completed catalog. Its longest interval between purchase
decisions is 25 seconds; most decisions are five seconds apart. A regression
test checks a fresh twenty-minute run for frequent purchases, early discoveries
and distinct Mars/Europa chapters. The separate Fresh Picks-only probe tests
sustained investment without relying on opening other departments. Human
choices, bulk purchasing and offline play will change these timings.

## Where to tweak

- `src/cosmic/progression.js`: prices, value/cost pressure, department weights,
  opening costs, growth rates, world/research prices and prestige rewards.
- `src/cosmic/campaign.js`: expedition prerequisites, department introductions,
  breakthrough names and staggered product milestones.
- `src/cosmic/data.js`: placement, world identity and research definitions.

First tune discovery time and investment choices; avoid adding pure waiting
walls. If another department becomes permanently irrelevant, adjust its
breakthrough timing before simply making all of its base values larger.

Art, styling, space motion, delivery effects and other agents' QA scripts are
outside this progression pass. Existing browser fixtures that assume cash alone
can buy a world need preparation seeded or ownership fixtures; hardcoded product
levels should be read from the active catalog. The rendering code can optionally
use `planetOffer()` for preparation labels as well as the existing price teaser.
