// Runs the real content scripts against a DOM that mirrors the PoE2 trade page
// (structure captured from pathofexile.com/trade2 on PoE2 1.0) with the URL search state.
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { assert, assertEqual, readJson, report, stateUrl } from "./helpers.mjs";

const data = await readJson("src/data/stat-maxes.json");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let checks = 0;

function statRow(type, text) {
  return `
    <div class="filter full-span">
      <span class="input-group-btn"><button class="btn toggle-btn"></button></span>
      <span class="filter-body">
        <div class="filter-title filter-title-clickable"><i class="mutate-type mutate-type-${type}">${type}</i><span>${text}</span></div>
        <span class="sep"></span><input type="number" class="form-control weight" placeholder="weight">
        <span class="sep"></span><input type="number" class="form-control minmax" placeholder="min">
        <span class="sep"></span><input type="number" class="form-control minmax" placeholder="max">
      </span>
      <span class="input-group-btn"><button class="btn remove-btn"></button></span>
    </div>`;
}

function weightGroup(title, rows) {
  return `
    <div class="filter-group expanded">
      <div class="filter-group-header"><div class="filter">
        <span class="input-group-btn"><button class="btn toggle-btn"></button></span>
        <span class="filter-body">
          <div class="filter-title filter-title-clickable">${title} <div class="filter-tip"><p>Each stat value ...</p></div></div>
          <span class="input-group-btn"><button class="btn edit-btn"></button></span>
          <span class="sep"></span><input type="number" class="form-control minmax" placeholder="min">
          <span class="sep"></span><input type="number" class="form-control minmax" placeholder="max">
        </span>
        <span class="input-group-btn"><button class="btn remove-btn"></button></span>
      </div></div>
      <div class="filter-group-body">
        ${rows.join("")}
        <div class="filter filter-padded"><span class="filter-body"><div class="multiselect filter-select">+ Add Stat Filter</div></span></div>
      </div>
    </div>`;
}

const html = `<!doctype html><body><div id="trade"><div class="search-panel">
  <div class="search-bar search-advanced"><div class="search-advanced-items">
    <div class="search-advanced-pane blue">
      <div class="filter-group expanded"><div class="filter-group-header"><div class="filter">
        <span class="input-group-btn"><button class="btn toggle-btn"></button></span>
        <span class="filter-body"><span class="filter-title filter-title-clickable"><span>Type Filters</span></span></span>
      </div></div><div class="filter-group-body"></div></div>
    </div>
    <div class="search-advanced-pane brown">
      ${weightGroup("Weighted Sum v2", [
        statRow("explicit", "# to maximum Life"),
        statRow("explicit", "Adds # to # Cold damage to Attacks"),
        statRow("pseudo", "+#% total to Fire Resistance"),
        statRow("pseudo", "# Modifiers")
      ])}
      ${weightGroup("Weighted Sum", [statRow("explicit", "# to maximum Life"), statRow("explicit", "# to maximum Mana").replace('placeholder="weight"', 'placeholder="weight" value="7"')])}
    </div>
  </div></div>
</div></div></body>`;

function state(category, extraV2 = []) {
  return {
    status: { option: "securable" },
    filters: { type_filters: { filters: { category: { option: category } } } },
    stats: [
      {
        type: "weight2",
        filters: [
          { id: "explicit.stat_3299347043" },
          { id: "explicit.stat_4067062424" },
          { id: "pseudo.pseudo_total_fire_resistance" },
          { id: "pseudo.pseudo_number_of_affix_mods" },
          ...extraV2
        ]
      },
      { type: "weight", filters: [{ id: "explicit.stat_3299347043" }, { id: "explicit.stat_1050105434" }] }
    ]
  };
}

const dom = new JSDOM(html, { url: stateUrl(state("accessory.ring")), runScripts: "outside-only", pretendToBeVisual: true });
const { window } = dom;
const opened = [];
window.chrome = { runtime: { getURL: (path) => `chrome-extension://test/${path}` } };
window.fetch = async (url) => {
  if (String(url).endsWith("src/data/stat-maxes.json")) return { ok: true, json: async () => data };
  throw new Error(`unexpected fetch ${url}`);
};
window.DecompressionStream = DecompressionStream;
window.Blob = Blob;
window.Response = Response;
window.open = (url) => opened.push(url);

for (const file of ["src/weights.js", "src/trade-state.js", "src/poe2db.js", "src/content.js"]) {
  window.eval(await readFile(file, "utf8"));
}
await sleep(400);

