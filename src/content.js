// PoE2 Trade Weight Autofill: fills Weighted Sum weights with normalized defaults
// (weight = 100 / highest possible roll for the selected item type).
(() => {
  if (globalThis.__poe2WeightAutofill) return;
  globalThis.__poe2WeightAutofill = true;

  const { createResolver } = globalThis.Poe2Weights;
  const TradeState = globalThis.Poe2TradeState;
  const { poe2dbUrl, archetypeFromDefenceFilters } = globalThis.Poe2Db;

  const DATA_URL = chrome.runtime.getURL("src/data/stat-maxes.json");
  const TRADE_STATS_URL = `${location.origin}/api/trade2/data/stats`;
  const STYLE_ID = "poe2w-style";
  const FILL_BUTTON_CLASS = "poe2w-fill";
  const DB_BUTTON_CLASS = "poe2w-db";
  const LOG_PREFIX = "[poe2-weight-autofill]";

  /**
   * Ownership per weight input: { statId, auto: value we wrote, user: typed/loaded by the user }.
   * Inputs can be reused by the page for another stat (row removed above), so ownership is
   * re-derived whenever an input shows a different stat.
   */
  const inputInfo = new WeakMap();
  /** Every weight value written per stat id, to recognize our own values on reused inputs. */
  const writtenValues = new Map();
  let resolverPromise = null;
  let textIndexPromise = null;
  let scanTimer = 0;
  let scanRunning = false;
  let scanQueued = false;
  let staleRetries = 0;
  let lastHref = location.href;
  /** Weighted group whose ⚖ button was clicked; refilled (forced) on the next successful scan. */
  let pendingForce = null;
  /** The filter panel; mutations outside of it are ignored. */
  let panelElement = null;

  // ---------------------------------------------------------------------------
  // Data

  function loadResolver() {
    resolverPromise ??= fetch(DATA_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`stat data ${response.status}`);
        return response.json();
      })
      .then(createResolver)
      .catch((error) => {
        resolverPromise = null;
        throw error;
      });
    return resolverPromise;
  }

  // Fallback only: maps (type, text) -> stat id when the URL carries no search state.
  function loadTextIndex() {
    textIndexPromise ??= fetch(TRADE_STATS_URL, { credentials: "same-origin" })
      .then((response) => {
        if (!response.ok) throw new Error(`trade stats ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        const index = new Map();
        for (const group of payload.result ?? []) {
          for (const entry of group.entries ?? []) {
            const key = `${String(entry.type).toLowerCase()}|${normalize(entry.text).toLowerCase()}`;
            const list = index.get(key) ?? [];
            list.push(entry.id);
            index.set(key, list);
          }
        }
        return index;
      })
      .catch((error) => {
        textIndexPromise = null;
        throw error;
      });
    return textIndexPromise;
  }

  // ---------------------------------------------------------------------------
  // DOM helpers

  function normalize(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }

  function directText(element) {
    if (!element) return "";
    return normalize(
      [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join(" ")
    );
  }

  function statPane() {
    return document.querySelector(".search-advanced-pane.brown");
  }

  function domStatGroups() {
    const pane = statPane();
    return pane ? [...pane.querySelectorAll(":scope > .filter-group")] : [];
  }

  function groupType(group) {
    const title = group.querySelector(":scope > .filter-group-header .filter-title");
    return TradeState.groupTypeFromTitle(directText(title));
  }

  function statRows(group) {
    return [...group.querySelectorAll(":scope > .filter-group-body > .filter")].filter(
      (row) => !row.classList.contains("filter-padded") && row.querySelector(":scope > .filter-body > .filter-title")
    );
  }

  function rowStatText(row) {
    const title = row.querySelector(":scope > .filter-body > .filter-title");
    const span = title?.querySelector(":scope > span");
    if (span) return normalize(span.textContent);
    const clone = title?.cloneNode(true);
    clone?.querySelectorAll(".filter-tip, .mutate-type").forEach((element) => element.remove());
    return normalize(clone?.textContent);
  }

  function rowStatType(row) {
    const type = normalize(row.querySelector(".filter-title > .mutate-type")?.textContent).toLowerCase();
    return type || "explicit";
  }

  function setInputValue(input, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (setter) setter.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // ---------------------------------------------------------------------------
  // Item context

  function domItemContext(resolver) {
    // Fallback when the URL has no state: read the visible Item Category and base selection.
    let category = null;
    for (const row of document.querySelectorAll(".search-advanced-pane.blue .filter")) {
      if (directText(row.querySelector(".filter-title")).toLowerCase() !== "item category") continue;
      const select = row.querySelector(".multiselect");
      const label = normalize(select?.querySelector(".multiselect__single")?.textContent)
        || normalize(select?.querySelector(".multiselect__input")?.getAttribute("placeholder"));
      category = resolver.categoryFromLabel(label);
      break;
    }
    const baseText = normalize(document.querySelector(".search-bar .search-left .multiselect__single")?.textContent);
    return { category, base: baseText && resolver.variantForBase(baseText) ? baseText : null };
  }

  function contextFromState(state, resolver) {
    const context = TradeState.itemContextFromState(state);
    return {
      category: context.category,
      base: context.base && resolver.variantForBase(context.base) ? context.base : null
    };
  }

  // ---------------------------------------------------------------------------
  // Mapping DOM rows to stat ids

  const ROW_TYPE_GROUPS = {
    explicit: "explicit", implicit: "implicit", fractured: "fractured", crafted: "crafted", enchant: "enchant",
    augment: "rune", rune: "rune", desecrated: "desecrated", pseudo: "pseudo", sanctum: "sanctum", skill: "skill"
  };

  // Cheap sanity check against a stale URL: the row's stat type badge must match the id's group.
  // Unknown (e.g. translated) badges are not checked.
  function rowMatchesStatGroup(row, statId) {
    const badge = normalize(row.querySelector(".filter-title > .mutate-type")?.textContent).toLowerCase();
    const expected = ROW_TYPE_GROUPS[badge];
    return !expected || String(statId).startsWith(`${expected}.`);
  }

  /**
   * Returns [{ group, type, rows: [{ row, statId }] }] for weighted groups, or null when the
   * URL state is not in sync with the DOM yet.
   */
  function mapFromState(state, groups) {
    const stateGroups = TradeState.statGroupsFromState(state);
    if (stateGroups.length !== groups.length) return null;

    const mapped = [];
    for (let index = 0; index < groups.length; index += 1) {
      const group = groups[index];
      const type = groupType(group);
      const stateGroup = stateGroups[index];
      if (type && type !== stateGroup.type) return null;
      if (!TradeState.isWeightGroupType(stateGroup.type)) continue;

      const rows = statRows(group);
      if (rows.length !== stateGroup.filters.length) return null;
      if (rows.some((row, rowIndex) => !rowMatchesStatGroup(row, stateGroup.filters[rowIndex].id))) return null;
      mapped.push({
        group,
        type: stateGroup.type,
        rows: rows.map((row, rowIndex) => ({ row, statId: stateGroup.filters[rowIndex].id }))
      });
    }
    return mapped;
  }

  async function mapFromText(groups) {
    let index = null;
    try {
      index = await loadTextIndex();
    } catch (error) {
      console.warn(LOG_PREFIX, "stat text index unavailable", error);
    }

    return groups.map((group) => ({
        group,
        type: groupType(group),
        rows: statRows(group).map((row) => {
          const type = rowStatType(row);
          const ids = index?.get(`${type}|${rowStatText(row).toLowerCase()}`) ?? [];
          // Ambiguous texts (same wording, different stats) are left unresolved on purpose.
          return { row, statId: ids.length === 1 ? ids[0] : null, ambiguous: ids.length > 1 };
        })
      }));
  }

  // ---------------------------------------------------------------------------
  // Filling

  function describe(resolved) {
    if (!resolved) return null;
    const max = Number(resolved.max.toFixed(2));
    const where = resolved.label ?? "any item";
    if (resolved.source === "item") {
      return `Max roll on ${where}: ${max}  →  weight ${resolved.weight} (100 / ${max})`;
    }
    if (!resolved.rollable) {
      return `Cannot roll on ${where}. Using the highest roll on any item: ${max}  →  weight ${resolved.weight}`;
    }
    return `Max roll on any item: ${max}  →  weight ${resolved.weight} (100 / ${max})`;
  }

  function annotate(row, input, state, title) {
    row.dataset.poe2w = state;
    input.title = title;
  }

  function ownership(input, statId, current) {
    let info = inputInfo.get(input);
    if (info && info.statId == null) info.statId = statId;
    if (!info || info.statId !== statId) {
      // Same input, other stat (row switched to another stat, or rows shifted): our previous
      // value is still ours, so it follows the new stat.
      const carried = Boolean(info && !info.user && current !== "" && current === info.auto);
      const ours = carried || (current !== "" && writtenValues.get(statId)?.has(current));
      // A value we did not write (typed, or loaded with a saved search) belongs to the user.
      info = { statId, auto: ours ? current : null, user: current !== "" && !ours };
      inputInfo.set(input, info);
    } else if (current !== "" && current !== info.auto) {
      info.user = true;
    }
    return info;
  }

  function fillRow({ row, statId, ambiguous }, context, resolver, force) {
    const input = row.querySelector("input.weight");
    if (!input) return "none";

    const resolved = statId ? resolver.resolve(statId, context) : null;
    if (!resolved) {
      annotate(
        row,
        input,
        "none",
        ambiguous
          ? "Several stats share this text; weight left unchanged"
          : statId?.startsWith("pseudo.pseudo_number")
            ? "Count stat: no roll range, set the weight yourself"
            : "No roll data for this stat; weight left unchanged"
      );
      return "none";
    }

    const status = resolved.source === "item" ? "item" : "global";
    annotate(row, input, status, describe(resolved));

    const current = normalize(input.value);
    const info = ownership(input, statId, current);
    const focused = document.activeElement === input;
    const canWrite = force || (!info.user && !focused && (current === "" || current === info.auto));
    if (!canWrite) {
      if (info.user) {
        row.dataset.poe2w = "manual";
        input.title = `Your weight is kept. Suggested: ${resolved.weight}\n${describe(resolved)}`;
        return "manual";
      }
      return status;
    }

    const next = String(resolved.weight);
    if (current !== next) setInputValue(input, next);
    info.auto = next;
    info.user = false;
    const written = writtenValues.get(statId) ?? new Set();
    written.add(next);
    writtenValues.set(statId, written);
    return status;
  }

  function summarize(counts, contextLabel) {
    const parts = [];
    if (counts.item) parts.push(`${counts.item} for ${contextLabel ?? "this item"}`);
    if (counts.global) parts.push(`${counts.global} from any item`);
    if (counts.manual) parts.push(`${counts.manual} kept (edited by you)`);
    if (counts.none) parts.push(`${counts.none} without data`);
    return parts.join(" · ");
  }

  async function processGroups() {
    panelElement = document.querySelector(".search-advanced-items");
    ensureDbButton();
    const groups = domStatGroups();
    if (!groups.length) {
      pendingForce = null;
      return;
    }

    const state = await TradeState.readState(location.href);
    const stateGroups = state ? TradeState.statGroupsFromState(state) : null;
    // Group types come from the URL state when possible: titles are translated on localized sites.
    const isWeighted = (group, index) =>
      TradeState.isWeightGroupType(stateGroups?.length === groups.length ? stateGroups[index].type : groupType(group));
    const weightGroups = groups.filter(isWeighted);
    weightGroups.forEach(ensureFillButton);
    if (!weightGroups.length) {
      pendingForce = null;
      return;
    }

    const resolver = await loadResolver();
    let mapped = null;
    let context;
    if (state) {
      context = contextFromState(state, resolver);
      mapped = mapFromState(state, groups);
      if (!mapped && staleRetries < 8) {
        // The URL is updated right after the DOM; try again shortly.
        staleRetries += 1;
        schedule(120);
        return;
      }
    } else {
      context = domItemContext(resolver);
    }
    staleRetries = 0;
    mapped ??= await mapFromText(weightGroups);

    const forceGroup = pendingForce;
    pendingForce = null;
    const contextLabel = resolver.contextLabel(context);

    for (const entry of mapped) {
      const force = entry.group === forceGroup;
      const counts = { item: 0, global: 0, manual: 0, none: 0 };
      for (const row of entry.rows) counts[fillRow(row, context, resolver, force)] += 1;

      const button = entry.group.querySelector(`.${FILL_BUTTON_CLASS}`);
      if (!button) continue;
      const summary = summarize(counts, contextLabel);
      button.title = `Fill weights (100 / max roll${contextLabel ? ` on ${contextLabel}` : ""})${summary ? `\n${summary}` : ""}`;
      if (force) {
        button.classList.add("poe2w-flash");
        window.setTimeout(() => button.classList.remove("poe2w-flash"), 700);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // UI

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .search-advanced-pane .btn.${FILL_BUTTON_CLASS} {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 39px !important;
        min-width: 39px !important;
        height: 30px;
        padding: 0 !important;
        color: #c8b68c;
        background: transparent;
        border: 0;
        cursor: pointer;
        transition: color .15s, background-color .15s;
      }
      .${FILL_BUTTON_CLASS}:hover { color: #fff1cf; background-color: rgba(255,255,255,.06); }
      .${FILL_BUTTON_CLASS}.poe2w-flash { color: #9fe07a; }
      .${FILL_BUTTON_CLASS} svg { flex: 0 0 18px; width: 18px; height: 18px; pointer-events: none; }
      .search-advanced-pane .filter[data-poe2w] input.weight { transition: box-shadow .2s; }
      .search-advanced-pane .filter[data-poe2w="item"] input.weight { box-shadow: inset 3px 0 0 #7bb661; }
      .search-advanced-pane .filter[data-poe2w="global"] input.weight { box-shadow: inset 3px 0 0 #d9a441; }
      .search-advanced-pane .filter[data-poe2w="none"] input.weight { box-shadow: inset 3px 0 0 #a65a4f; }
      .search-advanced-pane .filter[data-poe2w="manual"] input.weight { box-shadow: inset 3px 0 0 #6f8fb3; }
      .${DB_BUTTON_CLASS} {
        height: 30px;
        padding: 0 10px;
        color: #c8b68c;
        background: transparent;
        border: 0;
        font-size: 12px;
        letter-spacing: 0;
        text-transform: none;
        white-space: nowrap;
        cursor: pointer;
      }
      .${DB_BUTTON_CLASS}:hover { color: #fff1cf; background-color: rgba(255,255,255,.06); }
    `;
    document.documentElement.append(style);
  }

  const SCALE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M7 21h10M4 7h16M6 7l-3 7a3 3 0 0 0 6 0L6 7zM18 7l-3 7a3 3 0 0 0 6 0l-3-7z"/></svg>`;

  function ensureFillButton(group) {
    const body = group.querySelector(":scope > .filter-group-header .filter-body");
    if (!body || body.querySelector(`.${FILL_BUTTON_CLASS}`)) return;

    const wrap = document.createElement("span");
    wrap.className = "input-group-btn poe2w-wrap";
    const button = document.createElement("button");
    button.type = "button";
    button.className = `btn ${FILL_BUTTON_CLASS}`;
    button.setAttribute("aria-label", "Fill weights");
    button.title = "Fill weights (100 / max roll)";
    button.innerHTML = SCALE_ICON;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      pendingForce = group;
      schedule(0);
    });
    wrap.append(button);

    const editButton = body.querySelector(":scope > .input-group-btn");
    body.insertBefore(wrap, editButton ?? body.querySelector(":scope > .sep"));
  }

  function typeFiltersHeader() {
    const group = document.querySelector(".search-advanced-pane.blue > .filter-group");
    return group?.querySelector(":scope > .filter-group-header .filter-body") ?? null;
  }

  function ensureDbButton() {
    const body = typeFiltersHeader();
    if (!body || body.querySelector(`.${DB_BUTTON_CLASS}`)) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = `btn ${DB_BUTTON_CLASS}`;
    button.textContent = "PoE2DB ↗";
    button.title = "Open the modifier list for this item type on PoE2DB";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openPoe2Db().catch((error) => console.error(LOG_PREFIX, error));
    });
    body.append(button);
  }

  async function openPoe2Db() {
    // Open synchronously-ish: resolve context first, the click gesture stays valid for window.open.
    const state = await TradeState.readState(location.href);
    let resolver = null;
    try {
      resolver = await loadResolver();
    } catch {
      resolver = null;
    }
    const context = state ? TradeState.itemContextFromState(state) : { category: null, base: null };
    const variant = resolver && context.base ? resolver.variantForBase(context.base) : null;
    const url = poe2dbUrl({
      category: variant?.category ?? context.category,
      base: context.base,
      archetype: variant?.archetype ?? archetypeFromDefenceFilters(state)
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // ---------------------------------------------------------------------------
  // Scheduling

  function schedule(delay = 60) {
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(runScan, delay);
  }

  async function runScan() {
    if (scanRunning) {
      scanQueued = true;
      return;
    }
    scanRunning = true;
    try {
      injectStyle();
      await processGroups();
    } catch (error) {
      console.error(LOG_PREFIX, error);
    } finally {
      scanRunning = false;
      if (scanQueued) {
        scanQueued = false;
        schedule();
      }
    }
  }

  // Typing into a weight makes it the user's; programmatic events are not trusted.
  document.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      if (!event.isTrusted || !(input instanceof HTMLInputElement) || !input.classList.contains("weight")) return;
      const info = inputInfo.get(input) ?? { statId: null, auto: null, user: false };
      info.user = true;
      inputInfo.set(input, info);
      const row = input.closest(".filter");
      if (row?.dataset.poe2w) row.dataset.poe2w = "manual";
    },
    true
  );

  // Cheap filter: the page renders hundreds of result nodes; only the filter panel matters.
  new MutationObserver((mutations) => {
    if (!panelElement || !panelElement.isConnected) {
      if (document.querySelector(".search-advanced-items")) schedule();
      return;
    }
    for (const mutation of mutations) {
      if (panelElement.contains(mutation.target)) {
        schedule();
        return;
      }
    }
  }).observe(document.body ?? document.documentElement, { childList: true, subtree: true });

  // The trade site rewrites the URL (search state) without a navigation event visible here.
  window.setInterval(() => {
    if (location.href === lastHref) return;
    lastHref = location.href;
    schedule(30);
  }, 300);

  schedule(0);
})();
