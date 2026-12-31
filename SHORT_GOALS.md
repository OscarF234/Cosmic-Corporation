# Short, actionable quests

The task bar now shows an immediate action, followed by where to do it. Clicking
the bar opens that exact context. Existing rewarded expansion/return milestones
and completed claims are preserved; the shorter coaching tasks do not add cash,
inflate rewards or require a new save schema.

## Teaching sequence

- Discover named products. A level task ends at a real product, revenue
  multiplier, feature/research unlock or expansion prerequisite, never an
  arbitrary group of levels. The bar explains the actual outcome.
  Undiscovered product names remain hidden until unlocked; names appear in
  completion celebrations. Previously discovered collection items remain named.
- Buy a Courier in Fleet → Shipyard, then explicitly confirm its export route.
  Purchasing a ship alone never completes the assignment task.
- Upgrade an actual ship, then improve a department's Production & Packing.
- Give a newly established world's exports a ship immediately.
- Work toward Quick-Cycle Tools, Fruit Pureeing and a second station through
  meaningful discoveries. Their existing unlock levels and costs remain unchanged.
- When research needs items, keep the right item in Inventory, select its
  production, receive real stock, and craft the required batches. Then open the
  specific research node, with its prerequisites and purchase details selected.
- Restore the newest/highest product after ingredient stock is prepared, so the
  player does not accidentally remain on low-value ingredient production, even
  when the next task is on a different planet.

## Intertwined planet milestones

`src/cosmic/goalMilestones.js` defines real level outcomes and comeback pacing.
Each pair of discoveries on the newest world opens another discovery on older
industries. Returns visit the previous industry, relevant expansion-return
worlds and the founding world. Their baselines use the actual prerequisites of
already established planets. Overdeveloped planets skip completed targets.

A long-term return gate no longer monopolizes the bar before the new planet has
discovered anything. New departments get their first products, while older worlds
make parallel progress toward future expansion. Affordable discoveries elsewhere,
packing upgrades or useful extra export capacity can help fund costly targets.
Missing export routes still receive immediate attention.

The guide is deterministic and read-only. Reopening menus or reloading does not
reroll a quest, award rewards again or reset progress. Completion notices describe
the real discovery/benefit; research availability is distinguished from purchasing
that research. Existing quest rewards and claims remain unchanged.

Research/crafting tasks filter and highlight the relevant inventory item or
recipe. Suggested batch counts are prefilled; no purchase, craft, production
change or route is confirmed automatically.

## Keeping tasks short

`src/cosmic/shortGoals.js` contains the tuning:

- `budgetSeconds: 480`; compare fixed costs with available funds and estimated
  income to choose affordable returns and alternative investments.
- Crafting requests split large requirements into batches taking at most about
  eight minutes of station time. Queue/ingredient contention can add time.
- A cooldown task lets the player queue an existing ship instead of requesting
  another purchase. A full fleet suggests reassignment rather than an impossible
  buy. Pending routes are acknowledged until the actual change takes effect,
  rather than prompting duplicate purchases or replacing the player's queue.
- An oversized, ingredient-starved craft points to Craft Queue for review.

Five to ten minutes remains a planning target, not a deadline. A discovery is no
longer split into meaningless level completions simply to meet that target.
Income, optional player choices, ingredient availability and queue load affect
timing. There is no penalty for ignoring a suggested task.

The progress bar tracks the current small level range, actual stored items,
funding or cooldown. GO means the task can be acted on. Completion notices use
actual resulting state, not an open-menu event or a full funding bar. Loading a
save does not replay completion celebrations.

## Validation

`node scripts/short-goal-check.mjs` follows suggestions from a fresh corporation
for one simulated hour without injecting money, materials or unlocks. Set
`GOAL_CHECK_SECONDS=14400` to exercise four hours. Reports include the planet,
outcome, duration and unfinished task's age. The latest four-hour check is
`art/qa/interplanetary/milestone-goal-four-hours.json`. Some later discoveries and
research still exceed ten minutes under the unchanged economy; this is a known
balancing limitation rather than a promised completion time.

MCP checks covered the real purchase → assignment → reload flow, and the research
→ retain Apples → produce Apples → craft Juice → research recipe flow. Existing
saves reconstruct the appropriate next task from saved progress without resetting
research, products, ships or historical quest claims.
