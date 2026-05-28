import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const dom = new JSDOM(
  `
    <div class="search-panel">
      <div class="search-left">
        <div class="multiselect">
          <input class="multiselect__input" placeholder="Search Items..." value="" />
          <div class="multiselect__content-wrapper">
            <span class="multiselect__option">Foci</span>
            <span class="multiselect__option">Helmet</span>
          </div>
        </div>
      </div>
      <div class="filter filter-property full-span">
        <span class="filter-body">
          <div class="filter-title">
            Item Category
          </div>
          <span class="sep"></span>
          <div tabindex="-1" class="multiselect filter-select modified" style="width: 271px;">
            <div class="multiselect__tags">
              <input
                name=""
                type="text"
                autocomplete="off"
                placeholder="Helmet"
                class="multiselect__input"
                value=""
              />
            </div>
            <div class="multiselect__content-wrapper">
              <span class="multiselect__option">Foci</span>
              <span class="multiselect__option">Helmet</span>
            </div>
          </div>
        </span>
      </div>
      <div class="filter filter-property">
        <span class="filter-body">
          <div class="filter-title">
            Armour
            <div class="filter-tip"><p>Includes base value, local modifiers, and maximum quality</p></div>
          </div>
          <span class="sep"></span>
          <input type="number" placeholder="min" class="form-control minmax" value="" />
          <span class="sep"></span>
          <input type="number" placeholder="max" class="form-control minmax" value="" />
        </span>
      </div>
      <div class="filter filter-property spaced">
        <span class="filter-body">
          <div class="filter-title">
            Evasion
            <div class="filter-tip"><p>Includes base value, local modifiers, and maximum quality</p></div>
          </div>
          <span class="sep"></span>
          <input type="number" placeholder="min" class="form-control minmax" value="" />
          <span class="sep"></span>
          <input type="number" placeholder="max" class="form-control minmax" value="" />
        </span>
      </div>
      <div class="filter filter-property">
        <span class="filter-body">
          <div class="filter-title">
            Energy Shield
            <div class="filter-tip"><p>Includes base value, local modifiers, and maximum quality</p></div>
          </div>
          <span class="sep"></span>
          <input type="number" placeholder="min" class="form-control minmax modified" value="" />
          <span class="sep"></span>
          <input type="number" placeholder="max" class="form-control minmax" value="" />
        </span>
      </div>
      <div class="controls">
        <div class="controls-right">
          <button class="btn clear-btn" type="button">Clear</button>
        </div>
      </div>
    </div>
  `,
  { url: "https://www.pathofexile.com/trade2/search/Standard" }
);

const openedUrls = [];
const context = {
  console,
  document: dom.window.document,
  Event: dom.window.Event,
  MutationObserver: dom.window.MutationObserver,
  Node: dom.window.Node,
  setTimeout: dom.window.setTimeout.bind(dom.window),
  window: {
    setTimeout: dom.window.setTimeout.bind(dom.window),
    open(url) {
      openedUrls.push(url);
    }
  },
  chrome: {
    runtime: {
      getURL(path) {
        return `chrome-extension://test/${path}`;
      }
    }
  },
  globalThis: null
};
context.globalThis = context;

vm.createContext(context);

for (const file of ["src/item-query.js", "src/poe2db.js", "src/content.js"]) {
  vm.runInContext(await readFile(file, "utf8"), context, { filename: file });
}

const button = dom.window.document.querySelector(".poe2db-item-link-button");
if (!button) {
  throw new Error("PoE2DB button was not attached");
}

button.click();

const expected = "https://poe2db.tw/us/Helmets_int#ModifiersCalc";
const actual = openedUrls[0];
if (actual !== expected) {
  throw new Error(`PoE2DB button URL: expected ${expected}, got ${actual}`);
}

console.log("PoE2DB button test passed: Helmet category with Energy Shield opens int modifier page.");
