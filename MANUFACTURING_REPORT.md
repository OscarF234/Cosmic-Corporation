# Manufacturing & Earth market

Optional system, unlocked at Verdara Product Level 500. 54 playable recipes use stable catalog IDs. Products and crafted goods have separate ID namespaces.

## Simulation

6-hour fixed-development fixtures, no temporary boosts, no free ingredients or token grants, no planetary purchases during the run. One-world fixture: Verdara level 500, original fleet. Three-world fixture: levels 900/750/600, Packaging & Shipping 2, six early research nodes. All strategies use actual deliveries and the same crafting/order code as the game. Active checks every 15 seconds; casual checks every five minutes. Both plan ingredients, queue dependency chains, fulfill orders and return capacity to the newest product. The managed strategy checks every five minutes and hires managers using only earned tokens; no automation is granted free. Autosell ignores manufacturing. These isolate contract economics; they are not full campaign pacing forecasts.

| Worlds | Strategy | Orders | Crafted | Tokens | Income vs autosell | First craft | First order | Planning actions |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | autosell | 0 | 0 | 1 | 1.00× | — | — | 0 |
| 1 | active | 30 | 339 | 264 | 1.27× | 90s | 105s | 61 |
| 1 | casual | 30 | 160 | 243 | 0.59× | 375s | 615s | 60 |
| 1 | managed | 30 | 319 | 213 | 1.14× | 375s | 615s | 43 |
| 3 | autosell | 0 | 0 | 1 | 1.00× | — | — | 0 |
| 3 | active | 30 | 339 | 264 | 1.41× | 90s | 105s | 61 |
| 3 | casual | 7 | 64 | 50 | 1.11× | 375s | 615s | 15 |
| 3 | managed | 30 | 367 | 213 | 1.41× | 375s | 615s | 45 |

## Rules and tuning

- Each planet produces one discovered product at 100% capacity. Default production follows the newest discovery; clicking the product artwork selects an older product. Legacy split-allocation saves select the largest effective share. Production and cargo are never duplicated. Previously discovered products on owned planets remain available, including lifetime knowledge after prestige. Historical product valuation is preserved.
- Delivered units are either sold or stocked. Inventory retains weighted delivery book value, including boosts applied at production/delivery exactly once. Manual selling never reprices goods at a later product tier. Excess targets reserve stock from sales; crafting may consume reserved ingredients.
- Batches consume all ingredients when a workshop starts. One workshop initially; an independent second workshop costs 12 tokens. Missing jobs wait without consuming stock and allow ready jobs to run. Completed goods store automatically unless an explicit autosell policy is set. Cancellation applies only to jobs that have not started.
- Craft durations range from 20 seconds to 70 minutes per unit. Batch duration scales linearly. Craft book value is ingredient book value ×1.15; chains add value only through actual workshop time.
- Three order slots, refreshed every 30 minutes. Orders never expire, and full boards remain stable. Dismissal is free but does not trigger immediate rerolls. Deterministic selection cannot be rerolled by reloading. Only recipes with all supplying planets owned and ingredients discovered are eligible.
- Payout quotes are fixed at offer time: baseline delivered-capacity income ×90–600 seconds (estimated chain work ×0.8, bounded to that range), plus ingredient reference value ×1.5. Baseline uses full newest-product autosell production constrained by real shipping throughput. It does not assume stockpiled goods are spendable money. Quotes cannot be raised by switching allocations; ordinary temporary boosts are included if active at quotation.
- Order quantities 3/5/8 and base token rewards 3/5/8, modified by contract type. Achievements award 2/5/12 tokens at 1/25/250 crafted units, plus 10 for ten orders. Automation costs: repeat manager 6, second workshop 12, supply manager 15, automatic orders 18 tokens. Managers are permanent and each purchases once. No paid or randomized rewards.
- Supply automation switches between missing raw ingredients sequentially and crafts necessary intermediate goods. A manual product selection takes priority and clears raw manager targets on that planet. Repeats yield to queued jobs; automatic orders respect reserved crafted stock. All can run offline.
- Save data is additive and optional for older saves. Strict validation rejects invalid IDs, quantities, overallocated production, duplicate jobs/orders, and inconsistent job times. Saves keep allocations, inventory book values, jobs, orders, managers and tokens. Existing clock protections, checkpointing and 24-hour offline limit remain in force. Offline simulation uses the existing one-second economic network ticks, not rendering frames; crafting work is processed only at job start/completion boundaries.
- Prestige retains tokens, managers, achievements, lifetime manufacturing totals and lifetime discoveries. Inventories, queues, production policies, allocations and orders reset, and manufacturing reopens at level 500. The prestige panel states this explicitly.

## Limitations and playtesting

