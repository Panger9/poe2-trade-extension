// Central configuration for the build-time data pipeline.
// Update this file first when a PoE2 patch adds item classes, sources or trade groups.

export const POB_BASE_URL = "https://repoe-fork.github.io/pob-data/poe2";
export const TRADE_STATS_URL = "https://www.pathofexile.com/api/trade2/data/stats";
// Item base list of the trade site; fills bases that PoB data does not have yet.
export const TRADE_ITEMS_URL = "https://www.pathofexile.com/api/trade2/data/items";
export const TRADE_ITEM_GROUPS = ["accessory", "armour", "flask", "jewel", "weapon"];
// Base name prefixes of 1.0 rune variants; they share the plain base's mods.
export const BASE_PREFIXES = ["Runeforged ", "Runemastered "];
export const USER_AGENT = "poe2-trade-weight-autofill/1.0 data-builder";

// Regular modifier pools. `groups` lists the trade stat groups a pool feeds.
export const MOD_SOURCES = [
  { name: "ModItem", groups: ["explicit", "fractured", "desecrated"], description: "Regular item prefixes and suffixes" },
  { name: "ModVeiled", groups: ["desecrated"], description: "Desecrated (Abyssal lord) modifiers" },
  { name: "ModJewel", groups: ["explicit", "fractured", "desecrated"], description: "Jewel prefixes and suffixes" },
  { name: "ModCharm", groups: ["explicit"], description: "Charm modifiers" },
  { name: "ModFlask", groups: ["explicit"], description: "Life and mana flask modifiers" },
  { name: "ModCorrupted", groups: ["enchant", "implicit"], description: "Corruption outcomes" }
];

// Trade groups that reuse another group's derived maxima.
// Crafted modifiers share the regular explicit ranges (PoB's ModMaster export is legacy data).
export const GROUP_POOLS = {
  explicit: "explicit",
  fractured: "explicit",
  crafted: "explicit",
  desecrated: "desecrated",
  enchant: "enchant",
  implicit: "implicit",
  rune: "rune",
  pseudo: "pseudo"
};
export const ESSENCE_SOURCE = { name: "Essence" };
export const RUNE_SOURCE = { name: "ModRunes", groups: ["rune"] };
// PoB's own trade-query data: used to fill groups we cannot derive (implicit, enchant, rune)
// and as an independent cross-check in tests.
export const QUERY_MODS_SOURCE = { name: "QueryMods" };

export const BASE_FILES = [
  "amulet", "axe", "belt", "body", "boots", "bow", "claw", "crossbow", "dagger", "fishing",
  "flail", "flask", "focus", "gloves", "helmet", "jewel", "mace", "quiver", "ring", "sceptre",
  "shield", "spear", "staff", "sword", "talisman", "traptool", "wand"
];

// Trade item categories (ids from /api/trade2/data/filters) with readable labels.
export const CATEGORIES = {
  "accessory.amulet": "Amulet",
  "accessory.ring": "Ring",
  "accessory.belt": "Belt",
  "armour.helmet": "Helmet",
  "armour.chest": "Body Armour",
  "armour.gloves": "Gloves",
  "armour.boots": "Boots",
  "armour.quiver": "Quiver",
  "armour.shield": "Shield",
  "armour.buckler": "Buckler",
  "armour.focus": "Focus",
  "weapon.claw": "Claw",
  "weapon.dagger": "Dagger",
  "weapon.onesword": "One-Handed Sword",
  "weapon.oneaxe": "One-Handed Axe",
  "weapon.onemace": "One-Handed Mace",
  "weapon.spear": "Spear",
  "weapon.flail": "Flail",
  "weapon.twosword": "Two-Handed Sword",
  "weapon.twoaxe": "Two-Handed Axe",
  "weapon.twomace": "Two-Handed Mace",
  "weapon.warstaff": "Quarterstaff",
  "weapon.talisman": "Talisman",
  "weapon.bow": "Bow",
  "weapon.crossbow": "Crossbow",
  "weapon.wand": "Wand",
  "weapon.sceptre": "Sceptre",
  "weapon.staff": "Staff",
  "weapon.rod": "Fishing Rod",
  "weapon.trap": "Trap",
  "jewel": "Jewel",
  "flask.life": "Life Flask",
  "flask.mana": "Mana Flask",
  "flask.charm": "Charm"
};

