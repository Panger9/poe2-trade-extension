import { valueFromModLine } from "../scripts/mod-values.mjs";
import { assertEqual, report } from "./helpers.mjs";

const cases = [
  // [line, trade template, expected value (null = not parsed)]
  ["+(10-15) to maximum Life", "# to maximum Life", 15],
  ["+(41-45)% to Fire Resistance", "+#% to Fire Resistance", 45],
  ["Adds (3-4) to (5-8) Cold damage to Attacks", "Adds # to # Cold damage to Attacks", 6],
  ["Adds 1 to (2-3) Cold damage to Attacks", "Adds # to # Cold damage to Attacks", 2],
  ["(36-40)% reduced Duration of Bleeding on You", "#% increased Duration of Bleeding on You", -40],
  ["15% reduced Attribute Requirements", "#% increased Attribute Requirements", -15],
  ["Dazes on Hit", "Dazes on Hit", 1],
  ["(10-20)% chance to Daze on Hit", "Dazes on Hit", 20],
  ["Gain (5-7) Mana per enemy killed", "Gain # Mana per enemy killed", 7],
  ["+(1-2) to Level of all Lightning Spell Skills", "# to Level of all Lightning Spell Skills", 2],
  ["-20% to all Elemental Resistances", "+#% to all Elemental Resistances", -20],
  ["-(20-10)% to Fire Resistance", "+#% to Fire Resistance", -20],
  ["(-30--20)% to Chaos Resistance", "+#% to Chaos Resistance", -30],
  ["+(-5-10)% to Cold Resistance", "+#% to Cold Resistance", 10],
  ["Loads 2 additional bolts", "Loads an additional bolt", 2],
  ["", "# to maximum Life", null]
];

for (const [line, template, expected] of cases) {
  const actual = valueFromModLine(line, template)?.value ?? null;
  assertEqual(actual, expected, `${line} ~ ${template}`);
}

assertEqual(valueFromModLine("Adds (3-4) to (5-8) Fire damage", "# to maximum Life", { strict: true }), null, "strict mode rejects foreign templates");

report("mod value parsing", cases.length + 1);
