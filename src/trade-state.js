// Reads the trade site's search state. The PoE2 trade site keeps the complete query
// (stat ids in order, item category, base type) gzip+base64url encoded in the last URL
// path segment, e.g. /trade2/search/poe2/Standard/H4sIAAAAAAAA...
// Classic script: exposes globalThis.Poe2TradeState.
(() => {
  const STAT_GROUP_TITLES = {
    "stat filters": "and",
    "and": "and",
    "not": "not",
    "if": "if",
    "count": "count",
    "weighted sum": "weight",
    "weighted sum v2": "weight2"
  };
  const WEIGHT_GROUP_TYPES = new Set(["weight", "weight2"]);

  let lastSegment = null;
  let lastState = null;

  function stateSegment(href) {
    try {
      const url = new URL(href);
      const segment = url.pathname.split("/").filter(Boolean).pop() ?? "";
      return segment.startsWith("H4sI") ? segment : null;
    } catch {
      return null;
    }
  }

  function base64UrlToBytes(text) {
    const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  async function gunzipToText(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).text();
  }

  /** Decoded query object for the given URL, or null when the URL carries no state. */
  async function readState(href) {
    const segment = stateSegment(href);
    if (!segment) return null;
    if (segment === lastSegment) return lastState;

    try {
      const state = JSON.parse(await gunzipToText(base64UrlToBytes(segment)));
      lastSegment = segment;
      lastState = state && typeof state === "object" ? state : null;
    } catch {
      lastSegment = segment;
      lastState = null;
    }
    return lastState;
  }

  function optionValue(value) {
    if (value == null) return null;
    if (typeof value === "string") return value;
    if (typeof value === "object" && typeof value.option === "string") return value.option;
    return null;
  }

  function itemContextFromState(state) {
    if (!state) return { category: null, base: null };
    const category = optionValue(state.filters?.type_filters?.filters?.category?.option ?? state.filters?.type_filters?.filters?.category);
    const base = optionValue(state.type);
    return { category: category || null, base: base || null };
  }

  function statGroupsFromState(state) {
    return (Array.isArray(state?.stats) ? state.stats : []).map((group) => ({
      type: String(group?.type ?? "and"),
      filters: (Array.isArray(group?.filters) ? group.filters : []).map((filter) => ({
        id: String(filter?.id ?? ""),
        disabled: Boolean(filter?.disabled)
      }))
    }));
  }

  function groupTypeFromTitle(title) {
    return STAT_GROUP_TITLES[String(title ?? "").replace(/\s+/g, " ").trim().toLowerCase()] ?? null;
  }

  globalThis.Poe2TradeState = {
    readState,
    stateSegment,
    itemContextFromState,
    statGroupsFromState,
    groupTypeFromTitle,
    isWeightGroupType: (type) => WEIGHT_GROUP_TYPES.has(type)
  };
})();