// Broad trade categories resolve to the maximum over their members.
export const CATEGORY_UNIONS = {
  "weapon": Object.keys(CATEGORIES).filter((id) => id.startsWith("weapon.")),
  "weapon.onemelee": ["weapon.claw", "weapon.dagger", "weapon.onesword", "weapon.oneaxe", "weapon.onemace", "weapon.spear", "weapon.flail"],
  "weapon.unarmed": [],
  "weapon.twomelee": ["weapon.twosword", "weapon.twoaxe", "weapon.twomace", "weapon.warstaff", "weapon.talisman"],
  "weapon.ranged": ["weapon.bow", "weapon.crossbow"],
  "weapon.caster": ["weapon.wand", "weapon.sceptre", "weapon.staff"],
  "armour": ["armour.helmet", "armour.chest", "armour.gloves", "armour.boots", "armour.quiver", "armour.shield", "armour.buckler", "armour.focus"],
  "accessory": ["accessory.amulet", "accessory.ring", "accessory.belt"],
  "flask": ["flask.life", "flask.mana", "flask.charm"]
};

export const ARMOUR_ARCHETYPES = ["str", "dex", "int", "str_dex", "str_int", "dex_int", "str_dex_int"];

// PoB base `type` (+ subType/tags) -> trade category.
export function categoryForBase(base) {
  const tags = base.tags ?? {};
  switch (base.type) {
    case "Amulet": return "accessory.amulet";
    case "Ring": return "accessory.ring";
    case "Belt": return "accessory.belt";
    case "Helmet": return "armour.helmet";
    case "Body Armour": return "armour.chest";
    case "Gloves": return "armour.gloves";
    case "Boots": return "armour.boots";
    case "Quiver": return "armour.quiver";
    case "Shield": return tags.buckler ? "armour.buckler" : "armour.shield";
    case "Focus": return "armour.focus";
    case "Claw": return "weapon.claw";
    case "Dagger": return "weapon.dagger";
    case "One Hand Sword": return "weapon.onesword";
    case "One Hand Axe": return "weapon.oneaxe";
    case "One Hand Mace": return "weapon.onemace";
    case "Spear": return "weapon.spear";
    case "Flail": return "weapon.flail";
    case "Two Hand Sword": return "weapon.twosword";
    case "Two Hand Axe": return "weapon.twoaxe";
    case "Two Hand Mace": return "weapon.twomace";
    case "Staff": return tags.warstaff ? "weapon.warstaff" : "weapon.staff";
    case "Talisman": return "weapon.talisman";
    case "Bow": return "weapon.bow";
    case "Crossbow": return "weapon.crossbow";
    case "Wand": return "weapon.wand";
    case "Sceptre": return "weapon.sceptre";
    case "Fishing Rod": return "weapon.rod";
    case "TrapTool": return "weapon.trap";
    case "Jewel": return "jewel";
    case "Charm": return "flask.charm";
    case "Flask": return base.subType === "Mana" ? "flask.mana" : "flask.life";
    default: return null;
  }
}

export function archetypeForBase(base) {
  const tags = base.tags ?? {};
  return ARMOUR_ARCHETYPES.find((arch) => tags[`${arch}_armour`]) ?? null;
}

