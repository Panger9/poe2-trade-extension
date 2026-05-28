import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ITEM_CONTEXTS, MOD_SOURCES, NON_ITEM_WEIGHT_KEYS } from "./data-config.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

const OUTPUT_PATH = resolve(rootDir, "src/data/stat-maxes.json");
const TRADE_STATS_URL = "https://www.pathofexile.com/api/trade2/data/stats";

const USER_AGENT = "poe2-trade-weight-autofill/0.1 data-builder";

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      "accept": "application/json",
      "user-agent": USER_AGENT
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

function collectTradeStats(payload) {
  const byHash = new Map();

  for (const group of payload.result ?? []) {
    for (const entry of group.entries ?? []) {
      const hash = entry.id?.match(/\.stat_(\d+)(?:\||$)/)?.[1];
      if (!hash) continue;

      const existing = byHash.get(hash) ?? [];
      existing.push({
        id: entry.id,
        text: entry.text,
        type: entry.type,
        group: group.id,
        groupLabel: group.label
      });
      byHash.set(hash, existing);
    }
  }

  return byHash;
}

function extractMaxNumber(text) {
  if (!text || typeof text !== "string") return null;

  const normalized = text
    .replace(/(?<=\d)-(?=\d)/g, " ")
    .replace(/[(),]/g, " ");
  const values = normalized
    .match(/-?\d+(?:\.\d+)?/g)
    ?.map(Number)
    .filter((value) => Number.isFinite(value));

  if (!values?.length) return null;

  const positiveValues = values.filter((value) => value > 0);
  if (!positiveValues.length) return null;

  return Math.max(...positiveValues);
}

function positiveWeightContexts(mod) {
  const keys = Array.isArray(mod.weightKey) ? mod.weightKey : [];
  const values = Array.isArray(mod.weightVal) ? mod.weightVal : [];
  const contexts = [];

  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    const value = Number(values[index] ?? 0);
    if (key && ITEM_CONTEXTS.has(key) && value > 0) {
      contexts.push(key);
    }
  }

  return contexts;
}

function unknownPositiveWeightKeys(mods) {
  const keys = new Set();

  for (const { mod } of mods) {
    const weightKeys = Array.isArray(mod.weightKey) ? mod.weightKey : [];
    const weightValues = Array.isArray(mod.weightVal) ? mod.weightVal : [];

    for (let index = 0; index < weightKeys.length; index += 1) {
      const key = weightKeys[index];
      const value = Number(weightValues[index] ?? 0);
      if (!key || key === "default" || value <= 0) continue;
      if (!ITEM_CONTEXTS.has(key) && !NON_ITEM_WEIGHT_KEYS.has(key)) {
        keys.add(key);
      }
    }
  }

  return [...keys].sort();
}

function updateMax(target, value) {
  if (!Number.isFinite(value) || value <= 0) return target ?? null;
  return target == null ? value : Math.max(target, value);
}

function collectMods(sourcePayloads) {
  const mods = [];

  for (const source of sourcePayloads) {
    for (const [modId, mod] of Object.entries(source.payload)) {
      mods.push({
        source: source.name,
        id: modId,
        mod
      });
    }
  }

  return mods;
}

function deriveMaxima(mods, tradeStatsByHash) {
  const byTradeId = new Map();
  const unknownHashes = new Set();

  for (const { source, id: modId, mod } of mods) {
    const tradeHashes = mod.tradeHashes;
    if (!tradeHashes || typeof tradeHashes !== "object") continue;

    const contexts = positiveWeightContexts(mod);

    for (const [hash, descriptions] of Object.entries(tradeHashes)) {
      const tradeEntries = tradeStatsByHash.get(hash);
      if (!tradeEntries?.length) {
        unknownHashes.add(hash);
        continue;
      }

      const maxRoll = descriptions
        .map(extractMaxNumber)
        .filter((value) => value != null)
        .reduce((max, value) => updateMax(max, value), null);

      if (maxRoll == null) continue;

      for (const tradeEntry of tradeEntries) {
        const record = byTradeId.get(tradeEntry.id) ?? {
          id: tradeEntry.id,
          text: tradeEntry.text,
          type: tradeEntry.type,
          group: tradeEntry.group,
          groupLabel: tradeEntry.groupLabel,
          max: null,
          contexts: {},
          matchedMods: 0,
          sampleMods: [],
          sourceHashes: []
        };

        record.max = updateMax(record.max, maxRoll);
        record.matchedMods += 1;

        if (record.sampleMods.length < 5) {
          record.sampleMods.push(`${source}:${modId}`);
        }

        if (!record.sourceHashes.includes(hash)) {
          record.sourceHashes.push(hash);
        }

        for (const context of contexts) {
          record.contexts[context] = updateMax(record.contexts[context] ?? null, maxRoll);
        }

        byTradeId.set(tradeEntry.id, record);
      }
    }
  }

  const stats = Object.fromEntries(
    [...byTradeId.entries()]
      .filter(([, stat]) => stat.max != null)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([id, stat]) => [
        id,
        {
          ...stat,
          max: Number(stat.max.toFixed(6)),
          contexts: Object.fromEntries(
            Object.entries(stat.contexts)
              .filter(([, value]) => value != null)
              .sort(([left], [right]) => left.localeCompare(right))
              .map(([context, value]) => [context, Number(value.toFixed(6))])
          )
        }
      ])
  );

  return { stats, unknownHashes: [...unknownHashes].sort() };
}

async function main() {
  const [tradeStatsPayload, ...sourcePayloads] = await Promise.all([
    fetchJson(TRADE_STATS_URL),
    ...MOD_SOURCES.map(async (source) => ({
      name: source.name,
      url: source.url,
      payload: await fetchJson(source.url)
    }))
  ]);

  const tradeStatsByHash = collectTradeStats(tradeStatsPayload);
  const mods = collectMods(sourcePayloads);
  const { stats, unknownHashes } = deriveMaxima(mods, tradeStatsByHash);
  const unknownWeightKeys = unknownPositiveWeightKeys(mods);

  const output = {
    version: 1,
    generatedAt: new Date().toISOString(),
    sources: {
      tradeStats: TRADE_STATS_URL,
      modData: Object.fromEntries(MOD_SOURCES.map((source) => [source.name, source.url]))
    },
    derivation: {
      formula: "weight = 100 / max",
      maxRollPolicy: "largest positive numeric roll found for the trade hash across selected structured PoB/RePoE PoE2 item mod sources",
      runtimeFallbackOrder: ["context-specific stat max", "global stat max", "skip stat"]
    },
    counts: {
      tradeHashes: tradeStatsByHash.size,
      sourceMods: mods.length,
      stats: Object.keys(stats).length,
      unknownModTradeHashes: unknownHashes.length,
      unknownPositiveWeightKeys: unknownWeightKeys.length
    },
    quality: {
      unknownPositiveWeightKeys: unknownWeightKeys
    },
    stats
  };

  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`, "utf8");

  console.log(`Wrote ${OUTPUT_PATH}`);
  console.log(`Stats with derived maxima: ${output.counts.stats}`);
  console.log(`Unknown mod trade hashes: ${output.counts.unknownModTradeHashes}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
