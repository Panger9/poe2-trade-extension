import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const source = await readFile("src/item-query.js", "utf8");
const context = { globalThis: {} };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(source, context, { filename: "src/item-query.js" });

const {
  extractItemCategoryFromDocument,
  extractPoe2DbLookupTextFromDocument,
  extractSelectedItemQueryFromDocument
} = context;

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
        <div class="multiselect">
          <input class="multiselect__input" placeholder="Search Items..." value="" />
          <div class="multiselect__content-wrapper">
            <span class="multiselect__option">Foci</span>
            <span class="multiselect__option">Wands</span>
          </div>
        </div>
      </div>
    </div>
  `),
  "",
  "hidden option list must not become selected item"
);

{
  const dom = new JSDOM(`
    <div class="search-panel">
      <div class="search-left">
        <div class="multiselect">
          <input class="multiselect__input" placeholder="Search Items..." value="" />
          <div class="multiselect__content-wrapper">
            <span class="multiselect__option">Foci</span>
            <span class="multiselect__option">Wands</span>
          </div>
        </div>
      </div>
      <div class="filter">
        <div class="filter-title">Item Category</div>
        <div class="multiselect filter-select">
          <span class="multiselect__single">Wands</span>
          <div class="multiselect__content-wrapper">
            <span class="multiselect__option">Foci</span>
          </div>
        </div>
      </div>
    </div>
  `);

  assertEqual(extractItemCategoryFromDocument(dom.window.document), "Wands", "category selection");
  assertEqual(extractPoe2DbLookupTextFromDocument(dom.window.document), "Wands", "lookup falls back to category");
}

{
  const dom = new JSDOM(`
    <div class="search-panel">
      <div class="search-left">
        <div class="multiselect">
          <input class="multiselect__input" placeholder="Search Items..." value="" />
        </div>
      </div>
      <div class="filter filter-property full-span">
        <span class="filter-body">
          <span class="filter-title filter-title-clickable">
            <span>Item Category</span>
          </span>
          <span class="sep"></span>
          <div tabindex="0" class="multiselect filter-select modified">
            <div class="multiselect__tags">
              <span class="multiselect__single">Helmet</span>
              <input class="multiselect__input" value="" />
            </div>
            <div class="multiselect__content-wrapper">
              <span class="multiselect__option">Foci</span>
              <span class="multiselect__option">Helmet</span>
            </div>
          </div>
        </span>
      </div>
    </div>
  `);

  assertEqual(extractItemCategoryFromDocument(dom.window.document), "Helmet", "nested category title");
  assertEqual(extractPoe2DbLookupTextFromDocument(dom.window.document), "Helmet", "lookup uses nested category title");
}

{
  const dom = new JSDOM(`
    <div class="search-advanced-pane blue">
      <div class="filter-group expanded">
        <div class="filter-group-body">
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
                <div class="multiselect__content-wrapper" style="display: none;">
                  <ul class="multiselect__content">
                    <li class="multiselect__element">
                      <span class="multiselect__option multiselect__option--selected"><span>Helmet</span><br></span>
                    </li>
                    <li class="multiselect__element">
                      <span class="multiselect__option"><span>Focus</span><br></span>
                    </li>
                  </ul>
                </div>
              </div>
            </span>
          </div>
        </div>
      </div>
    </div>
  `);

  assertEqual(extractItemCategoryFromDocument(dom.window.document), "Helmet", "placeholder-backed category");
  assertEqual(extractPoe2DbLookupTextFromDocument(dom.window.document), "Helmet", "lookup uses placeholder-backed category");
}

console.log("Item query test passed: 7 cases.");