// Item class names used by ModMaster `types` and Essence `mods`.
export const ITEM_CLASS_CATEGORIES = {
  "Amulet": ["accessory.amulet"],
  "Ring": ["accessory.ring"],
  "Belt": ["accessory.belt"],
  "Helmet": ["armour.helmet"],
  "Body Armour": ["armour.chest"],
  "Gloves": ["armour.gloves"],
  "Boots": ["armour.boots"],
  "Quiver": ["armour.quiver"],
  "Shield": ["armour.shield"],
  "Buckler": ["armour.buckler"],
  "Focus": ["armour.focus"],
  "Claw": ["weapon.claw"],
  "Dagger": ["weapon.dagger"],
  "One Hand Sword": ["weapon.onesword"],
  "One Handed Sword": ["weapon.onesword"],
  "Thrusting One Handed Sword": ["weapon.onesword"],
  "One Hand Axe": ["weapon.oneaxe"],
  "One Handed Axe": ["weapon.oneaxe"],
  "One Hand Mace": ["weapon.onemace"],
  "One Handed Mace": ["weapon.onemace"],
  "Spear": ["weapon.spear"],
  "Flail": ["weapon.flail"],
  "Two Hand Sword": ["weapon.twosword"],
  "Two Handed Sword": ["weapon.twosword"],
  "Two Hand Axe": ["weapon.twoaxe"],
  "Two Handed Axe": ["weapon.twoaxe"],
  "Two Hand Mace": ["weapon.twomace"],
  "Two Handed Mace": ["weapon.twomace"],
  "Quarterstaff": ["weapon.warstaff"],
  "Warstaff": ["weapon.warstaff"],
  "Talisman": ["weapon.talisman"],
  "Bow": ["weapon.bow"],
  "Crossbow": ["weapon.crossbow"],
  "Wand": ["weapon.wand"],
  "Sceptre": ["weapon.sceptre"],
  "Staff": ["weapon.staff"],
  "Flask": ["flask.life", "flask.mana"],
  "Life Flask": ["flask.life"],
  "Mana Flask": ["flask.mana"],
  "Charm": ["flask.charm"],
  "Jewel": ["jewel"]
};

const ARMOUR_SLOTS = ["armour.helmet", "armour.chest", "armour.gloves", "armour.boots", "armour.shield", "armour.buckler", "armour.focus"];
const MARTIAL_WEAPONS = CATEGORY_UNIONS.weapon.filter((id) => !["weapon.wand", "weapon.staff", "weapon.sceptre", "weapon.rod", "weapon.trap"].includes(id));

// ModRunes slot keys -> categories a rune with that slot can be socketed into.
export const RUNE_SLOT_CATEGORIES = {
  "armour": ARMOUR_SLOTS,
  "caster": ["weapon.wand", "weapon.staff"],
  "weapon": MARTIAL_WEAPONS,
  "martial weapon wand or staff": [...MARTIAL_WEAPONS, "weapon.wand", "weapon.staff"],
  "body armour": ["armour.chest"],
  "boots": ["armour.boots"],
  "helmet": ["armour.helmet"],
  "gloves": ["armour.gloves"],
  "shield": ["armour.shield"],
  "buckler": ["armour.buckler"],
  "focus": ["armour.focus"],
  "staff": ["weapon.staff"],
  "wand": ["weapon.wand"],
  "sceptre": ["weapon.sceptre"],
  "talisman": ["weapon.talisman"],
  "quarterstaff": ["weapon.warstaff"],
  "crossbow": ["weapon.crossbow"],
  "bow": ["weapon.bow"],
  "spear": ["weapon.spear"],
  "one hand mace": ["weapon.onemace"],
  "two hand mace": ["weapon.twomace"]
};

const ONE_HAND = ["weapon.claw", "weapon.dagger", "weapon.onesword", "weapon.oneaxe", "weapon.onemace", "weapon.spear", "weapon.flail", "weapon.wand", "weapon.sceptre"];
const TWO_HAND = ["weapon.twosword", "weapon.twoaxe", "weapon.twomace", "weapon.warstaff", "weapon.talisman", "weapon.bow", "weapon.crossbow", "weapon.staff"];

