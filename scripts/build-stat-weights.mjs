// Builds src/data/stat-maxes.json: the highest possible roll per trade stat,
// per item category and per armour archetype, derived from PoB's PoE2 data export.
//
//   npm run build:data                       fetch everything fresh
//   DATA_CACHE=<dir> npm run build:data      reuse/download raw sources in <dir>

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARMOUR_ARCHETYPES,
  BASE_FILES,
  CATEGORIES,
  CATEGORY_UNIONS,
  ESSENCE_SOURCE,
  GROUP_POOLS,
  ITEM_CLASS_CATEGORIES,
  MOD_SOURCES,
  POB_BASE_URL,
  PSEUDO_COMPONENTS,
  QUERY_MODS_SOURCE,
  QUERY_SLOT_CATEGORIES,
  RUNE_SLOT_CATEGORIES,
  RUNE_SOURCE,
  TRADE_ITEMS_URL,
  TRADE_ITEM_GROUPS,
  TRADE_STATS_URL,
  BASE_PREFIXES,
  USER_AGENT,
  archetypeForBase,
  categoryForBase,
} from "./data-config.mjs";
import { valueFromModLine } from "./mod-values.mjs";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_PATH = resolve(rootDir, "src/data/stat-maxes.json");
const REPORT_PATH = resolve(rootDir, "data/build-report.json");
const CACHE_DIR = process.env.DATA_CACHE ? resolve(process.env.DATA_CACHE) : null;

async function fetchJson(url, cacheName) {
  const cachePath = CACHE_DIR && cacheName ? join(CACHE_DIR, cacheName) : null;
  if (cachePath && existsSync(cachePath)) {
    return JSON.parse(await readFile(cachePath, "utf8"));
  }

  const response = await fetch(url, { headers: { accept: "application/json", "user-agent": USER_AGENT } });
  if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  const text = await response.text();
  if (cachePath) {
    await mkdir(dirname(cachePath), { recursive: true });
    await writeFile(cachePath, text, "utf8");
  }
  return JSON.parse(text);
}

const pobUrl = (name) => `${POB_BASE_URL}/${name}.json`;

// ---------------------------------------------------------------------------
// Trade stats

function collectTradeStats(payload) {
  const byHash = new Map(); // hash -> [{ id, group, tail, text }]
  const entries = [];

  for (const group of payload.result ?? []) {
    for (const entry of group.entries ?? []) {
      const tail = entry.id.slice(group.id.length + 1);
      const record = { id: entry.id, group: group.id, tail, text: entry.text };
      entries.push(record);

      const hash = entry.id.match(/\.stat_(\d+)$/)?.[1];
      if (!hash) continue;
      record.hash = hash;
      const list = byHash.get(hash) ?? [];
      list.push(record);
      byHash.set(hash, list);
    }
  }

  return { byHash, entries };
}

// ---------------------------------------------------------------------------
// Item bases and variants (category, or category + armour archetype)

function collectVariants(baseFiles) {
  const variants = new Map(); // key -> { key, category, archetype, tagSets: Map(signature -> Set) }
  const baseVariant = {};
  const baseImplicits = [];

  for (const payload of baseFiles) {
    for (const [name, base] of Object.entries(payload)) {
      const category = categoryForBase(base);
      if (!category) continue;
      const archetype = archetypeForBase(base);
      const key = archetype ? `${category}|${archetype}` : category;
      const tags = new Set(Object.keys(base.tags ?? {}));
      tags.add("default");

      const variant = variants.get(key) ?? { key, category, archetype, tagSets: new Map() };
      variant.tagSets.set([...tags].sort().join(","), tags);
      variants.set(key, variant);
      baseVariant[name] = key;

      if (base.implicit) {
        baseImplicits.push({ name, key, lines: String(base.implicit).split("\n") });
      }
    }
  }

  return { variants, baseVariant, baseImplicits };
}

