# Data Strategy

The extension should not call a backend while a player uses the trade site.
All stat maxima are generated at build time and shipped as local JSON.

## Sources

- `https://www.pathofexile.com/api/trade2/data/stats`
  - Canonical stat ids and labels used by the current PoE2 trade site.
  - This keeps the extension aligned with the filters players actually select.
- `https://repoe-fork.github.io/pob-data/poe2/ModItem.min.json`
  - Structured PoE2 item mod data used by the Path of Building data ecosystem.
  - Contains regular item trade hashes, roll ranges, and item weighting contexts.
- `https://repoe-fork.github.io/pob-data/poe2/ModVeiled.min.json`
  - Contains special/desecrated-style item modifiers such as Amanamu staff mods.
  - This is required for real trade results like `# to Spirit` on staves.

The active source list and accepted item-context keys live in
`scripts/data-config.mjs`. Update that file first when a new PoE2 patch adds
sources or item groups.

## Derivation

For every PoB item mod with a trade hash:

1. Match the hash to one or more trade stat ids, for example `explicit.stat_4067062424`.
2. Parse positive numeric values from the roll text.
3. Keep the largest value seen for that stat.
4. If the mod has positive item `weightKey` contexts, also keep context-specific maxima.

Runtime weight calculation remains simple:

```text
weight = 100 / max
```

## Conservative Behavior

The generated data intentionally skips anything it cannot derive from structured inputs.
At runtime, unknown stats should not receive guessed weights.

Fallback order:

```text
context-specific stat max
global stat max
skip stat
```

## Known Limits

- Multi-number stats such as `Adds # to # Cold damage` currently use the largest positive number in the roll text. That is a reasonable first baseline, but not the same as average damage.
- Pseudo stats are mostly not derivable from item mod rolls and should remain skipped unless a separate, explicit model is added.
- Trade hashes are shared across stat groups such as explicit, fractured, enchant, augment, and desecrated. The current data model derives maxima by hash and mirrors them to each matching trade stat id where the trade site exposes that hash.
- The first content-script DOM integration is intentionally heuristic because the trade site is a React app without a public extension API.

## Quality Checks

`npm run test:data` runs both a smoke test and concrete source-derived checks for
context-sensitive maxima. Covered examples include:

- `# to Spirit`: amulet `50`, body armour `61`, staff `50`
- `# to maximum Life`: ring `119`, belt `174`, body armour `214`
- `% increased Spell Damage`: amulet `30`, wand `119`, staff `238`
- `# to Level of all Lightning Spell Skills`: wand `5`, staff `7`
- `Gain # Mana per enemy killed`: ring `27`, staff `45`

The build also records `unknownPositiveWeightKeys`. The smoke test fails if this
count is non-zero, forcing new item groups or source tags to be classified
instead of silently ignored.
