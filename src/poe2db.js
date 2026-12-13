// Builds the PoE2DB modifier page link for the current search (category, base, archetype).
// Classic script: exposes globalThis.Poe2Db.
(() => {
  const BASE_URL = "https://poe2db.tw/us";

  // Trade category id -> PoE2DB page (verified against poe2db.tw for PoE2 1.0).
  const CATEGORY_PAGES = {
    "accessory.amulet": "Amulets",
    "accessory.ring": "Rings",
    "accessory.belt": "Belts",
    "armour.helmet": "Helmets",
    "armour.chest": "Body_Armours",
    "armour.gloves": "Gloves",
    "armour.boots": "Boots",
    "armour.quiver": "Quivers",
    "armour.shield": "Shields",
    "armour.buckler": "Bucklers",
    "armour.focus": "Foci",
    "weapon.claw": "Claws",
    "weapon.dagger": "Daggers",
    "weapon.onesword": "One_Hand_Swords",
    "weapon.oneaxe": "One_Hand_Axes",
    "weapon.onemace": "One_Hand_Maces",
    "weapon.spear": "Spears",
    "weapon.flail": "Flails",
    "weapon.twosword": "Two_Hand_Swords",
    "weapon.twoaxe": "Two_Hand_Axes",
    "weapon.twomace": "Two_Hand_Maces",
    "weapon.warstaff": "Quarterstaves",
    "weapon.talisman": "Talismans",
    "weapon.bow": "Bows",
    "weapon.crossbow": "Crossbows",
    "weapon.wand": "Wands",
    "weapon.sceptre": "Sceptres",
    "weapon.staff": "Staves",
    "weapon.rod": "Fishing_Rods",
    "weapon.trap": "Traps",
    "jewel": "Jewels",
    "flask.life": "Life_Flasks",
    "flask.mana": "Mana_Flasks",
    "flask.charm": "Charms",
    "map.waystone": "Waystones",
    "map.tablet": "Tablets",
    "sanctum.relic": "Relics"
  };

  // Only these pages have per-archetype sub pages (e.g. Body_Armours_str_dex).
  const ARCHETYPE_PAGES = new Set(["armour.helmet", "armour.chest", "armour.gloves", "armour.boots"]);
  const ARCHETYPES = new Set(["str", "dex", "int", "str_dex", "str_int", "dex_int", "str_dex_int"]);

  function pageUrl(page) {
    return `${BASE_URL}/${page}#ModifiersCalc`;
  }

  /**
   * @param {{ category?: string|null, base?: string|null, archetype?: string|null }} context
   */
  function poe2dbUrl(context = {}) {
    const category = context.category ?? null;
    const page = category ? CATEGORY_PAGES[category] : null;
    if (page) {
      const archetype = ARCHETYPES.has(context.archetype) ? context.archetype : null;
      return pageUrl(archetype && ARCHETYPE_PAGES.has(category) ? `${page}_${archetype}` : page);
    }

    const base = String(context.base ?? "").replace(/\s+/g, " ").trim();
    if (base) return `${BASE_URL}/${encodeURIComponent(base.replace(/ /g, "_"))}`;
    return `${BASE_URL}/`;
  }

  // Equipment filters with a min/max set hint at the armour archetype when no base is selected.
  function archetypeFromDefenceFilters(state) {
    const filters = state?.filters?.equipment_filters?.filters ?? {};
    const used = (key) => {
      const value = filters[key];
      return value && (value.min != null || value.max != null);
    };
    const parts = [];
    if (used("ar")) parts.push("str");
    if (used("ev")) parts.push("dex");
    if (used("es")) parts.push("int");
    return parts.length ? parts.join("_") : null;
  }

  globalThis.Poe2Db = { poe2dbUrl, archetypeFromDefenceFilters, CATEGORY_PAGES };
})();
