(() => {
  const POE2DB_BASE_URL = "https://poe2db.tw/us";

  const MODIFIER_PAGE_RULES = [
    [/crossbow/i, "Crossbows"],
    [/warstaff/i, "Warstaves"],
    [/\b(?:quarter)?staff\b/i, "Staves"],
    [/\bwand\b/i, "Wands"],
    [/\bsceptre\b/i, "Sceptres"],
    [/\bfocus\b/i, "Foci"],
    [/\bquiver\b/i, "Quivers"],
    [/\bbow\b/i, "Bows"],
    [/\bclaw\b/i, "Claws"],
    [/\bdagger\b/i, "Daggers"],
    [/\bflail\b/i, "Flails"],
    [/\bmace\b/i, "Maces"],
    [/\bspear\b/i, "Spears"],
    [/\bsword\b/i, "Swords"],
    [/\baxe\b/i, "Axes"],
    [/\bshield\b/i, "Shields"],
    [/\bbody armour\b|\bbody armor\b|\barmou?r\b|\bcuirass\b|\bvest\b|\bcoat\b|\bgarb\b|\brobe\b|\bjacket\b/i, "Body_Armours"],
    [/\bhelmet\b|\bhelm\b|\bmask\b|\bhood\b|\bcrown\b/i, "Helmets"],
    [/\bgloves?\b|\bgauntlets?\b|\bmitts?\b/i, "Gloves"],
    [/\bboots?\b|\bgreaves?\b|\bshoes?\b|\bslippers?\b/i, "Boots"],
    [/\bamulet\b|\btalisman\b/i, "Amulets"],
    [/\bring\b|\bsignet\b/i, "Rings"],
    [/\bbelt\b|\bsash\b|\bgirdle\b|\bbuckle\b/i, "Belts"],
    [/\bjewel\b/i, "Jewels"],
    [/\btablet\b/i, "Tablets"],
    [/\bwaystone\b/i, "Waystones"]
  ];

  function poe2dbModifierUrlForItem(itemText) {
    const normalized = String(itemText ?? "").replace(/\s+/g, " ").trim();

    for (const [pattern, page] of MODIFIER_PAGE_RULES) {
      if (pattern.test(normalized)) {
        return `${POE2DB_BASE_URL}/${page}#ModifiersCalc`;
      }
    }

    return normalized
      ? `${POE2DB_BASE_URL}/search?q=${encodeURIComponent(normalized)}`
      : `${POE2DB_BASE_URL}/`;
  }

  globalThis.poe2dbModifierUrlForItem = poe2dbModifierUrlForItem;
})();
