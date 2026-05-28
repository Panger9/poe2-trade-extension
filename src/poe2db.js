(() => {
  const POE2DB_BASE_URL = "https://poe2db.tw/us";
  const ARCHETYPE_PAGE_RULES = [
    {
      pattern: /\bbody armour\b|\bbody armor\b|\barmou?r\b|\bcuirass\b|\bvest\b|\bcoat\b|\bgarb\b|\brobe\b|\bjacket\b/i,
      page: "Body_Armours",
      allowed: new Set(["str", "dex", "int", "str_dex", "str_int", "dex_int"]),
      fallback: "str"
    },
    {
      pattern: /\bhelmets?\b|\bhelms?\b|\bmasks?\b|\bhoods?\b|\bcrowns?\b/i,
      page: "Helmets",
      allowed: new Set(["str", "dex", "int", "str_dex", "str_int", "dex_int"]),
      fallback: "str"
    },
    {
      pattern: /\bgloves?\b|\bgauntlets?\b|\bmitts?\b/i,
      page: "Gloves",
      allowed: new Set(["str", "dex", "int", "str_dex", "str_int", "dex_int"]),
      fallback: "str"
    },
    {
      pattern: /\bboots?\b|\bgreaves?\b|\bshoes?\b|\bslippers?\b/i,
      page: "Boots",
      allowed: new Set(["str", "dex", "int", "str_dex", "str_int", "dex_int"]),
      fallback: "str"
    },
    {
      pattern: /\bshields?\b/i,
      page: "Shields",
      allowed: new Set(["str", "str_dex", "str_int"]),
      fallback: "str"
    }
  ];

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

  function pageUrl(page) {
    return `${POE2DB_BASE_URL}/${page}#ModifiersCalc`;
  }

  function archetypePageForItem(normalized, archetypeHint) {
    if (!normalized) return null;

    for (const rule of ARCHETYPE_PAGE_RULES) {
      if (!rule.pattern.test(normalized)) continue;

      const suffix = rule.allowed.has(archetypeHint) ? archetypeHint : rule.fallback;
      return pageUrl(`${rule.page}_${suffix}`);
    }

    return null;
  }

  function poe2dbModifierUrlForItem(itemText, options = {}) {
    const normalized = String(itemText ?? "").replace(/\s+/g, " ").trim();
    const archetypeUrl = archetypePageForItem(normalized, options.archetypeHint ?? null);
    if (archetypeUrl) return archetypeUrl;

    for (const [pattern, page] of MODIFIER_PAGE_RULES) {
      if (pattern.test(normalized)) {
        return pageUrl(page);
      }
    }

    return normalized
      ? `${POE2DB_BASE_URL}/search?q=${encodeURIComponent(normalized)}`
      : `${POE2DB_BASE_URL}/`;
  }

  globalThis.poe2dbModifierUrlForItem = poe2dbModifierUrlForItem;
})();
