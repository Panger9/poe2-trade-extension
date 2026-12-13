// Checks the generated data against concrete PoE2 1.0 values (cross-checked with PoB's
// QueryMods and the PoE2DB modifier tables) and the runtime resolver on top of it.
import { existsSync } from "node:fs";
import { assert, assertClose, assertEqual, loadClassicScripts, readJson, report } from "./helpers.mjs";

const data = await readJson("src/data/stat-maxes.json");
const { Poe2Weights } = await loadClassicScripts(["src/weights.js"]);
const resolver = Poe2Weights.createResolver(data);
let checks = 0;

assertEqual(data.version, 2, "data version");
assert(data.categories.length >= 30, "categories present");
assert(Object.keys(data.bases).length > 1000, "base type map present");
assert(Object.keys(data.pools.explicit).length > 500, "explicit pool has data");
for (const pool of ["explicit", "desecrated", "enchant", "implicit", "rune", "pseudo"]) {
  assert(Object.keys(data.pools[pool] ?? {}).length > 10, `pool ${pool} has data`);
  checks += 1;
}

function expectItem(statId, context, max, weight) {
  const resolved = resolver.resolve(statId, context);
  assert(resolved, `${statId} resolves for ${JSON.stringify(context)}`);
  assertEqual(resolved.source, "item", `${statId} ${JSON.stringify(context)} source`);
  assertClose(resolved.max, max, `${statId} ${JSON.stringify(context)} max`);
  if (weight != null) assertClose(resolved.weight, weight, `${statId} ${JSON.stringify(context)} weight`);
  checks += 1;
}

const LIFE = "explicit.stat_3299347043";
const SPIRIT = "explicit.stat_3981240776";
const SPELL_DAMAGE = "explicit.stat_2974417149";
const LIGHTNING_SPELL_LEVELS = "explicit.stat_1545858329";
const MANA_ON_KILL = "explicit.stat_1368271171";
const COLD_TO_ATTACKS = "explicit.stat_4067062424";
const LOCAL_EVASION = "explicit.stat_53045048";

expectItem(LIFE, { category: "accessory.ring" }, 119, 0.84);
expectItem(LIFE, { category: "accessory.belt" }, 174, 0.575);
expectItem(LIFE, { category: "armour.chest" }, 214, 0.467);
expectItem(LIFE, { category: "armour.focus" }, 39, 2.56);
expectItem(SPIRIT, { category: "accessory.amulet" }, 50, 2);
expectItem(SPIRIT, { category: "armour.chest" }, 61, 1.64);
expectItem("desecrated.stat_3981240776", { category: "weapon.staff" }, 50, 2);
expectItem(SPELL_DAMAGE, { category: "accessory.amulet" }, 30, 3.33);
expectItem(SPELL_DAMAGE, { category: "weapon.wand" }, 119, 0.84);
expectItem(SPELL_DAMAGE, { category: "weapon.staff" }, 238, 0.42);
expectItem(LIGHTNING_SPELL_LEVELS, { category: "weapon.wand" }, 5, 20);
expectItem(LIGHTNING_SPELL_LEVELS, { category: "weapon.staff" }, 7, 14.3);
expectItem(MANA_ON_KILL, { category: "accessory.ring" }, 27, 3.7);
expectItem(MANA_ON_KILL, { category: "weapon.staff" }, 45, 2.22);

// "Adds # to #" is compared by its average on the trade site: (27 + 34) / 2.
expectItem(COLD_TO_ATTACKS, { category: "accessory.ring" }, 30.5, 3.28);

// Fractured and crafted reuse the explicit ranges.
expectItem("fractured.stat_3299347043", { category: "accessory.ring" }, 119, 0.84);
expectItem("crafted.stat_3299347043", { category: "accessory.ring" }, 119, 0.84);

// Base type wins over category and selects the armour archetype.
expectItem(LOCAL_EVASION, { category: "armour.chest" }, 300);
expectItem(LOCAL_EVASION, { base: "Ancestral Mail" }, 161);
expectItem(LOCAL_EVASION, { category: "armour.helmet", base: "Ancestral Mail" }, 161);
assertEqual(resolver.contextLabel({ base: "Ancestral Mail" }), "Body Armour (Str/Dex)", "archetype label");
checks += 1;

