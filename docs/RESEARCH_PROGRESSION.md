# Research progression audit

Checked all 115 technologies / 108 recipes: prerequisite cycles, material-research reachability, valid cash prices and price ordering along every prerequisite edge. The complete machine-readable audits are `research-progression-before.json` and `research-progression-report.json`.

## Fixes

- Apple Toast Pack previously required Tropical Juice, whose chain included Orchard Smoothie, Strawberry Puree and Blueberry Compote. That unrelated gate cost about 187 million times more than the bakery recipe itself. Its only research prerequisite is now Pressed Apple Juice. Hearthwyn ownership and access to actual recipe ingredients remain required.
- All four industry branch entrances start from the basic juice research. Their department order was checked against planet unlock order; local recipe chains and real cross-department ingredient requirements remain.
- Orchard Smoothie uses Pressed Apple Juice and Banana, so it no longer requires unrelated Strawberry Puree research. Tropical Juice uses Pineapple and Mango and no longer requires a smoothie/compote chain. Strawberry Cherry Preserve retains its real Puree prerequisite without an unrelated Compote gate.
- Foundational fruit research uses its original workshop investment stages (500–900) instead of the later material-tier numbers (500–3000). Nominal recipe tiers, level-up ingredient bands, crafting inputs and outputs remain unchanged. For example, Orchard Smoothie's cash price changes from 1.65e22 to 8.8e14; its investment reference is level 700 while its material tier remains 1250.
- Enchanted Field Kit genuinely consumes Luminous Garden Elixir, so that dependency remains. Its research price now follows that advanced component instead of advertising a cheaper investment behind a more expensive prerequisite. A general price-alignment pass prevents this inversion elsewhere.
- Automatic next-research suggestions use investment stages when ordering choices.

Research still requires explicit purchase. Owned planets, discovered raw materials, consumed research materials and prerequisite checks remain authoritative. No free research is granted. Previously learned research, inventory and running jobs retain their saved state; changed prices apply to future purchases, without refunds or extra charges for completed nodes.

## Validation

`node scripts/research-progression-audit.mjs --save docs/research-progression-report.json`

The report now has zero structural, material-reachability or price-order issues. Tests additionally purchase the bakery starter with only basic juice learned, purchase every technology through the real research API, verify the genuine ingredient dependencies, and load previously paid fruit research.

This is a progression/price-order audit, not a claim that every late-game research investment has been timed in a complete campaign. Expensive advanced components can still require multiple planets and deliberate saving.
