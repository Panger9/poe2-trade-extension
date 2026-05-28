# Release Checklist

## Local Validation

```powershell
npm run build:data
npm run build:assets
npm run build:release
npm test
npm run audit:release
```

## Chrome Web Store Upload

Upload:

```text
release/poe2-trade-weight-autofill.zip
```

Listing assets are in:

```text
store_ressource/
```

## Manual Browser Check

1. Load the project folder as an unpacked extension.
2. Open `https://www.pathofexile.com/trade2/search/Standard`.
3. Add a Weighted Sum stat group.
4. Add at least two stats with known data, for example:
   - `Gain # Mana per enemy killed`
   - `# to Spirit`
5. Click `Fill in weights`.
6. Confirm weights are filled and feedback mentions context/global/skipped counts.
7. Click `PoE2DB` and confirm a new PoE2DB modifier tab opens, for example `Wands#ModifiersCalc` for wand searches.

## Known Manual Store Fields

Some Chrome Web Store fields cannot be completed from the repository:

- Developer account registration
- Distribution regions
- Privacy questionnaire confirmation
- Optional verified publisher URL
- Final manual screenshot replacement, if you prefer real screenshots over generated placeholders
