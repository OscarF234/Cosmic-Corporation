# Universe 1 progression

The six normal planets preserve their established catalog IDs, prices, unit value factors, freight route lengths, upgrade cost factors and level/discovery formulas. Their order is Verdara, Hearthwyn, Emberfall, Crispora, Siporia, Rootara. Each has 50 products. Earth is HQ and is not counted as a production planet.

| Hidden world | Department | Tokens | Orders | Crafted goods | Normal worlds | Previous hidden level | Products |
|---|---|---:|---:|---:|---:|---:|---:|
| Xenara | Alien Bazaar | 30 | 5 | 10 | 2 | 0 | 50 |
| Prismora | Crystal Cavern | 120 | 15 | 50 | 3 | 300 | 50 |
| Vitarion | Living Machinery | 300 | 35 | 150 | 5 | 750 | 50 |
| Asterelle | Celestial Phenomena | 600 | 70 | 400 | 6 | 1500 | 50 |

## Token earning simulations

No free tokens, ingredients, boosts or managers. Actual production, single-product switching, ship deliveries, crafting queues and order rewards run through CosmicSimulation. Token-paying orders are prioritized; cash-only orders can be dismissed without penalty. Active checks every 15 seconds, casual every 5 minutes, idle-checks every 30 minutes and buys existing managers with earned tokens. Offline uses the same ticks.

These are fixed-development token-economy probes, not full-campaign forecasts: the early fixture starts at Verdara 500/Hearthwyn 300; the developed fixture owns all six normal worlds, Verdara 500 and others 1050, with original fleets and no research. Existing normal-world development is assumed, never timed or claimed free in campaign play. Hidden-world prerequisite levels are purchased with real delivered cash. Required showcase recipes are produced and crafted through real ingredient deliveries and queues, without granted ingredients or completion receipts. Times start when manufacturing is available and exclude the journey to the fixture. Horizons are 72 hours.

| Normal worlds | Strategy | Unlock timeline from manufacturing readiness | Orders completed | Managers bought |
|---:|---|---|---:|---|
| 2 | active | Xenara: 1.18 h (5 orders) | 5 | None |
| 2 | casual | Xenara: 1.42 h (5 orders) | 5 | None |
| 2 | idle-checks | Xenara: 3.00 h (5 orders) | 5 | planner, orders |
| 6 | active | Xenara: 1.66 h (5 orders); Prismora: 4.07 h (15 orders); Vitarion: 10.50 h (43 orders); Asterelle: 35.30 h (101 orders) | 101 | None |
| 6 | casual | Xenara: 1.75 h (5 orders); Prismora: 4.58 h (15 orders); Vitarion: 12.50 h (41 orders); Asterelle: 37.75 h (99 orders) | 99 | None |
| 6 | idle-checks | Xenara: 5.00 h (7 orders); Prismora: 10.50 h (16 orders); Vitarion: 26.00 h (46 orders); Asterelle: 60.00 h (108 orders) | 108 | planner, orders, workshop |

Each charter is paid once and retained through prestige. Re-establishing after prestige still needs manufacturing, normal-world access and prior hidden development, but does not charge tokens again. Hidden completion requires all 50 current-run discoveries plus the actual Product Level cap (10000); reaching the final discovery at 4800 is insufficient. Completion badges and the four-of-four Universe 1 achievement are permanent. No next-universe mechanics are implemented.

Retired worlds and unsupported recipe activity are preserved in a validated frozen pre-migration snapshot. They do not produce, ship, generate orders or create dangling active references. Lifetime discoveries, quest receipts, money, tokens and appropriate current cargo retain their original identities and values. Existing Alien Bazaar and Crystal Cavern catalogs are reused; Living Machinery and Celestial Phenomena each add 50 named products. Safe catalog symbols appear where custom art is pending; no existing images are overwritten.

Tune universe1Config.js for token costs, experience gates and hidden-world parameters. Manufacturing reward rates remain in manufacturingConfig.js. Later charters require a crafted Alien Welcome Box, Crystal Keepsake Set and Living Power Cell respectively, so new hidden industries participate in expansion. Initial later costs of 360/900 were reduced to 300/600 after the first simulation; the initial developed active fixture needed about 56 hours for Asterelle. The current table includes the showcase recipe requirements. Campaign playtesting is needed to combine these token readiness estimates with normal-world development and late product-level investment. Strategic contract selection benefits active players, while half-hour checks reduce input frequency; missing an order has no expiry penalty.


## Validation and balancing follow-up

- 421 tests passed; production build passed with the existing Phaser chunk-size warning.
- Browser checks passed at 1920x1080 and 1280x800, with no runtime errors: silhouettes, real charter purchases and exact token deductions, showcase craft gates, all four reveal/shake strengths, completion announcements and saved achievement state.
- The existing manufacturing browser workflow also passed, including ingredient switching, delivery, crafting, rewards and save writes.
- 500 active products are available across ten production planets; the complete 1,600-product registry retains retired catalogs for migration and reuse.
- Early two-world tests reached Xenara in 1.18-3 hours after manufacturing readiness. A broader recipe pool changes order composition; later fixtures are not simply a continuation of the early fixture.
- Recommended starting parameters are the tested 30/120/300/600 costs. Keep the first five-order learning requirement. Later showcases ensure newly unlocked industries matter, while token saving determines the late milestones. Half-hour checks deliberately take longer than frequent optimization; managers consume 45 earned tokens in that probe.
- The last interval is still a long-term goal: roughly a day of additional active-check accumulation, or longer with half-hour checks. Players can continue ordinary planetary progression meanwhile. If playtesting finds it repetitive, reduce the final token cost or increase rewards specifically for complex contracts, rather than inflating normal product earnings. Recipe variety, contract selection and the time to establish the six normal worlds remain human-playtesting questions.

Reproduce: `npm.cmd test`, `npm.cmd run build-nolog`, `node scripts/universe1-balance.mjs`, and `node scripts/cosmic-universe1-check.mjs` using an isolated QA browser on CDP 9229 and local server 8091.
