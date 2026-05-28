# Chrome Web Store Listing Draft

## Name

PoE2 Trade Weight Autofill

## Short Description

Adds normalized weighted-sum helpers and PoE2DB lookup shortcuts to Path of Exile 2 Trade.

## Category

Productivity

## Language

English

## Detailed Description

PoE2 Trade Weight Autofill helps Path of Exile 2 players build weighted-sum searches faster on the official trade site.

Weighted Sum is powerful, but choosing weights manually is tedious and error-prone. This extension adds a small control next to the trade site's Clear button. It can fill selected weighted stats using local, build-time data derived from PoE2 trade stats and PoB/RePoE modifier exports.

Core features:

- Fill weighted-sum stat weights with normalized defaults
- Prefer item-specific maxima where the selected item context is known
- Show compact detail feedback for context-specific, global, and skipped stats
- Open the selected item's PoE2DB modifier page with one click
- Runs locally on the trade page with no backend service

The default formula is intentionally transparent:

```text
weight = 100 / maximum possible roll
```

This makes different stat ranges easier to compare. A perfect roll contributes roughly 100 weighted points before any manual tuning.

The extension does not modify trade results, contact sellers, read account data, or send your searches to a server. It only assists with form inputs on the official Path of Exile 2 trade site.

## Privacy Summary

This extension does not collect, sell, transmit, or store personal data.

It runs only on Path of Exile trade pages matched by the manifest and uses local JSON data bundled with the extension. The PoE2DB button opens a normal browser tab to the matching PoE2DB modifier page, for example `Wands#ModifiersCalc` for wand searches.

## Required Graphic Assets

Current official Chrome Web Store requirements:

- Extension icon: 128x128 px in the extension ZIP
- Screenshots: at least one screenshot, 1280x800 or 640x400 px
- Small promotional image: 440x280 px PNG or JPEG
- Marquee promotional image: 1400x560 px PNG or JPEG, optional

Prepared files:

- `store-icon-128.png`
- `screenshot-1280x800.png`
- `small-promo-440x280.png`
- `marquee-1400x560.png`

Sources checked:

- https://developer.chrome.com/docs/webstore/images
- https://developer.chrome.com/docs/webstore/cws-dashboard-listing
- https://developer.chrome.com/docs/extensions/reference/manifest/icons