// QueryMods slot keys -> categories.
export const QUERY_SLOT_CATEGORIES = {
  "Amulet": ["accessory.amulet"],
  "Ring": ["accessory.ring"],
  "Belt": ["accessory.belt"],
  "Helmet": ["armour.helmet"],
  "Helmets": ["armour.helmet"],
  "Chest": ["armour.chest"],
  "Body Armour": ["armour.chest"],
  "Gloves": ["armour.gloves"],
  "Boots": ["armour.boots"],
  "Quiver": ["armour.quiver"],
  "Shield": ["armour.shield", "armour.buckler"],
  "Focus": ["armour.focus"],
  "1HWeapon": ONE_HAND,
  "2HWeapon": TWO_HAND,
  "1HMace": ["weapon.onemace"],
  "One Hand Mace": ["weapon.onemace"],
  "2HMace": ["weapon.twomace"],
  "Two Hand Mace": ["weapon.twomace"],
  "One Hand Axe": ["weapon.oneaxe"],
  "Two Hand Axe": ["weapon.twoaxe"],
  "One Hand Sword": ["weapon.onesword"],
  "Two Hand Sword": ["weapon.twosword"],
  "Claw": ["weapon.claw"],
  "Dagger": ["weapon.dagger"],
  "Spear": ["weapon.spear"],
  "Flail": ["weapon.flail"],
  "Quarterstaff": ["weapon.warstaff"],
  "Talisman": ["weapon.talisman"],
  "Bow": ["weapon.bow"],
  "Crossbow": ["weapon.crossbow"],
  "Sceptre": ["weapon.sceptre"],
  "Staff": ["weapon.staff"],
  "Wand": ["weapon.wand"],
  "AnyJewel": ["jewel"],
  "BaseJewel": ["jewel"],
  "RadiusJewel": ["jewel"],
  "LifeFlask": ["flask.life"],
  "ManaFlask": ["flask.mana"],
  "Charm": ["flask.charm"]
};

// Pseudo stats are sums of explicit stats. Their "perfect roll" is the best single
// contributing explicit modifier (multiplier = how often it counts in the sum).
export const PSEUDO_COMPONENTS = {
  "pseudo.pseudo_total_fire_resistance": [["#% to Fire Resistance", 1], ["#% to all Elemental Resistances", 1]],
  "pseudo.pseudo_total_cold_resistance": [["#% to Cold Resistance", 1], ["#% to all Elemental Resistances", 1]],
  "pseudo.pseudo_total_lightning_resistance": [["#% to Lightning Resistance", 1], ["#% to all Elemental Resistances", 1]],
  "pseudo.pseudo_total_chaos_resistance": [["#% to Chaos Resistance", 1]],
  "pseudo.pseudo_total_all_elemental_resistances": [["#% to all Elemental Resistances", 1]],
  "pseudo.pseudo_total_elemental_resistance": [["#% to Fire Resistance", 1], ["#% to Cold Resistance", 1], ["#% to Lightning Resistance", 1], ["#% to all Elemental Resistances", 3]],
  "pseudo.pseudo_total_resistance": [["#% to Fire Resistance", 1], ["#% to Cold Resistance", 1], ["#% to Lightning Resistance", 1], ["#% to Chaos Resistance", 1], ["#% to all Elemental Resistances", 3]],
  "pseudo.pseudo_total_strength": [["# to Strength", 1], ["# to all Attributes", 1]],
  "pseudo.pseudo_total_dexterity": [["# to Dexterity", 1], ["# to all Attributes", 1]],
  "pseudo.pseudo_total_intelligence": [["# to Intelligence", 1], ["# to all Attributes", 1]],
  "pseudo.pseudo_total_all_attributes": [["# to all Attributes", 1]],
  "pseudo.pseudo_total_attributes": [["# to Strength", 1], ["# to Dexterity", 1], ["# to Intelligence", 1], ["# to all Attributes", 3]],
  "pseudo.pseudo_total_life": [["# to maximum Life", 1]],
  "pseudo.pseudo_total_mana": [["# to maximum Mana", 1]],
  "pseudo.pseudo_total_energy_shield": [["# to maximum Energy Shield", 1]],
  "pseudo.pseudo_increased_energy_shield": [["#% increased maximum Energy Shield", 1], ["#% increased Energy Shield", 1]],
  "pseudo.pseudo_increased_movement_speed": [["#% increased Movement Speed", 1]]
};
