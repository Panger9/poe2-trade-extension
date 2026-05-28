(async () => {
  const DATA_URL = chrome.runtime.getURL("src/data/stat-maxes.json");
  const BUTTON_CLASS = "poe2-weight-autofill-button";
  const POE2DB_BUTTON_CLASS = "poe2db-item-link-button";
  const BUTTON_WRAP_CLASS = "poe2-weight-autofill-wrap";
  const FEEDBACK_CLASS = "poe2-weight-autofill-feedback";
  const STYLE_ID = "poe2-weight-autofill-style";

  let statMaxDataPromise;
  let statIndexPromise;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .${BUTTON_WRAP_CLASS} {
        display: inline-block;
      }

      .${BUTTON_CLASS} {
        min-width: 132px;
        margin-right: 6px;
        letter-spacing: 0;
        text-transform: none;
        white-space: nowrap;
      }

      .${POE2DB_BUTTON_CLASS} {
        min-width: 74px;
        margin-right: 6px;
        padding-left: 10px;
        padding-right: 10px;
        letter-spacing: 0;
        text-transform: none;
        white-space: nowrap;
      }

      .${FEEDBACK_CLASS} {
        display: inline-block;
        max-width: 360px;
        margin-right: 8px;
        overflow: hidden;
        color: #9aa8b6;
        font-size: 12px;
        line-height: 30px;
        text-overflow: ellipsis;
        vertical-align: top;
        white-space: nowrap;
      }

      .${BUTTON_CLASS}[data-state="ok"] {
        color: #cfe7ae;
      }

      .${BUTTON_CLASS}[data-state="warn"] {
        color: #ffd5a0;
      }

      .${BUTTON_CLASS}[data-state="error"] {
        color: #ffb8ad;
      }

      .${BUTTON_CLASS}:disabled {
        opacity: 0.5;
      }
    `;
    document.documentElement.append(style);
  }

  async function loadStatMaxData() {
    statMaxDataPromise ??= fetch(DATA_URL).then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load stat max data: ${response.status}`);
      }
      return response.json();
    });
    return statMaxDataPromise;
  }

  async function loadStatIndex() {
    statIndexPromise ??= loadStatMaxData().then((data) => {
      const byText = new Map();
      const byTypedText = new Map();

      for (const stat of Object.values(data.stats ?? {})) {
        const textKey = normalizeStatText(stat.text);
        if (!textKey) continue;

        preferLowerPriority(byText, textKey, stat);
        preferLowerPriority(byTypedText, `${stat.type}:${textKey}`, stat);
      }

      return { byText, byTypedText };
    });

    return statIndexPromise;
  }

  function normalizeUiText(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }

  function selectedItemQuery() {
    return globalThis.extractSelectedItemQueryFromDocument?.(document) ?? "";
  }

  function poe2DbLookupText() {
    return globalThis.extractPoe2DbLookupTextFromDocument?.(document) ?? selectedItemQuery();
  }

  function labelText(element) {
    const clone = element?.cloneNode(true);
    clone?.querySelectorAll(".filter-tip, .mutate-type").forEach((child) => child.remove());
    return normalizeUiText(clone?.textContent);
  }

  function findFilterRowByTitle(titleText) {
    const rows = [...document.querySelectorAll(".search-panel .filter")];
    return rows.find((row) => {
      const title = row.querySelector(".filter-title");
      return labelText(title) === titleText;
    }) ?? null;
  }

  function rowHasConfiguredMinMax(row) {
    if (!row) return false;

    return [...row.querySelectorAll("input.form-control.minmax")].some((input) => {
      const value = normalizeUiText(input.value);
      return Boolean(value) || input.classList.contains("modified");
    });
  }

  function defenseArchetypeHint() {
    const parts = [];

    if (rowHasConfiguredMinMax(findFilterRowByTitle("Armour"))) {
      parts.push("str");
    }
    if (rowHasConfiguredMinMax(findFilterRowByTitle("Evasion"))) {
      parts.push("dex");
    }
    if (rowHasConfiguredMinMax(findFilterRowByTitle("Energy Shield"))) {
      parts.push("int");
    }

    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts.join("_");
    return null;
  }

  function modifierPageFromContexts(contexts) {
    if (contexts.includes("crossbow")) return "Crossbows";
    if (contexts.includes("warstaff")) return "Warstaves";
    if (contexts.includes("staff")) return "Staves";
    if (contexts.includes("wand")) return "Wands";
    if (contexts.includes("sceptre")) return "Sceptres";
    if (contexts.includes("focus")) return "Foci";
    if (contexts.includes("quiver")) return "Quivers";
    if (contexts.includes("bow")) return "Bows";
    if (contexts.includes("claw")) return "Claws";
    if (contexts.includes("dagger")) return "Daggers";
    if (contexts.includes("flail")) return "Flails";
    if (contexts.includes("mace")) return "Maces";
    if (contexts.includes("spear")) return "Spears";
    if (contexts.includes("sword")) return "Swords";
    if (contexts.includes("axe")) return "Axes";
    if (contexts.includes("shield")) return "Shields";
    if (contexts.includes("body_armour") || contexts.includes("armour")) return "Body_Armours";
    if (contexts.includes("helmet")) return "Helmets";
    if (contexts.includes("gloves")) return "Gloves";
    if (contexts.includes("boots")) return "Boots";
    if (contexts.includes("amulet") || contexts.includes("talisman")) return "Amulets";
    if (contexts.includes("ring")) return "Rings";
    if (contexts.includes("belt")) return "Belts";
    if (contexts.includes("jewel")) return "Jewels";
    if (contexts.includes("tablet")) return "Tablets";
    if (contexts.includes("waystone")) return "Waystones";
    return null;
  }

  function preferLowerPriority(index, key, stat) {
    const existing = index.get(key);
    if (!existing || statPriority(stat) < statPriority(existing)) {
      index.set(key, stat);
    }
  }

  function statPriority(stat) {
    const priorities = {
      explicit: 0,
      implicit: 1,
      enchant: 2,
      fractured: 3,
      desecrated: 4,
      rune: 5,
      augment: 6,
      pseudo: 7
    };

    return priorities[stat.type] ?? 99;
  }

  function normalizeStatText(text) {
    return normalizeUiText(text).toLowerCase();
  }

  function calculateWeight(maxValue) {
    if (!Number.isFinite(maxValue) || maxValue <= 0) return null;
    return Number((100 / maxValue).toPrecision(3));
  }

  function resolveMaxStat(stat, contexts = []) {
    if (!stat) return null;

    for (const context of contexts.filter(Boolean)) {
      const contextMax = stat.contexts?.[context];
      if (Number.isFinite(contextMax) && contextMax > 0) {
        return { max: contextMax, source: "context", context, stat };
      }
    }

    if (Number.isFinite(stat.max) && stat.max > 0) {
      return { max: stat.max, source: "global", context: null, stat };
    }

    return null;
  }

  function contextsFromText(text) {
    const contexts = [];

    if (/\barmou?r\b/i.test(text)) contexts.push("armour");
    if (/\bring\b/i.test(text)) contexts.push("ring");
    if (/\bamulet\b/i.test(text)) contexts.push("amulet");
    if (/\bbelt\b/i.test(text)) contexts.push("belt");
    if (/\bgloves?\b/i.test(text)) contexts.push("gloves");
    if (/\bboots?\b/i.test(text)) contexts.push("boots");
    if (/\bquiver\b/i.test(text)) contexts.push("quiver");
    if (/\bhelmet\b/i.test(text)) contexts.push("helmet");
    if (/\bshield\b/i.test(text)) contexts.push("shield");
    if (/\bfocus\b/i.test(text)) contexts.push("focus");
    if (/\bstaff\b/i.test(text)) contexts.push("staff");
    if (/\bwarstaff\b/i.test(text)) contexts.push("warstaff");
    if (/\bwand\b/i.test(text)) contexts.push("wand");
    if (/\bsceptre\b/i.test(text)) contexts.push("sceptre");
    if (/\bquiver\b/i.test(text)) contexts.push("quiver");
    if (/\bbow\b/i.test(text)) contexts.push("bow", "ranged", "weapon");
    if (/\bcrossbow\b/i.test(text)) contexts.push("crossbow", "ranged", "weapon");
    if (/\bclaw\b/i.test(text)) contexts.push("claw", "one_hand_weapon", "weapon");
    if (/\bdagger\b/i.test(text)) contexts.push("dagger", "one_hand_weapon", "weapon");
    if (/\bflail\b/i.test(text)) contexts.push("flail", "one_hand_weapon", "weapon");
    if (/\bmace\b/i.test(text)) contexts.push("mace", "weapon");
    if (/\bspear\b/i.test(text)) contexts.push("spear", "weapon");
    if (/\bsword\b/i.test(text)) contexts.push("sword", "weapon");
    if (/\baxe\b/i.test(text)) contexts.push("axe", "weapon");
    if (/\btalisman\b/i.test(text)) contexts.push("talisman");
    if (/\bbody armour\b/i.test(text)) contexts.push("body_armour");
    if (/\bjewel\b/i.test(text)) contexts.push("jewel");
    if (/\btablet\b/i.test(text)) contexts.push("tablet");
    if (/\bwaystone\b/i.test(text)) contexts.push("waystone");

    return [...new Set(contexts)];
  }

  function currentItemContexts() {
    return contextsFromText(poe2DbLookupText());
  }

  function directText(element) {
    return [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function groupTitle(group) {
    const title = group.querySelector(":scope > .filter-group-header .filter-title");
    return directText(title);
  }

  function hasSelectedStatRows(group) {
    return [...group.querySelectorAll(":scope > .filter-group-body > .filter")]
      .some((row) => statTextFromRow(row));
  }

  function isSupportedStatGroup(group) {
    const title = groupTitle(group);
    if (title === "Weighted Sum") return true;
    if (title === "Stat Filters" && hasSelectedStatRows(group)) return true;
    return false;
  }

  function findSupportedGroups() {
    return [...document.querySelectorAll(".search-panel .filter-group")].filter(isSupportedStatGroup);
  }

  function findWeightRows(group) {
    return [...group.querySelectorAll(":scope > .filter-group-body > .filter")]
      .filter((row) => !row.classList.contains("filter-padded"))
      .filter((row) => row.querySelector("input.weight"));
  }

  function statTypeFromRow(row) {
    return row.querySelector(".filter-title > .mutate-type")?.textContent?.trim().toLowerCase() ?? "";
  }

  function statTextFromRow(row) {
    const explicitSpan = row.querySelector(".filter-title > span");
    if (explicitSpan) {
      return explicitSpan.textContent?.replace(/\s+/g, " ").trim() ?? "";
    }

    const title = row.querySelector(".filter-title");
    const clone = title?.cloneNode(true);
    clone?.querySelectorAll(".filter-tip, .mutate-type").forEach((element) => element.remove());
    return clone?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  }

  function setVueInputValue(input, value) {
    const nextValue = String(value);
    const prototype = Object.getPrototypeOf(input);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

    if (descriptor?.set) {
      descriptor.set.call(input, nextValue);
    } else {
      input.value = nextValue;
    }

    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function setButtonState(button, state, label, title = label) {
    if (!button) return;

    button.dataset.state = state;
    button.textContent = label;
    button.title = title;
  }

  function setFeedback(button, message, detailLines = []) {
    const controlPanel = button.closest(".controls");
    const feedback = controlPanel?.querySelector(`.${FEEDBACK_CLASS}`);
    if (!feedback) return;

    feedback.textContent = message;
    feedback.title = detailLines.length ? detailLines.join("\n") : message;
  }

  function resetButtonSoon(button) {
    window.setTimeout(() => {
      if (document.contains(button)) {
        setButtonState(button, "", "Fill in weights");
      }
    }, 2500);
  }

  async function autofillGroups(button) {
    const { byText, byTypedText } = await loadStatIndex();
    const contexts = currentItemContexts();
    const rows = findSupportedGroups().flatMap(findWeightRows);
    let filled = 0;
    let skipped = 0;
    let contextSpecific = 0;
    let globalFallback = 0;
    const details = [];

    if (rows.length === 0) {
      setButtonState(button, "warn", "No weights", "Switch the stat group to Weighted Sum first");
      setFeedback(button, "No weight inputs found", ["Switch the stat group to Weighted Sum first."]);
      resetButtonSoon(button);
      return;
    }

    for (const row of rows) {
      const input = row.querySelector("input.weight");
      const textKey = normalizeStatText(statTextFromRow(row));
      const type = statTypeFromRow(row);
      const stat = byTypedText.get(`${type}:${textKey}`) ?? byText.get(textKey);
      const resolved = resolveMaxStat(stat, contexts);
      const weight = calculateWeight(resolved?.max);
      const statText = statTextFromRow(row);

      if (!input || weight == null) {
        skipped += 1;
        details.push(`${statText || "Unknown stat"}: skipped, no max data`);
        continue;
      }

      setVueInputValue(input, weight);
      filled += 1;
      if (resolved.source === "context") {
        contextSpecific += 1;
      } else {
        globalFallback += 1;
      }
      details.push(`${statText}: max ${resolved.max} (${resolved.source}${resolved.context ? `:${resolved.context}` : ""}) -> weight ${weight}`);
    }

    if (filled === 0) {
      setButtonState(button, "error", "No matches");
      setFeedback(button, "No matching stat data", details);
      resetButtonSoon(button);
      return;
    }

    const state = skipped === 0 ? "ok" : "warn";
    const label = skipped === 0 ? `Filled ${filled}` : `Filled ${filled} / skipped ${skipped}`;
    setButtonState(button, state, label);
    setFeedback(button, `${contextSpecific} context, ${globalFallback} global, ${skipped} skipped`, details);
    resetButtonSoon(button);
  }

  function openPoe2DbForSelectedItem() {
    const query = poe2DbLookupText();
    const contexts = contextsFromText(query);
    const contextPage = modifierPageFromContexts(contexts);
    const resolvedUrl = query
      ? globalThis.poe2dbModifierUrlForItem?.(query, { archetypeHint: defenseArchetypeHint() })
      : null;
    const url = resolvedUrl
      ?? (contextPage
        ? `https://poe2db.tw/us/${contextPage}#ModifiersCalc`
        : (query ? `https://poe2db.tw/us/search?q=${encodeURIComponent(query)}` : "https://poe2db.tw/us/"));
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function attachButton(controlPanel) {
    const controlsRight = controlPanel.querySelector(":scope > .controls-right");
    const clearButton = controlsRight?.querySelector(":scope > .clear-btn");
    if (!controlsRight || !clearButton || controlsRight.querySelector(`.${BUTTON_CLASS}`)) return;

    const dbButton = document.createElement("button");
    dbButton.type = "button";
    dbButton.className = `btn clear-btn ${POE2DB_BUTTON_CLASS}`;
    dbButton.textContent = "PoE2DB";
    dbButton.title = "Open selected item on PoE2DB";
    dbButton.addEventListener("click", openPoe2DbForSelectedItem);

    const wrapper = document.createElement("span");
    wrapper.className = BUTTON_WRAP_CLASS;

    const button = document.createElement("button");
    button.type = "button";
    button.className = `btn clear-btn ${BUTTON_CLASS}`;
    button.textContent = "Fill in weights";
    button.title = "Fill in weights";
    button.addEventListener("click", () => {
      setButtonState(button, "", "Filling...");
      autofillGroups(button).catch((error) => {
        setButtonState(button, "error", "Failed");
        resetButtonSoon(button);
        console.error("[poe2-weight-autofill]", error);
      });
    });

    wrapper.append(button);

    const feedback = document.createElement("span");
    feedback.className = FEEDBACK_CLASS;
    feedback.setAttribute("aria-live", "polite");

    controlsRight.insertBefore(dbButton, clearButton);
    controlsRight.insertBefore(wrapper, clearButton);
    controlsRight.insertBefore(feedback, clearButton);
  }

  function scan() {
    injectStyle();
    for (const controlPanel of document.querySelectorAll(".search-panel .controls")) {
      attachButton(controlPanel);
    }
  }

  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