// An archetype that cannot roll the stat falls back to global, flagged (local +max ES on a Str helmet).
const strHelmet = Object.entries(data.bases).find(([, key]) => key === `${data.categories.indexOf("armour.helmet")}|str`)[0];
const esOnStrHelmet = resolver.resolve("explicit.stat_4052037485", { base: strHelmet });
assertEqual(esOnStrHelmet.rollable, false, `local ES cannot roll on ${strHelmet}`);
assertEqual(esOnStrHelmet.source, "global", "not rollable archetype uses global");
expectItem("explicit.stat_4052037485", { category: "armour.helmet" }, data.pools.explicit.stat_4052037485.c[String(data.categories.indexOf("armour.helmet"))]);
checks += 2;

// Broad categories use the best member.
expectItem(SPELL_DAMAGE, { category: "weapon.caster" }, 238);
expectItem(LIFE, { category: "armour" }, 214);

// Pseudo stats use the best single contributing explicit modifier.
expectItem("pseudo.pseudo_total_fire_resistance", { category: "accessory.ring" }, 45, 2.22);
expectItem("pseudo.pseudo_total_life", { category: "accessory.ring" }, 119, 0.84);

// Not rollable on the selected item: global maximum, flagged.
const lifeOnStaff = resolver.resolve(LIFE, { category: "weapon.staff" });
assertEqual(lifeOnStaff.source, "global", "life on staff falls back to global");
assertEqual(lifeOnStaff.rollable, false, "life on staff is flagged as not rollable");
assertClose(lifeOnStaff.max, 214, "life global max");
checks += 1;

// No context: global maximum.
const lifeAnywhere = resolver.resolve(LIFE, {});
assertEqual(lifeAnywhere.source, "global", "no context uses global");
assertEqual(lifeAnywhere.rollable, true, "no context is not flagged");
checks += 1;

// Negative-only stats get a negative weight so a perfect roll still adds +100.
const negative = Object.entries(data.pools.explicit).find(([, stat]) => stat.g < 0);
assert(negative, "at least one negative-only stat (e.g. reduced Attribute Requirements)");
assert(resolver.resolve(`explicit.${negative[0]}`, {}).weight < 0, "negative stat has negative weight");
checks += 1;

// Unknown stats and count stats are skipped, never guessed.
assertEqual(resolver.resolve("explicit.stat_0", {}), null, "unknown stat");
assertEqual(resolver.resolve("pseudo.pseudo_number_of_affix_mods", {}), null, "count stat");
assertEqual(resolver.resolve("garbage", {}), null, "malformed id");
checks += 3;

// 1.0 bases missing from PoB data come from the trade item list.
const variantOf = (base) => {
  const variant = resolver.variantForBase(base);
  return variant && (variant.archetype ? `${variant.category}|${variant.archetype}` : variant.category);
};
assertEqual(variantOf("Runeforged Ancestral Mail"), "armour.chest|str_dex", "Runeforged variant");
assertEqual(variantOf("Runemastered Plumed Cap"), "armour.helmet|dex", "Runemastered variant of a new base");
assertEqual(variantOf("Phantom Kris"), "weapon.dagger", "new dagger base");
assertEqual(variantOf("Basket Trap"), "weapon.trap", "new trap at a class boundary");
assertEqual(variantOf("Claymore"), "weapon.twosword", "new two-hand sword base");
assertEqual(variantOf("Destroyer Mitts"), "armour.gloves", "ambiguous archetype falls back to category");
expectItem(LOCAL_EVASION, { base: "Runeforged Ancestral Mail" }, 161);
checks += 6;

// Category labels round-trip for the DOM fallback.
assertEqual(resolver.categoryFromLabel("Quarterstaff"), "weapon.warstaff", "Quarterstaff label");
assertEqual(resolver.categoryFromLabel("Any Caster Weapon"), "weapon.caster", "union label");
checks += 2;

// Build report: independent agreement with PoB's QueryMods trade data.
if (existsSync("data/build-report.json")) {
  const buildReport = await readJson("data/build-report.json");
  const { compared, equal } = buildReport.queryModsComparison;
  assert(compared > 2000, `QueryMods comparison size ${compared}`);
  assert(equal / compared >= 0.95, `QueryMods agreement ${(100 * equal / compared).toFixed(1)}% < 95%`);
  checks += 1;
}

report("stat data and resolver", checks);