// Bases the trade site lists but PoB data lacks (1.0 rune variants and new bases).
// Rune variants take their plain base's variant. Other new bases take the variant of
// their neighbours in the trade list, which is ordered by item class: both neighbours
// must agree on the category (or the base's last word must match one side); the
// archetype is kept only when both agree, else the base falls back to its category.
function addTradeBases(itemsPayload, baseVariant) {
  const stripPrefix = (name) => {
    const prefix = BASE_PREFIXES.find((p) => name.startsWith(p));
    return prefix ? name.slice(prefix.length) : name;
  };
  const lastWord = (name) => name.split(" ").pop();
  const added = { prefixed: 0, neighbours: 0, unresolved: [] };

  for (const group of itemsPayload.result ?? []) {
    if (!TRADE_ITEM_GROUPS.includes(group.id)) continue;
    const types = [...new Set(group.entries.filter((e) => !e.flags?.unique && e.type).map((e) => e.type))];
    const known = (name) => baseVariant[name] ?? baseVariant[stripPrefix(name)];

    for (const name of types) {
      if (baseVariant[name]) continue;
      if (known(name)) {
        baseVariant[name] = known(name);
        added.prefixed += 1;
      }
    }

    // Repeat until stable: a resolved base can settle its neighbours.
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < types.length; i += 1) {
        const name = types[i];
        if (baseVariant[name]) continue;
        const plain = stripPrefix(name);
        if (baseVariant[plain]) {
          baseVariant[name] = baseVariant[plain];
          added.prefixed += 1;
          continue;
        }
        let prev = null;
        let next = null;
        for (let j = i - 1; j >= 0 && !prev; j -= 1)
          prev = known(types[j]) ? { key: known(types[j]) } : null;
        for (let j = i + 1; j < types.length && !next; j += 1)
          next = known(types[j]) ? { key: known(types[j]) } : null;
        const sides = [prev, next].filter(Boolean);
        const category = (side) => side.key.split("|")[0];
        let picked = null;
        if (sides.length === 1 || (sides.length === 2 && category(sides[0]) === category(sides[1]))) {
          picked = sides;
        } else if (sides.length === 2) {
          const word = lastWord(plain);
          const matching = sides.filter((side) =>
            Object.entries(baseVariant).some(
              ([base, key]) => key.split("|")[0] === category(side) && lastWord(base) === word,
            ),
          );
          if (matching.length === 1) picked = matching;
        }
        if (!picked) continue;
        const keys = new Set(picked.map((side) => side.key));
        baseVariant[name] = keys.size === 1 ? picked[0].key : category(picked[0]);
        added.neighbours += 1;
        progress = true;
      }
    }
  }
  added.unresolved = Object.values(itemsPayload.result ?? {}).flatMap((group) =>
    TRADE_ITEM_GROUPS.includes(group.id)
      ? [...new Set(group.entries.filter((e) => !e.flags?.unique && e.type && !baseVariant[e.type]).map((e) => e.type))]
      : [],
  );
  return added;
}

// PoE spawn rule: the first weight key the item has decides the spawn weight.
function spawnsOn(mod, tags) {
  const keys = Array.isArray(mod.weightKey) ? mod.weightKey : [];
  const values = Array.isArray(mod.weightVal) ? mod.weightVal : [];
  for (let index = 0; index < keys.length; index += 1) {
    if (tags.has(keys[index])) return Number(values[index] ?? 0) > 0;
  }
  return false;
}

