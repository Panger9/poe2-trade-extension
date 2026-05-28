(() => {
  function normalizeUiText(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }

  function cleanCandidateText(text) {
    return normalizeUiText(text).replace(/^Search Items\.\.\.\s*/i, "").trim();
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
      ".search-bar .search-left .multiselect input",
      ".search-panel .search-left .multiselect",
      ".search-bar .search-left .multiselect"
    ];

    const values = selectors
      .flatMap((selector) => [...doc.querySelectorAll(selector)])
      .flatMap((element) => {
        const raw = normalizeUiText("value" in element ? element.value : element.textContent);
        return raw.split(/\n+/).map((part) => cleanCandidateText(part));
      })
      .filter(Boolean)
      .filter((text) => !/^search items/i.test(text));

    const ranked = values
      .filter((text) => text.length <= 80)
      .sort((left, right) => left.length - right.length);

    return ranked[0] ?? values[0] ?? "";
  }

  globalThis.extractSelectedItemQueryFromDocument = extractSelectedItemQueryFromDocument;
})();
