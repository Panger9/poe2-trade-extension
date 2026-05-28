(() => {
  const POE2DB_BASE_URL = "https://poe2db.tw/us";

  const MODIFIER_PAGE_RULES = [
    [/crossbows?\b/i, "Crossbows"],
    [/warstaves?\b|warstaff\b/i, "Warstaves"],
    [/\b(?:quarter)?staves?\b|\b(?:quarter)?staff\b/i, "Staves"],
    [/\bwands?\b/i, "Wands"],
    [/\bsceptres?\b/i, "Sceptres"],
    [/\bfoci\b|\bfocus\b/i, "Foci"],
    [/\bquivers?\b/i, "Quivers"],
    [/\bbows?\b/i, "Bows"],
    [/\bclaws?\b/i, "Claws"],
    [/\bdaggers?\b/i, "Daggers"],
    [/\bflails?\b/i, "Flails"],
    [/\bmaces?\b/i, "Maces"],
    [/\bspears?\b/i, "Spears"],
    [/\bswords?\b/i, "Swords"],
    [/\baxes?\b/i, "Axes"],
    [/\bshields?\b/i, "Shields"],
    [/\bbody armour\b|\bbody armor\b|\barmou?r\b|\bcuirass\b|\bvest\b|\bcoat\b|\bgarb\b|\brobe\b|\bjacket\b/i, "Body_Armours"],
    [/\bhelmets?\b|\bhelms?\b|\bmasks?\b|\bhoods?\b|\bcrowns?\b/i, "Helmets"],
    [/\bgloves?\b|\bgauntlets?\b|\bmitts?\b/i, "Gloves"],
    [/\bboots?\b|\bgreaves?\b|\bshoes?\b|\bslippers?\b/i, "Boots"],
    [/\bamulets?\b|\btalismans?\b/i, "Amulets"],
    [/\brings?\b|\bsignets?\b/i, "Rings"],
    [/\bbelts?\b|\bsashes?\b|\bgirdles?\b|\bbuckles?\b/i, "Belts"],
    [/\bjewels?\b/i, "Jewels"],
    [/\btablets?\b/i, "Tablets"],
    [/\bwaystones?\b/i, "Waystones"]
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
