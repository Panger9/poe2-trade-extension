// Weight resolution shared by the content script and the Node tests.
// Classic script: exposes globalThis.Poe2Weights (no module syntax, runs as a content script).
(() => {
  const ARCHETYPE_LABELS = {
    str: "Str",
    dex: "Dex",
    int: "Int",
    str_dex: "Str/Dex",
    str_int: "Str/Int",
    dex_int: "Dex/Int",
    str_dex_int: "Str/Dex/Int"
  };

  function calculateWeight(max) {
    if (!Number.isFinite(max) || max === 0) return null;
    return Number((100 / max).toPrecision(3));
  }

  // Positive maxima win; stats that only roll negative keep their most negative value.
  function better(current, value) {
    if (value == null) return current;
    if (current == null) return value;
    if (current > 0 || value > 0) return Math.max(current, value);
    return Math.min(current, value);
  }

  function splitStatId(statId) {
    const id = String(statId ?? "");
    const dot = id.indexOf(".");
    if (dot <= 0) return null;
    return { group: id.slice(0, dot), tail: id.slice(dot + 1) };
  }

  // Labels of broad trade categories (as shown in the Item Category dropdown).
  const UNION_LABELS = {
    "weapon": "Any Weapon",
    "weapon.onemelee": "Any One-Handed Melee Weapon",
    "weapon.unarmed": "Unarmed",
    "weapon.twomelee": "Any Two-Handed Melee Weapon",
    "weapon.ranged": "Any Ranged Weapon",
    "weapon.caster": "Any Caster Weapon",
    "armour": "Any Armour",
    "accessory": "Any Accessory",
    "flask": "Any Flask"
  };

  function createResolver(data) {
    const categoryIndex = new Map((data.categories ?? []).map((id, index) => [id, String(index)]));
    const labels = { ...UNION_LABELS, ...(data.categoryLabels ?? {}) };
    const categoryByLabel = new Map(Object.entries(labels).map(([id, label]) => [label.toLowerCase(), id]));

    function categoryLabel(category) {
      return labels[category] ?? category;
    }

    function categoryFromLabel(label) {
      return categoryByLabel.get(String(label ?? "").replace(/\s+/g, " ").trim().toLowerCase()) ?? null;
    }

    function contextLabel(context = {}) {
      const variant = variantForBase(context.base);
      if (variant) {
        return variant.archetype
          ? `${categoryLabel(variant.category)} (${ARCHETYPE_LABELS[variant.archetype] ?? variant.archetype})`
          : categoryLabel(variant.category);
      }
      return context.category ? categoryLabel(context.category) : null;
    }

    function variantForBase(base) {
      const key = base ? data.bases?.[base] : null;
      if (!key) return null;
      const [index, archetype] = key.split("|");
      return { index, archetype: archetype ?? null, category: data.categories[Number(index)] };
    }

    function lookupStat(statId) {
      const parts = splitStatId(statId);
      if (!parts) return null;
      const pool = data.groups?.[parts.group];
      return pool ? data.pools?.[pool]?.[parts.tail] ?? null : null;
    }

    function categoryValue(stat, category) {
      if (categoryIndex.has(category)) {
        return stat.c?.[categoryIndex.get(category)] ?? null;
      }
      const members = data.categoryUnions?.[category];
      if (!members) return null;
      let best = null;
      for (const member of members) best = better(best, stat.c?.[String(member)] ?? null);
      return best;
    }

    /**
     * @param {string} statId trade stat id, e.g. "explicit.stat_3299347043"
     * @param {{ category?: string|null, base?: string|null }} context
     */
    function resolve(statId, context = {}) {
      const stat = lookupStat(statId);
      if (!stat) return null;

      const variant = variantForBase(context.base);
      if (variant) {
        const archKey = variant.archetype ? `${variant.index}|${variant.archetype}` : null;
        const archValue = archKey ? stat.a?.[archKey] : undefined;
        // 0 marks an archetype that cannot roll the stat although its category can.
        const value = archValue === 0 ? null : archValue ?? stat.c?.[variant.index] ?? null;
        const label = contextLabel(context);
        if (value != null) return result(value, "item", label, true);
        return result(stat.g, "global", label, false);
      }

      if (context.category) {
        const value = categoryValue(stat, context.category);
        const label = categoryLabel(context.category);
        if (value != null) return result(value, "item", label, true);
        return result(stat.g, "global", label, false);
      }

      return result(stat.g, "global", null, true);
    }

    function result(max, source, label, rollable) {
      const weight = calculateWeight(max);
      if (weight == null) return null;
      return { max, weight, source, label, rollable };
    }

    return { resolve, lookupStat, categoryLabel, categoryFromLabel, contextLabel, variantForBase };
  }

  globalThis.Poe2Weights = { calculateWeight, createResolver, splitStatId, better };
})();
