# Data Strategy

All roll maxima are generated at build time (`npm run build:data`) and shipped as
`src/data/stat-maxes.json`. The extension makes no backend calls while you trade.
Configuration (sources, item categories, slot mappings, pseudo stats) lives in
`scripts/data-config.mjs`; update that file first after a game patch.

## Sources

| Source | Used for |
| --- | --- |
| `api/trade2/data/stats` | Trade stat ids, groups and texts (the templates values are parsed against) |
| PoB `ModItem` | Explicit, fractured and desecrated item prefixes/suffixes |
| PoB `ModVeiled` | Desecrated (Abyssal lord) modifiers |
| PoB `ModJewel`, `ModCharm`, `ModFlask` | Jewels, charms, life/mana flasks |
| PoB `ModCorrupted` | Corruption outcomes (trade group *enchant*) |
| PoB `Essence` | Essence-only explicit modifiers per item class |
| PoB `ModRunes` | Runes, soul cores, idols (trade group *augment*), incl. *Bonded* effects |
| PoB `Bases/*` | Base types → trade category, armour archetype, tags, implicits |
| PoB `QueryMods` | Fills implicit/enchant/augment stats not derivable otherwise; independent cross-check |
| Trade `/api/trade2/data/items` | 1.0 bases PoB lacks: *Runeforged*/*Runemastered* variants take their plain base; new bases take the class of their neighbours in the (class-ordered) list |

PoB's `ModMaster` export is legacy data (it does not match the 1.0 trade *crafted* stats), so
crafted stats reuse the explicit ranges.

## Rules

1. **Spawn rule:** a modifier counts for a base type if the *first* of its weight keys that the
   base has carries a positive weight (the game's rule). Bases are grouped into variants:
   trade category, plus archetype for armour (`str`, `dex_int`, …).
2. **Value parsing:** each modifier line is matched against the trade text of its hash
   (`# to maximum Life` ↔ `+(10-15) to maximum Life`). The value is the highest roll.
   Multi-value stats use the average, like the trade site does:
   `Adds (3-4) to (5-8)` → `(4 + 8) / 2 = 6`.
3. **Negative stats:** `(36-40)% reduced X` is a negative `#% increased X` on the trade site.
   Stats that can only roll negative keep the most negative value, so their weight is negative.
4. **Flags:** value-less stats (`Dazes on Hit`) count as 1; hidden chances use the chance.
5. **Pseudo stats:** maximum of the best single contributing explicit modifier, with the
   contribution factor (all-resistance counts 3× for *total Elemental Resistance*).
   Count stats (`# Modifiers`) have no range and are skipped.

## Runtime resolution

```text
base type known      → value for its variant (archetype), else its category
category known       → value for the category (unions: best member)
stat cannot roll     → global maximum, marked amber ("cannot roll on …")
nothing selected     → global maximum
no data              → weight left empty, marked red
```

`weight = 100 / max`, rounded to 3 significant digits.

## Output format (v2)

```jsonc
{
  "version": 2,
  "categories": ["accessory.amulet", "..."],      // index = category code
  "categoryUnions": { "weapon.caster": [25, 26, 27] },
  "groups": { "fractured": "explicit", "crafted": "explicit", "...": "..." }, // trade group -> pool
  "bases": { "Ancestral Mail": "4|str_dex" },     // base -> category code [| archetype]
  "pools": {
    "explicit": {
      "stat_3299347043": { "g": 214, "c": { "1": 119, "4": 214 }, "a": { "4|str": 214 } }
    }
  }
}
```

`g` = global maximum, `c` = per category code, `a` = per archetype (only where it differs from `c`).

## Quality checks

- `tests/data.test.mjs` checks concrete values, e.g. life ring 119 / belt 174 / body armour 214,
  spell damage amulet 30 / wand 119 / staff 238, `Adds # to # Cold damage to Attacks` ring 30.5,
  local evasion on *Ancestral Mail* 161, and requires ≥ 95 % agreement with PoB `QueryMods`.
- `data/build-report.json` (not shipped) lists coverage per trade group, unparsed lines and
  every disagreement with `QueryMods`.

## Known limits

- Augment stats use the best single rune/soul core, not several sockets combined.
- Unique-only stats have no data (uniques are not part of weighted rare searches).
- QueryMods fill-ins for broad slots (`1HWeapon`, `2HWeapon`) apply to all members.
