# Progression: campaign and department comebacks

The current balance is progression version 3. Products remain the main reward,
but a world now needs a developed local economy before opening the next one.
The opening should feel like building a small business rather than collecting
three planets in a few minutes. This is an initial balance for player tuning.

## What the player sees

The main panel shows delivered income, waiting goods, the selected product and
its next discovery. Potential income and in-transit quantities sit inside a
closed **Production & shipping details** disclosure. Upgrade rows show their
direct improvement, without another potential-income estimate on every row.

A single campaign goal leads through Orange, Golden Crust, Croissant, its first
breakthrough, and the Mars expedition. Clicking it selects the relevant world
and department. Later departments appear after the previous one opens. Cargo
controls appear at product level 25; engine controls appear at fleet level 3.
Research becomes visible after Golden Crust reaches level 25. The system switch
and Europa shortcut wait until Mars is established. Existing advanced saves
retain access to controls they already use.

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

Value-upgrade cost pressure grows from 1 to nearly 5 during a product's level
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
product is shown before it becomes purchasable. A first breakthrough costs 60
units of its milestone product's value; later costs scale with existing
breakthroughs. They are meaningful investments, not automatic multipliers.

## Home departments and opening costs

Earth remains headquarters. There are 450 distinct products across nine catalogs.

| World | Department order | Opening costs after the first department |
|---|---|---|
| Venus | Fresh Picks, Golden Crust, Aesthetic Attires | $250, $20,000 |
| Mars | Primal Cuts, Sole Society, Crunch Central | $8,000, $800 |
| Europa | Cosmic Sips, Frost & Freeze, Toy Galaxy | $3,600, $12,000 |

Opening a department also requires relevant products in an earlier department.
For example, Orange introduces Golden Crust; fashion requires developed fruit
and bakery; frozen goods follow Cosmic Sips; toys follow frozen goods and drinks.

## Expeditions require preparation

These are product and fleet requirements, never real-time wait gates. Cash alone
cannot skip them. Already owned planets remain owned when importing older saves.

| Destination | Preparation | Establishment cost |
|---|---|---|
| Mars | Fresh Picks 100, Golden Crust 75, Venus fleet 5 | $18,000 |
| Europa | Primal Cuts 300, Crunch Central 150, Golden Crust 675 and three breakthroughs, Aesthetic Attires 75, Mars fleet 10 | $180,000 |
| Aurora | Cosmic Sips 150, Frost & Freeze 150, Toy Galaxy 250, Europa fleet 15, Curvature research | $25M |
| Cinder | Aurora fruit 300, bakery 300, snacks 150, fleet 18 | $250M |
| Elysium | Cinder meat 675, beverages 300, snacks 300, fleet 22 | $2.5B |

Later worlds have chapters too, preventing a cash spike from opening the entire
second system at once. Once every world is open, goals cycle toward departments
with fewer purchased breakthroughs so older collections get revisited.

## Production and ships

Production upgrades retain 14% growth through level 21 and 4.5% growth after
that. Production and fleet levels now extend to 100. Separate engine upgrades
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

## Measured pacing

Run `node scripts/progression-check.mjs 90`. The campaign probe starts with $25,
follows the displayed goal and selects investments within that department by
estimated payback, buying affordable breakthroughs and research. It makes one
decision per five seconds and never grants money or levels. Its resulting save
is validated. These are automated measurements, not human playtest guarantees.

| Milestone | Campaign probe |
|---|---|
| Banana | 1:10 |
| Orange | 4:10 |
| Open Golden Crust | 6:10 |
| Croissant | 14:35 |
| Artisan ovens | 15:10 |
| Mars | 17:25 |
| Europa | 38:55 |
| Toy Galaxy | 44:00 |
| Aurora | 50:50 |
| Cinder | 63:55 |
| Elysium | 78:40 |

It has 6 distinct discoveries at ten minutes, 30 at thirty minutes, 73 at sixty
and 88 at ninety, with no completed catalog. The separate Fresh Picks-only
probe tests sustained investment without relying on opening other departments.
Human choices, bulk purchasing and offline play will change these timings.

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
