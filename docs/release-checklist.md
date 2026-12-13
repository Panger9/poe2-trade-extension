# Release Checklist

## Local validation

```powershell
npm install
npm run build:data      # refresh after every game patch (DATA_CACHE=<dir> reuses downloads)
npm test
npm run build:release
npm run audit:release
```

Check `data/build-report.json`: coverage per trade group and the PoB `QueryMods` agreement
(tests require ≥ 95 %).

## Manual browser check

1. Load the project folder as an unpacked extension (Developer mode → *Load unpacked*).
2. Open `https://www.pathofexile.com/trade2/search/poe2/Standard`.
3. Set *Item Category* to *Ring*, add a *Weighted Sum v2* group and add `# to maximum Life`
   → weight `0.84` appears immediately (100 / 119), green marker.
4. Add `+#% total to Fire Resistance` → `2.22`. Add `Adds # to # Cold damage to Attacks` → `3.28`.
5. Type your own weight into one row, switch the category to *Belt*: your value stays (blue marker),
   life changes to `0.575`.
6. Click the ⚖ button in the group header → all rows are refilled.
7. Click *PoE2DB ↗* in the *Type Filters* header → `Belts#ModifiersCalc` opens.
8. Check that the search controls (Search / Clear / Show Filters) do not move or wrap.

## Chrome Web Store upload

Upload `release/poe2-trade-weight-autofill.zip`. Listing text and assets: `store_ressource/`.

Fields that cannot be completed from the repository: distribution regions, privacy questionnaire
confirmation, optional verified publisher URL.