const doc = window.document;
const groups = () => [...doc.querySelectorAll(".search-advanced-pane.brown > .filter-group")];
const weights = (groupIndex) =>
  [...groups()[groupIndex].querySelectorAll(".filter-group-body > .filter:not(.filter-padded) input.weight")];
const rowState = (groupIndex, rowIndex) => weights(groupIndex)[rowIndex].closest(".filter").dataset.poe2w;

// Auto-fill on load for Ring.
assertEqual(weights(0)[0].value, "0.84", "life on ring (100/119)");
assertEqual(weights(0)[1].value, "3.28", "cold to attacks uses average (100/30.5)");
assertEqual(weights(0)[2].value, "2.22", "pseudo total fire res (100/45)");
assertEqual(weights(0)[3].value, "", "count stat is left empty");
assertEqual(rowState(0, 3), "none", "count stat marked as no data");
assertEqual(rowState(0, 0), "item", "ring-specific value marked as item");
assertEqual(weights(1)[0].value, "0.84", "Weighted Sum (v1) group is filled too");
assert(weights(0)[0].title.includes("Ring"), "tooltip explains the source");
assertEqual(weights(1)[1].value, "7", "weight loaded with a saved search is kept");
assertEqual(rowState(1, 1), "manual", "loaded weight marked as the user's");
checks += 10;

// One fill button per weighted group, placed before the edit button; PoE2DB in Type Filters.
assertEqual(doc.querySelectorAll(".poe2w-fill").length, 2, "fill buttons injected once per weighted group");
const header = groups()[0].querySelector(".filter-group-header .filter-body");
assert(header.querySelector(".poe2w-wrap").nextElementSibling.querySelector(".edit-btn"), "fill button sits before edit button");
assertEqual(doc.querySelectorAll(".poe2w-db").length, 1, "one PoE2DB button");
checks += 3;

// The user edits a weight; then the category changes to Belt.
const setValue = (input, value) => {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
};
setValue(weights(0)[0], "5");
dom.reconfigure({ url: stateUrl(state("accessory.belt")) });
await sleep(700);
assertEqual(weights(0)[0].value, "5", "manual weight is kept on context change");
assertEqual(rowState(0, 0), "manual", "manual weight is marked");
assertEqual(weights(1)[0].value, "0.575", "auto weight follows the new category (100/174)");
assertEqual(rowState(0, 1), "global", "cold to attacks cannot roll on belts -> global fallback");
checks += 4;

// The group button overwrites everything in its group, including manual values.
groups()[0].querySelector(".poe2w-fill").click();
await sleep(300);
assertEqual(weights(0)[0].value, "0.575", "fill button overwrites manual weight");
assertEqual(weights(1)[0].value, "0.575", "other group untouched by forced fill");
checks += 2;

// A stat added later is filled as soon as the URL state contains it.
const body = groups()[0].querySelector(".filter-group-body");
body.querySelector(".filter-padded").insertAdjacentHTML("beforebegin", statRow("explicit", "# to Spirit"));
await sleep(200);
assertEqual(weights(0)[4].value, "", "row without state entry yet stays untouched");
dom.reconfigure({ url: stateUrl(state("accessory.belt", [{ id: "explicit.stat_3981240776" }])) });
await sleep(700);
assertEqual(weights(0)[4].value, "1.64", "new spirit row filled with global max (cannot roll on belts)");
checks += 2;

// The user switches a row to another stat in place: our weight follows the new stat.
const spiritRow = weights(0)[4].closest(".filter");
spiritRow.querySelector(".filter-title > span").textContent = "# to maximum Mana";
dom.reconfigure({ url: stateUrl(state("accessory.belt", [{ id: "explicit.stat_1050105434" }])) });
await sleep(700);
const manaOnBelt = String(Number((100 / data.pools.explicit.stat_1050105434.c[String(data.categories.indexOf("accessory.belt"))]).toPrecision(3)));
assertEqual(weights(0)[4].value, manaOnBelt, "auto weight follows an in-place stat switch");
assertEqual(rowState(0, 4), "item", "switched row is not locked as manual");
checks += 2;

// PoE2DB opens the modifier page of the selected category.
doc.querySelector(".poe2w-db").click();
await sleep(100);
assertEqual(opened.at(-1), "https://poe2db.tw/us/Belts#ModifiersCalc", "PoE2DB link for belts");
checks += 1;

window.close();
report("content script on trade page DOM", checks);
process.exit(0);
