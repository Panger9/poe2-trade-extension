import { assertEqual, loadClassicScripts, report } from "./helpers.mjs";

const { Poe2Db } = await loadClassicScripts(["src/poe2db.js"]);
const page = (name) => `https://poe2db.tw/us/${name}#ModifiersCalc`;

// Every page below was checked to exist on poe2db.tw for PoE2 1.0.
const cases = [
  [{ category: "weapon.warstaff" }, page("Quarterstaves")],
  [{ category: "weapon.staff" }, page("Staves")],
  [{ category: "weapon.wand" }, page("Wands")],
  [{ category: "armour.focus" }, page("Foci")],
  [{ category: "armour.buckler" }, page("Bucklers")],
  [{ category: "armour.shield", archetype: "str_int" }, page("Shields")],
  [{ category: "armour.chest" }, page("Body_Armours")],
  [{ category: "armour.chest", archetype: "str_dex" }, page("Body_Armours_str_dex")],
  [{ category: "armour.helmet", archetype: "int" }, page("Helmets_int")],
  [{ category: "armour.boots", archetype: "bogus" }, page("Boots")],
  [{ category: "weapon.onemace" }, page("One_Hand_Maces")],
  [{ category: "weapon.twosword" }, page("Two_Hand_Swords")],
  [{ category: "accessory.ring" }, page("Rings")],
  [{ category: "jewel" }, page("Jewels")],
  [{ category: "flask.charm" }, page("Charms")],
  [{ category: "map.waystone" }, page("Waystones")],
  [{ category: "map.tablet" }, page("Tablets")],
  [{ category: null, base: "Gelid Staff" }, "https://poe2db.tw/us/Gelid_Staff"],
  [{ category: "weapon" }, "https://poe2db.tw/us/"],
  [{}, "https://poe2db.tw/us/"]
];

for (const [context, expected] of cases) {
  assertEqual(Poe2Db.poe2dbUrl(context), expected, `PoE2DB URL for ${JSON.stringify(context)}`);
}

const hint = (filters) => Poe2Db.archetypeFromDefenceFilters({ filters: { equipment_filters: { filters } } });
assertEqual(hint({ es: { min: 100 } }), "int", "ES filter -> int");
assertEqual(hint({ ar: { min: 1 }, ev: { max: 9 } }), "str_dex", "AR+EV -> str_dex");
assertEqual(hint({}), null, "no defence filter");

report("PoE2DB links", cases.length + 3);