No baseline progression formulas, product lists, artwork, planetary dock layout or camera behavior were changed. All 54 recipes are reachable and exercised by tests. Recipe ingredient quantities, durations, queue limits, order refresh/rewards and manager costs remain candidate settings in the manufacturing configuration/catalog. Human playtesting should judge the planning workload, reward cadence and late-chain durations. Fixed fixtures cannot establish long-term campaign pacing. The maximum-load 24-hour offline replay is still a performance stress case; see its measured runtime below. Automation intentionally arrives gradually; advanced token uses such as shipyards are future extensions.

## Refinements and findings

The current UI uses one product per planet, replacing the earlier split-allocation prototype. Manual strategies switch to the next missing ingredient on their next check; the supply manager switches automatically. The timings and ratios below reflect this sequential production model. Earth only hosts Custom Orders; the Manufacturing button below Research opens recipes and queues. Product selection and stock policies are available by clicking a planet's product illustration.

Configured manufacturing planets use fair cargo loading so small ingredient lots cannot starve behind a huge latest-product backlog. Untouched planets retain their original loading behavior. A regression test verifies identical normal production, cargo timing and cash when manufacturing is ignored.

One-world cash relative to autosell: active 1.27x, casual 0.59x, managed 1.14x. Three-world cash relative to autosell: active 1.41x, casual 1.11x, managed 1.41x. Corporate Tokens are additional to these cash results. The managed strategy attempts manager purchases using earned rewards; the JSON lists managers actually obtained.

Four selected one-time manufacturing quests contribute 1/2/5/8 tokens for opening the division, the first order, 50 crafted goods and 25 orders. The first order and trade quests also reward 3/2 research points. Quest claims and achievements survive prestige, so these cannot be farmed repeatedly through resets. Repeating, supply and market managers can be paused independently; running batches continue.

Risks for human playtesting: late multi-stage batches can take several sessions, the 30-minute board refresh may feel sparse after the introductory order, and fixed global-income quotes deliberately make old, simple recipes useful even after expanding. Base time-based fees are bounded to 600 seconds of corporate income before contract type. Wholesale contracts double cash and award no tokens; Corporate commissions exchange cash for triple tokens; supply contracts award both. Ingredient-value compensation is separate. This budgets optional rewards rather than limiting production or profit multipliers. Very long recipes primarily offer manufacturing goals and token progression rather than guaranteed best cash per workshop-minute. Tune durations, quantities, board cadence and quote weights if later chains are rarely chosen.

## Offline stress check

```json
{
  "seconds": 86400,
  "milliseconds": 19873,
  "planets": 30,
  "ships": 720,
  "inventoryProducts": 61,
  "crafted": 40,
  "earned": 1.0160946323700259e+91,
  "conservedUnits": true,
  "savedAndValidated": true
}
```

## Verification

```json
{
  "productionBuild": "passed",
  "buildWarning": "Existing Phaser chunk exceeds 500 kB",
  "tests": {
    "total": 411,
    "passed": 409,
    "failed": 2,
    "knownUnrelatedFailures": [
      "map renders only the selected system and selecting another system reframes without changing the simulation",
      "planet exclamation marks follow real affordable purchases and stay attached to the moving planet"
    ],
    "error": "cargoFlightPoint is not defined in the existing map scene test harness"
  },
  "manufacturingTests": 30,
  "recipesValidatedAndCrafted": 54,
  "browser": {
    "viewports": [
      [
        1920,
        1080
      ],
      [
        1280,
        800
      ],
      [
        900,
        700
      ]
    ],
    "runtimeErrors": 0,
    "horizontalOverflow": false,
    "tested": [
      "Earth has only Custom Orders action",
      "Manufacturing below Research opens recipes and queue",
      "Make items selects recipe and order quantity",
      "single-product selection through planet illustration",
      "sequential ingredient delivery, crafting and order fulfillment",
      "cash/token rewards and browser save write",
      "recipe search and pagination",
      "follow newest discoveries reset",
      "unchanged two-card planetary dock"
    ]
  },
  "incompleteRecipes": [],
  "limitations": [
    "Worst-case 24-hour replay with 30 planets and 720 ships took about 20 seconds on this machine; endgame offline loading remains a performance limitation.",
    "Balance comparisons use fixed-development fixtures and need campaign playtesting."
  ],
  "workflow": "single-product-planets-custom-orders"
}
```

Reproduce with:

- `node scripts/manufacturing-balance.mjs`
- `node scripts/manufacturing-offline-benchmark.mjs`
- `node scripts/cosmic-manufacturing-check.mjs` (dedicated QA profile, CDP 9229, local server 8091)
- `node --test tests/cosmic-manufacturing.test.js`
- `npm.cmd test` and `npm.cmd run build-nolog`
