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

Department multipliers give new openings a stronger payoff: fruit 1, bakery 3.2,
clothing 6, meat 4, footwear 6.5, snack 8, beverage 7, frost 10 and toy 14.
World factors are Venus 1, Mars 4, Europa 12, Aurora 32, Cinder 64 and Elysium 128.
These factors also scale local investment costs, keeping progression staged.

Discovery levels begin 1, 10, 25, 50, 75, 100, 150, 200, 250 and 300. Later gaps
are 75, then 100, then 150 levels. All fifty products remain in their original
order, with the final discovery at level 4,800. Product multipliers grow by
1.7 per discovery. Ordinary levels add $0.035 to base
value before product and department multipliers.

Value upgrades use half the previous base cost, with a $3 minimum instead of $4.
The additional effort per discovered product is 4% instead of 7%.
Value-upgrade cost pressure grows from 1 to nearly 2.5 during a product's level
range, then resets at the next discovery. Buying more of the same upgrade
therefore becomes less efficient; a new product restores its appeal. This is
relative economic falloff, with no time decay or punishment for going offline.

## Breakthroughs bring departments back

Each department has an automatic product milestone track. Discovering its named
product grants the bonus through the normal value upgrade. Its first tier
multiplies the value of new goods by four; later tiers multiply it by two.
Existing stock and cargo keep their manufacture values. Subsequent milestones
come every five products. Previously paid bonuses remain honored.

Stronger discovery growth lets older collections temporarily take the lead.
At equal throughput, Golden Crust's Croissant beats Fresh Picks' Watermelon;
Fresh Picks' Pineapple then beats Croissant; bakery's next product takes the lead
back. A later Fresh Picks discovery can likewise overtake an earlier Mars product
before Primal Cuts advances again. Tests check both sequences using actual unit
values, including automatic bonuses, rather than permanently boosting only the
newest department. Goods never lose value simply because time passes.

Golden Crust begins at Croissant, level 75, with **Artisan ovens**. Fresh Picks
gets **Orchard renewal** at Pineapple, level 150. The stagger lets bakery lead,
then fruit catch up, rather than permanently replacing the older department.
Bakery returns again with **Pastry workshop** and **Celebration kitchen**.
Other tracks include Prime selection, Crunch lab, Precision soles, Tailoring
studio, Blending studio, Sundae workshop and Imagination workshop.

Product progress previews the next discovery's multiplier. New planet reveals
show their world multiplier, and new departments announce their department
multiplier. There is no separate purchase needed to collect milestone bonuses.

## Home departments and opening costs

Earth remains headquarters. There are 450 distinct products across nine catalogs.

| World | Department order | Opening costs after the first department |
|---|---|---|
| Venus | Fresh Picks, Golden Crust, Aesthetic Attires | $50, $10,000 |
| Mars | Primal Cuts, Sole Society, Crunch Central | $4,000, $1,600 |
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
| Open Golden Crust | 1:30 |
| Croissant | 4:30 |
| Artisan ovens (automatic) | 4:30 |
| Mars | 6:00 |
| Europa | 15:35 |
| Toy Galaxy | 18:25 |
| Aurora | 21:45 |
| Cinder | 30:15 |
| Elysium | 37:15 |

It has 28 distinct discoveries at ten minutes, 69 at twenty, 73 at thirty and
126 at sixty, with no completed catalog. Its longest interval between purchase
decisions is 20 seconds; most decisions are five seconds apart. A regression
test checks a fresh twenty-minute run for frequent purchases, early discoveries
and distinct Mars/Europa chapters. The separate Fresh Picks-only probe tests
sustained investment without relying on opening other departments. Human
choices, bulk purchasing and offline play will change these timings.

## Purchase indicators

Settings and Research use larger stacked buttons. An affordable upgrade shows
a red exclamation badge at its top right; the Research button also marks
available research. Department selectors mark either an affordable opening or
an affordable product/production upgrade in that department. Planet markers
aggregate these purchases and visible shipping upgrades, or mark a planet ready
to establish. Hidden planets, unmet requirements and completed upgrades do not
produce alerts. Indicators are computed together in `purchaseAlerts.js` and
refresh as cash or prerequisites change. Their scoped styles live in
`purchaseAlerts.css`. Desktop and phone browser checks verify the stacked button
sizes, real badges, and absence of horizontal overflow.

Camera feedback now also shakes for new products, with stronger movement for
departments and planets. Ordinary upgrades still shake once per ten purchased
levels, including bulk purchases. Settings > Enable effects turns screen shake
on along with motion effects, and Test camera shake previews it immediately.
Explicit Reduced motion and the Screen shake off switch remain respected.
Shake displacement is corrected against the live camera zoom during map refits.
`scripts/cosmic-camera-shake-check.mjs` samples actual rendered camera positions
after preview, product discovery and upgrade purchases, checking visible motion
and a stable camera target after the effect settles.

## Ordered research

Research is a single scrollable list of long numbered cards. Purchases follow
this order: Precision Assembly, Expanded Cargo Bays, Corporate Charter, Ion
Drives, Catalog Intelligence, Advanced Materials, Orbital Infrastructure,
Curvature Propulsion, Interstellar Commerce, then Exotic Matter. A new purchase
requires every earlier entry, plus its existing world/galaxy requirements.
This is enforced by the simulation as well as disabled buttons and badges.
Interstellar preparation goals follow the first incomplete research step.

Existing branch-era saves keep their researched entries and bonuses; later
purchases must fill any earlier gaps. Historical prerequisite metadata remains
available to validate those saves without granting free research or rejecting
previously valid progress. The list presentation is in `researchList.css`.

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
