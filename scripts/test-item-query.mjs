import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const source = await readFile("src/item-query.js", "utf8");
const context = { globalThis: {} };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(source, context, { filename: "src/item-query.js" });

const { extractSelectedItemQueryFromDocument } = context;

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

function detect(html) {
  const dom = new JSDOM(html);
  return extractSelectedItemQueryFromDocument(dom.window.document);
}

assertEqual(
  detect(`
    <div class="search-panel">
      <div class="search-left">
        <div class="search-select multiselect">
          <span class="multiselect__single">Wand</span>
        </div>
      </div>
    </div>
  `),
  "Wand",
  "single-value multiselect"
);

assertEqual(
  detect(`
    <div class="search-bar">
      <div class="search-left">
        <div class="multiselect">
          <div class="multiselect__tags">
            <span class="multiselect__tag"><span>Gelid Staff</span></span>
          </div>
        </div>
      </div>
    </div>
  `),
  "Gelid Staff",
  "tagged multiselect"
);

assertEqual(
  detect(`
    <div class="search-panel">
      <div class="search-left">
        <div class="multiselect">
          <input class="multiselect__input" value="Quarterstaff" />
        </div>
      </div>
    </div>
  `),
  "Quarterstaff",
  "input-backed multiselect"
);

assertEqual(
  detect(`
    <div class="search-panel">
      <div class="search-left">
        <div class="multiselect">Search Items... Wand</div>
      </div>
    </div>
  `),
  "Wand",
  "container text fallback"
);

console.log("Item query test passed: 4 cases.");
