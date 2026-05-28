# PoE2 Trade Weight Autofill

A small browser extension for Path of Exile 2 Trade that helps players use
weighted-sum searches without manually guessing stat weights.

## Why?

Weighted Sum is one of the most powerful tools on the PoE2 trade site. It allows
players to compare items by combining multiple desired stats into a single score.

The problem is that choosing useful weights is difficult, especially for newer
players. A stat with a large numerical range should not automatically dominate a
stat with a smaller range. Without normalization, weighted searches often produce
misleading results.

This project provides a better starting point.

## Core Idea

The extension adds a "Fill in weights" button to weighted-sum groups.

For each selected stat, it estimates a useful default weight based on the highest
possible roll for that stat:

```text
weight = 100 / maxStat
```

This means a perfect roll contributes roughly `100` points, making different
stats more comparable.

The generated weights are not meant to be perfect. They are meant to be a strong
baseline that players can tweak manually.

## Example

If maximum life can roll up to `150`:

```text
weight = 100 / 150 = 0.67
```

If fire resistance can roll up to `48`:

```text
weight = 100 / 48 = 2.08
```

A perfect roll of either stat now contributes about the same score.

## Value for Players

- Makes weighted-sum search easier to use
- Helps beginners avoid random weight guessing
- Gives a normalized baseline for item comparison
- Keeps full manual control for advanced tweaking
- Improves trade search quality without changing the trade site itself

## Data Approach

The extension should work only as a lightweight UI helper. The main engineering
problem is clean, maintainable data.

This project uses a build-time data script instead of runtime scraping:

- Trade stat ids come from `https://www.pathofexile.com/api/trade2/data/stats`.
- Roll ranges come from selected PoB/RePoE PoE2 mod exports, currently
  `ModItem.min.json` and `ModVeiled.min.json`.
- `npm run build:data` generates `src/data/stat-maxes.json`.

The generated file is local extension data. The trade page does not need backend
calls during normal use.

At runtime, max values resolve in this order:

```text
context-specific stat max
global stat max
skip stat
```

If no match is found, the stat is skipped instead of guessed.

## Extension Flow

1. Detect weighted-sum groups on the trade page
2. Add a "Fill in weights" button
3. Read selected stats and item context
4. Resolve max stat values from local JSON
5. Calculate weights
6. Fill the weight inputs automatically

## Design Principle

The extension should be conservative:

- no backend calls during normal use
- no modification of search logic
- no aggressive DOM changes
- unknown stats are marked or skipped
- users can always edit generated weights manually

## Development

Requires Node.js 20 or newer.

```bash
npm run build:data
npm run test:data
```

`npm run test:data` includes concrete context-sensitive checks for real examples
such as `# to Spirit` on amulets, body armours, and staves.

Load the folder as an unpacked Chrome extension during development.

On Windows, this helper opens a separate Chrome/Edge profile with the local
extension already loaded:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\launch-chrome-dev.ps1
```

For the current MVP, open the weighted-sum filters and look for the
"Fill in weights" button in the lower control row, directly to the left of
"Clear".

## Goal

Make PoE2 weighted-sum trading easier, faster, and more approachable, especially
for players who understand what stats they want, but not how to weight them yet.
