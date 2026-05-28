import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const dataPath = resolve("src/data/stat-maxes.json");
const data = JSON.parse(await readFile(dataPath, "utf8"));
const stats = Object.values(data.stats ?? {});

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function getStat(id) {
  return data.stats?.[id];
}

assert(data.version === 1, "Expected data version 1");
assert(stats.length > 100, `Expected more than 100 derived stats, got ${stats.length}`);
assert(data.counts.sourceMods > 1000, `Expected source mod count > 1000, got ${data.counts.sourceMods}`);
assert(data.counts.unknownPositiveWeightKeys === 0, `Unknown positive weight keys: ${(data.quality?.unknownPositiveWeightKeys ?? []).join(", ")}`);
assert(stats.every((stat) => Number.isFinite(stat.max) && stat.max > 0), "All stats must have a positive finite max");

const life = getStat("explicit.stat_3299347043");
assert(life, "Expected at least one maximum Life stat");
assert(life.max >= 50, `Expected maximum Life max >= 50, got ${life.max}`);

const fireResistance = getStat("explicit.stat_3372524247");
assert(fireResistance, "Expected at least one Fire Resistance stat");
assert(fireResistance.max >= 20, `Expected Fire Resistance max >= 20, got ${fireResistance.max}`);

console.log(`Smoke data test passed: ${stats.length} stats, ${data.counts.unknownModTradeHashes} unmatched mod hashes.`);
