# PoE2 Trade Weight Autofill

Browser extension for the Path of Exile 2 trade site (PoE2 1.0). It pre-fills
**Weighted Sum** and **Weighted Sum v2** weights so you never have to look up roll
ranges before building a weighted search.

## What it does

- **Auto-fill:** every stat you add to a weighted group gets a weight immediately:
  `weight = 100 / highest possible roll`. A perfect roll of any stat is worth about 100 points.
- **Item-aware:** the maximum is taken for the selected item. Base type beats category,
  armour bases also use their archetype (e.g. *Ancestral Mail* = Body Armour, Str/Dex).
  Broad categories (*Any Caster Weapon*) use the best member.
- **Your weights stay yours:** a weight you typed is never overwritten. Auto-filled
  weights follow when you change the category or base. The ⚖ button in a group's header
  refills the whole group (including your own values).
- **Transparent:** hover a weight to see where it comes from. The thin marker on the weight field shows the source:
  green = this item type, amber = any item (stat cannot roll on this item, or no item selected),
  blue = your own value, red = no data (left empty).
- **Also covers:** pseudo stats (total resistances, attributes, life …), fractured, crafted,
  desecrated, augment (runes/soul cores), enchant/corruption and implicit stats, jewels, charms and flasks.
  "Reduced …" stats get a negative weight so a perfect roll still adds +100.
- **PoE2DB ↗** in the *Type Filters* header opens the modifier table of the selected item type.

## How it works

The trade site keeps the complete search (stat ids in order, item category, base type)
in the URL. The extension decodes that state, so it knows the exact stat id of every row,
even when several stats share the same text (for example the two `# to Spirit` stats).
If a URL ever carries no state, it falls back to matching the visible stat text and
skips stats whose text is ambiguous.

Roll maxima are generated at build time and shipped as one local JSON file (~170 KB).
There are no backend calls during normal use.

## Data

`npm run build:data` writes `src/data/stat-maxes.json` from:

- `https://www.pathofexile.com/api/trade2/data/stats`: trade stat ids and texts
- PoB's PoE2 data export (`https://repoe-fork.github.io/pob-data/poe2`): modifiers
  (`ModItem`, `ModVeiled`, `ModJewel`, `ModCharm`, `ModFlask`, `ModCorrupted`, `ModRunes`,
  `Essence`), item bases with tags and implicits (`Bases/*`) and `QueryMods`

Details, rules and known limits: [docs/data-strategy.md](docs/data-strategy.md).

## Development

Requires Node.js 20+.

```powershell
npm install
npm run build:data
npm test
```

Load the project folder as an unpacked extension (`chrome://extensions` or `brave://extensions`,
Developer mode → *Load unpacked*). `scripts/launch-chrome-dev.ps1` starts Chrome/Edge with a separate
profile and the extension loaded.

Release steps: [docs/release-checklist.md](docs/release-checklist.md).

## Design principles

- Never change search logic, only fill weight fields the user can edit.
- Never guess: unknown stats stay empty and are marked.
- No layout shifts: controls have fixed sizes; feedback lives in tooltips and field markers.
- Fast: one small JSON file, loaded once; DOM work is debounced and limited to the filter panel.
