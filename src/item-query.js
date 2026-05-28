(() => {
  function normalizeUiText(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }

  function cleanCandidateText(text) {
    return normalizeUiText(text).replace(/^Search Items\.\.\.\s*/i, "").trim();
  }

  function textWithoutDropdownOptions(element) {
    const clone = element.cloneNode(true);
    clone
      .querySelectorAll(".multiselect__content-wrapper, .multiselect__content, .multiselect__element, .multiselect__option")
      .forEach((child) => child.remove());
    return normalizeUiText(clone.textContent);
  }

  function visibleCandidateText(element) {
    if ("value" in element) {
      return normalizeUiText(element.value || element.getAttribute("placeholder") || "");
    }
    return textWithoutDropdownOptions(element);
  }

  function collectCandidateValues(doc, selectors) {
    return selectors
      .flatMap((selector) => [...doc.querySelectorAll(selector)])
      .flatMap((element) => {
        const raw = visibleCandidateText(element);
        return raw.split(/\n+/).map((part) => cleanCandidateText(part));
      })
      .filter(Boolean)
      .filter((text) => !/^search items/i.test(text))
      .filter((text) => !/^any$/i.test(text));
  }

  function bestCandidate(values) {
    const ranked = values
      .filter((text) => text.length <= 80)
      .sort((left, right) => left.length - right.length);

    return ranked[0] ?? values[0] ?? "";
  }

  function extractSelectedItemQueryFromDocument(doc) {
    const selectors = [
      ".search-panel .search-left .search-select .multiselect__single",
      ".search-panel .search-left .search-select .multiselect__tag span",
      ".search-panel .search-left .search-select input",
      ".search-panel .search-left .multiselect input",
      ".search-panel .search-left .multiselect__single",
      ".search-panel .search-left .multiselect__tag span",
      ".search-bar .search-left .multiselect__single",
      ".search-bar .search-left .multiselect__tag span",
      ".search-bar .search-left .multiselect input"
    ];

    return bestCandidate(collectCandidateValues(doc, selectors));
  }

  function labelText(element) {
    const clone = element?.cloneNode(true);
    clone?.querySelectorAll(".filter-tip").forEach((child) => child.remove());
    return normalizeUiText(clone?.textContent);
  }

  function extractItemCategoryFromDocument(doc) {
    const filters = [...doc.querySelectorAll(".filter")];

    for (const filter of filters) {
      const title = filter.querySelector(".filter-title");
      if (!/^Item Category$/i.test(labelText(title))) continue;

      const values = collectCandidateValues(filter, [
        ".multiselect__single",
        ".multiselect__tag span",
        ".multiselect__input",
        ".filter-select",
        ".multiselect"
      ]);

      return bestCandidate(values);
    }

    return "";
  }

  function extractPoe2DbLookupTextFromDocument(doc) {
    return extractSelectedItemQueryFromDocument(doc) || extractItemCategoryFromDocument(doc);
  }

  globalThis.extractSelectedItemQueryFromDocument = extractSelectedItemQueryFromDocument;
  globalThis.extractItemCategoryFromDocument = extractItemCategoryFromDocument;
  globalThis.extractPoe2DbLookupTextFromDocument = extractPoe2DbLookupTextFromDocument;
})();