function variantsForMod(mod, variants) {
  const result = [];
  for (const variant of variants.values()) {
    for (const tags of variant.tagSets.values()) {
      if (spawnsOn(mod, tags)) {
        result.push(variant.key);
        break;
      }
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Accumulator: pool -> tail -> { variants: Map, categories: Map }

// Best possible roll: positive values win; stats that only roll negative ("reduced")
// keep their most negative value so the weight becomes negative.
export function better(current, value) {
  if (current == null) return value;
  if (current > 0 || value > 0) return Math.max(current, value);
  return Math.min(current, value);
}

class MaxAccumulator {
  constructor() {
    this.pools = new Map();
    this.sources = new Map(); // `${pool}:${tail}` -> Set(source)
  }

  entry(pool, tail) {
    const poolMap = this.pools.get(pool) ?? new Map();
    this.pools.set(pool, poolMap);
    const entry = poolMap.get(tail) ?? { variants: new Map(), categories: new Map() };
    poolMap.set(tail, entry);
    return entry;
  }

  has(pool, tail) {
    return this.pools.get(pool)?.has(tail) ?? false;
  }

  note(pool, tail, source) {
    const key = `${pool}:${tail}`;
    const set = this.sources.get(key) ?? new Set();
    set.add(source);
    this.sources.set(key, set);
  }

  addVariant(pool, tail, variantKey, value, source) {
    if (!Number.isFinite(value) || value === 0) return;
    const entry = this.entry(pool, tail);
    entry.variants.set(variantKey, better(entry.variants.get(variantKey), value));
    this.note(pool, tail, source);
  }

  addCategory(pool, tail, category, value, source) {
    if (!Number.isFinite(value) || value === 0) return;
    const entry = this.entry(pool, tail);
    entry.categories.set(category, better(entry.categories.get(category), value));
    this.note(pool, tail, source);
  }
}

// ---------------------------------------------------------------------------

function round(value) {
  return Number(value.toFixed(4));
}

function finalize(acc, variants, categoryIndex) {
  const variantsByCategory = new Map();
  for (const variant of variants.values()) {
    const list = variantsByCategory.get(variant.category) ?? [];
    list.push(variant);
    variantsByCategory.set(variant.category, list);
  }

  const pools = {};
  for (const [pool, tails] of acc.pools) {
    const out = {};
    for (const [tail, entry] of [...tails].sort(([a], [b]) => a.localeCompare(b))) {
      // Category-level sources (essences, runes, QueryMods) apply to every variant of the category.
      const variantValues = new Map(entry.variants);
      for (const [category, value] of entry.categories) {
        for (const variant of variantsByCategory.get(category) ?? []) {
          variantValues.set(variant.key, better(variantValues.get(variant.key), value));
        }
      }

      const categoryValues = new Map(entry.categories);
      for (const [variantKey, value] of variantValues) {
        const category = variantKey.split("|")[0];
        categoryValues.set(category, better(categoryValues.get(category), value));
      }

      if (!categoryValues.size) continue;

      const c = {};
      const a = {};
      let global = null;
      for (const [category, value] of [...categoryValues].sort(
        ([x], [y]) => categoryIndex.get(x) - categoryIndex.get(y),
      )) {
        c[categoryIndex.get(category)] = round(value);
        global = better(global, value);
      }
      for (const [variantKey, value] of [...variantValues].sort(([x], [y]) => x.localeCompare(y))) {
        const [category, archetype] = variantKey.split("|");
        if (!archetype) continue;
        if (round(value) === c[categoryIndex.get(category)]) continue;
        a[`${categoryIndex.get(category)}|${archetype}`] = round(value);
      }
      // Archetypes of a rollable category that cannot roll the stat are marked with 0.
      for (const category of categoryValues.keys()) {
        for (const variant of variantsByCategory.get(category) ?? []) {
          if (variant.archetype && !variantValues.has(variant.key))
            a[`${categoryIndex.get(category)}|${variant.archetype}`] = 0;
        }
      }

      out[tail] = Object.keys(a).length ? { g: round(global), c, a } : { g: round(global), c };
    }
    pools[pool] = out;
  }
  return pools;
}

function templateFor(tradeEntries, preferredGroups) {
  for (const group of preferredGroups) {
    const match = tradeEntries.find((entry) => entry.group === group);
    if (match) return match.text;
  }
  return tradeEntries[0]?.text ?? null;
}

async function main() {
  const tradeStatsPayload = await fetchJson(TRADE_STATS_URL, "trade-stats.json");
  const sourcePayloads = await Promise.all(
    MOD_SOURCES.map(async (source) => ({
      ...source,
      payload: await fetchJson(pobUrl(source.name), `${source.name}.json`),
    })),
  );
  const [essencePayload, runePayload, queryModsPayload, ...baseFiles] = await Promise.all([
    fetchJson(pobUrl(ESSENCE_SOURCE.name), `${ESSENCE_SOURCE.name}.json`),
    fetchJson(pobUrl(RUNE_SOURCE.name), `${RUNE_SOURCE.name}.json`),
    fetchJson(pobUrl(QUERY_MODS_SOURCE.name), `${QUERY_MODS_SOURCE.name}.json`),
    ...BASE_FILES.map((name) => fetchJson(pobUrl(`Bases/${name}`), `Bases/${name}.json`)),
  ]);

  const { byHash, entries: tradeEntries } = collectTradeStats(tradeStatsPayload);
  const tradeIds = new Set(tradeEntries.map((entry) => entry.id));
  const { variants, baseVariant, baseImplicits } = collectVariants(baseFiles);
  const tradeItemsPayload = await fetchJson(TRADE_ITEMS_URL, "trade-items.json");
  const tradeBases = addTradeBases(tradeItemsPayload, baseVariant);
  const categoryIds = Object.keys(CATEGORIES);
  const categoryIndex = new Map(categoryIds.map((id, index) => [id, index]));

  const acc = new MaxAccumulator();
  const report = {
    unmatchedModHashes: new Set(),
    unparsedLines: [],
    looseParses: 0,
    exactParses: 0,
    modsWithoutSpawn: 0,
    tradeBases,
  };

  function poolForGroup(group) {
    return GROUP_POOLS[group] ?? null;
  }

  function hashPools(hash, groups) {
    const pools = new Map(); // pool -> tail
    for (const entry of byHash.get(hash) ?? []) {
      if (!groups.includes(entry.group)) continue;
      const pool = poolForGroup(entry.group);
      if (pool && !pools.has(pool)) pools.set(pool, entry.tail);
    }
    return pools;
  }

  function modValue(hash, lines, groups) {
    const template = templateFor(byHash.get(hash) ?? [], groups);
    let best = null;
    for (const line of lines ?? []) {
      if (!line) continue;
      const parsed = valueFromModLine(line, template);
      if (!parsed) {
        if (report.unparsedLines.length < 200) report.unparsedLines.push({ hash, line, template });
        continue;
      }
      if (parsed.loose) report.looseParses += 1;
      else report.exactParses += 1;
      best = better(best, parsed.value);
    }
    return best;
  }

  // 1. Regular modifier pools with spawn rules.
  for (const source of sourcePayloads) {
    for (const [modId, mod] of Object.entries(source.payload)) {
      if (!mod.tradeHashes || typeof mod.tradeHashes !== "object") continue;
      const modVariants = variantsForMod(mod, variants);
      if (!modVariants.length) {
        report.modsWithoutSpawn += 1;
        continue;
      }

      for (const [hash, lines] of Object.entries(mod.tradeHashes)) {
        const pools = hashPools(hash, source.groups);
        if (!pools.size) {
          report.unmatchedModHashes.add(hash);
          continue;
        }
        const value = modValue(hash, lines, source.groups);
        if (value == null) continue;
        for (const [pool, tail] of pools) {
          for (const variantKey of modVariants) {
            acc.addVariant(pool, tail, variantKey, value, `${source.name}:${modId}`);
          }
        }
      }
    }
  }

  // 2. Essence-only explicit modifiers (zero spawn weight, granted by essences per item class).
  const modItem = sourcePayloads.find((source) => source.name === "ModItem").payload;
  for (const essence of Object.values(essencePayload)) {
    for (const [itemClass, modId] of Object.entries(essence.mods ?? {})) {
      const mod = modItem[modId];
      const categories = ITEM_CLASS_CATEGORIES[itemClass];
      if (!mod?.tradeHashes || !categories) continue;
      for (const [hash, lines] of Object.entries(mod.tradeHashes)) {
        const pools = hashPools(hash, ["explicit", "fractured"]);
        const value = modValue(hash, lines, ["explicit"]);
        if (value == null) continue;
        for (const [pool, tail] of pools) {
          for (const category of categories) acc.addCategory(pool, tail, category, value, `Essence:${essence.name}`);
        }
      }
    }
  }

  // 3. Base implicits.
  const implicitTemplates = tradeEntries.filter((entry) => entry.group === "implicit" && entry.hash);
  for (const base of baseImplicits) {
    for (const line of base.lines) {
      for (const entry of implicitTemplates) {
        const parsed = valueFromModLine(line, entry.text, { strict: true });
        if (!parsed) continue;
        acc.addVariant("implicit", entry.tail, base.key, parsed.value, `Base:${base.name}`);
      }
    }
  }

  // 4. Runes, soul cores and other augments (fixed values per socketable).
  const runeEntries = tradeEntries.filter((entry) => entry.group === "rune");
  const bondedTemplates = runeEntries
    .filter((entry) => entry.text.startsWith("Bonded: "))
    .map((entry) => ({ ...entry, text: entry.text.slice("Bonded: ".length) }));
  for (const [runeName, slots] of Object.entries(runePayload)) {
    for (const [slot, rune] of Object.entries(slots)) {
      const categories = RUNE_SLOT_CATEGORIES[slot];
      if (!categories || typeof rune !== "object") continue;

      for (const [hash, lines] of Object.entries(rune.tradeHashes ?? {})) {
        const tail = runeEntries.find((entry) => entry.hash === hash && !entry.text.startsWith("Bonded: "))?.tail;
        if (!tail) continue;
        const value = modValue(hash, lines, ["rune"]);
        if (value == null) continue;
        for (const category of categories) acc.addCategory("rune", tail, category, value, `Rune:${runeName}`);
      }

      for (const [key, line] of Object.entries(rune.bonded ?? {})) {
        if (!/^\d+$/.test(key) || typeof line !== "string") continue;
        for (const entry of bondedTemplates) {
          const parsed = valueFromModLine(line, entry.text, { strict: true });
          if (!parsed) continue;
          for (const category of categories)
            acc.addCategory("rune", entry.tail, category, parsed.value, `Rune:${runeName}:bonded`);
        }
      }
    }
  }

  // 5. PoB QueryMods: fill stats we could not derive (never overrides derived data).
  const queryGroupPools = { Explicit: null, Implicit: "implicit", Corrupted: "enchant", Rune: "rune" };
  const queryComparisons = [];
  for (const [queryGroup, mods] of Object.entries(queryModsPayload)) {
    for (const queryMod of Object.values(mods)) {
      const tradeId = queryMod.tradeMod?.id;
      if (!tradeId || !tradeIds.has(tradeId)) continue;
      const [group] = tradeId.split(".");
      const tail = tradeId.slice(group.length + 1);
      const pool = queryGroupPools[queryGroup] ?? (queryGroup === "Explicit" ? poolForGroup(group) : null);
      if (!pool) continue;

      const slotMaxima = Object.entries(queryMod)
        .filter(([slot, value]) => QUERY_SLOT_CATEGORIES[slot] && Number.isFinite(value?.max))
        .map(([slot, value]) => [slot, value.max]);

      if (queryGroup === "Explicit") {
        queryComparisons.push({ tradeId, pool, tail, slotMaxima });
        if (acc.has(pool, tail)) continue;
      } else if (acc.has(pool, tail) && !acc.sources.get(`${pool}:${tail}`)?.has("QueryMods")) {
        continue;
      }

      for (const [slot, max] of slotMaxima) {
        for (const category of QUERY_SLOT_CATEGORIES[slot]) acc.addCategory(pool, tail, category, max, "QueryMods");
      }
    }
  }

  // 6. Pseudo stats: best single contributing explicit modifier.
  const explicitTailByText = new Map(
    tradeEntries.filter((entry) => entry.group === "explicit").map((entry) => [entry.text, entry.tail]),
  );
  const pools = finalize(acc, variants, categoryIndex);
  const pseudoPool = {};
  for (const [pseudoId, components] of Object.entries(PSEUDO_COMPONENTS)) {
    if (!tradeIds.has(pseudoId)) continue;
    const stats = [];
    for (const [text, multiplier] of components) {
      const tails = tradeEntries
        .filter((entry) => entry.group === "explicit" && entry.text === text)
        .map((entry) => entry.tail);
      if (!tails.length && explicitTailByText.has(text)) tails.push(explicitTailByText.get(text));
      for (const tail of tails) {
        if (pools.explicit?.[tail]) stats.push([pools.explicit[tail], multiplier]);
      }
    }
    if (!stats.length) continue;

    const pseudo = { g: 0, c: {}, a: {} };
    const archKeys = new Set();
    for (const [stat, multiplier] of stats) {
      pseudo.g = Math.max(pseudo.g, stat.g * multiplier);
      for (const [cat, value] of Object.entries(stat.c))
        pseudo.c[cat] = Math.max(pseudo.c[cat] ?? 0, value * multiplier);
      Object.keys(stat.a ?? {}).forEach((key) => archKeys.add(key));
    }
    for (const key of archKeys) {
      const cat = key.split("|")[0];
      let best = 0;
      for (const [stat, multiplier] of stats) {
        const value = stat.a?.[key] ?? stat.c[cat];
        if (value != null) best = Math.max(best, value * multiplier);
      }
      if (pseudo.c[cat] != null && round(best) !== round(pseudo.c[cat])) pseudo.a[key] = round(best);
    }
    for (const cat of Object.keys(pseudo.c)) pseudo.c[cat] = round(pseudo.c[cat]);
    pseudoPool[pseudoId.slice("pseudo.".length)] = Object.keys(pseudo.a).length
      ? { g: round(pseudo.g), c: pseudo.c, a: pseudo.a }
      : { g: round(pseudo.g), c: pseudo.c };
  }
  pools.pseudo = pseudoPool;

  const output = {
    version: 2,
    generatedAt: new Date().toISOString(),
    formula: "weight = 100 / max",
    sources: {
      tradeStats: TRADE_STATS_URL,
      tradeItems: TRADE_ITEMS_URL,
      pobData: POB_BASE_URL,
    },
    categories: categoryIds,
    categoryLabels: CATEGORIES,
    categoryUnions: Object.fromEntries(
      Object.entries(CATEGORY_UNIONS).map(([id, members]) => [id, members.map((member) => categoryIndex.get(member))]),
    ),
    archetypes: ARMOUR_ARCHETYPES,
    groups: GROUP_POOLS,
    bases: Object.fromEntries(
      Object.entries(baseVariant)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, key]) => {
          const [category, archetype] = key.split("|");
          return [name, archetype ? `${categoryIndex.get(category)}|${archetype}` : `${categoryIndex.get(category)}`];
        }),
    ),
    pools,
  };

  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(output)}\n`, "utf8");

  // Build report (not shipped): coverage numbers and PoB QueryMods cross-check.
  const comparison = { compared: 0, equal: 0, mismatches: [] };
  for (const { tradeId, pool, tail, slotMaxima } of queryComparisons) {
    const stat = pools[pool]?.[tail];
    if (!stat) continue;
    for (const [slot, expected] of slotMaxima) {
      for (const category of QUERY_SLOT_CATEGORIES[slot]) {
        const actual = stat.c[categoryIndex.get(category)];
        if (actual == null) continue;
        comparison.compared += 1;
        if (Math.abs(actual - expected) < 0.01) comparison.equal += 1;
        else comparison.mismatches.push({ tradeId, slot, category, expected, actual });
      }
    }
  }

  const coverage = {};
  for (const [group, pool] of Object.entries(GROUP_POOLS)) {
    const ids = tradeEntries.filter((entry) => entry.group === group);
    const covered = ids.filter((entry) => pools[pool]?.[entry.tail]);
    coverage[group] = { tradeStats: ids.length, withMax: covered.length };
  }

  const reportOutput = {
    generatedAt: output.generatedAt,
    outputBytes: Buffer.byteLength(JSON.stringify(output)),
    coverage,
    variants: [...variants.keys()].sort(),
    exactParses: report.exactParses,
    looseParses: report.looseParses,
    modsWithoutSpawn: report.modsWithoutSpawn,
    tradeBases: { prefixed: tradeBases.prefixed, neighbours: tradeBases.neighbours, unresolved: tradeBases.unresolved },
    unmatchedModHashes: report.unmatchedModHashes.size,
    queryModsComparison: {
      compared: comparison.compared,
      equal: comparison.equal,
      mismatches: comparison.mismatches.slice(0, 300),
    },
    unparsedLines: report.unparsedLines,
  };
  await mkdir(dirname(REPORT_PATH), { recursive: true });
  await writeFile(REPORT_PATH, `${JSON.stringify(reportOutput, null, 2)}\n`, "utf8");

  console.log(`Wrote ${OUTPUT_PATH} (${(reportOutput.outputBytes / 1024).toFixed(0)} KiB)`);
  console.log(
    `Trade bases: ${tradeBases.prefixed} rune variants, ${tradeBases.neighbours} from neighbours, unresolved: ${tradeBases.unresolved.join(", ") || "none"}`,
  );
  console.log(
    "Coverage:",
    Object.entries(coverage)
      .map(([group, value]) => `${group} ${value.withMax}/${value.tradeStats}`)
      .join(", "),
  );
  console.log(
    `Parses: ${report.exactParses} exact, ${report.looseParses} loose, ${report.unparsedLines.length} unparsed`,
  );
  console.log(`QueryMods cross-check: ${comparison.equal}/${comparison.compared} category maxima identical`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
