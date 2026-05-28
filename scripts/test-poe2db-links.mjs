import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile("src/poe2db.js", "utf8");
const context = { globalThis: {} };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(source, context, { filename: "src/poe2db.js" });

const { poe2dbModifierUrlForItem } = context;

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

const cases = [
  ["Wand", {}, "https://poe2db.tw/us/Wands#ModifiersCalc"],
  ["Wands", {}, "https://poe2db.tw/us/Wands#ModifiersCalc"],
  ["Foci", {}, "https://poe2db.tw/us/Foci#ModifiersCalc"],
  ["Omen Wand", {}, "https://poe2db.tw/us/Wands#ModifiersCalc"],
  ["Gelid Staff", {}, "https://poe2db.tw/us/Staves#ModifiersCalc"],
  ["Quarterstaff", {}, "https://poe2db.tw/us/Staves#ModifiersCalc"],
  ["Warstaff", {}, "https://poe2db.tw/us/Warstaves#ModifiersCalc"],
  ["Crossbow", {}, "https://poe2db.tw/us/Crossbows#ModifiersCalc"],
  ["Stellar Amulet", {}, "https://poe2db.tw/us/Amulets#ModifiersCalc"],
  ["Gold Ring", {}, "https://poe2db.tw/us/Rings#ModifiersCalc"],
  ["Heavy Belt", {}, "https://poe2db.tw/us/Belts#ModifiersCalc"],
  ["Helmet", { archetypeHint: "int" }, "https://poe2db.tw/us/Helmets_int#ModifiersCalc"],
  ["Body Armour", { archetypeHint: "str_dex" }, "https://poe2db.tw/us/Body_Armours_str_dex#ModifiersCalc"],
  ["Shield", { archetypeHint: "str_int" }, "https://poe2db.tw/us/Shields_str_int#ModifiersCalc"],
  ["Shield", { archetypeHint: "dex" }, "https://poe2db.tw/us/Shields_str#ModifiersCalc"],
  ["Sacrificial Robe", {}, "https://poe2db.tw/us/Body_Armours_str#ModifiersCalc"],
  ["Waystone", {}, "https://poe2db.tw/us/Waystones#ModifiersCalc"],
  ["Precursor Tablet", {}, "https://poe2db.tw/us/Tablets#ModifiersCalc"],
  ["Unknown Custom Query", {}, "https://poe2db.tw/us/search?q=Unknown%20Custom%20Query"],
  ["", {}, "https://poe2db.tw/us/"]
];

for (const [input, options, expected] of cases) {
  assertEqual(poe2dbModifierUrlForItem(input, options), expected, `PoE2DB URL for ${input || "<empty>"}`);
}

console.log(`PoE2DB link test passed: ${cases.length} cases.`);
