import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { calculateWeight, resolveMaxStat } from "../src/weights.js";

const dataPath = resolve("src/data/stat-maxes.json");
const data = JSON.parse(await readFile(dataPath, "utf8"));

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function assertClose(actual, expected, message) {
  const delta = Math.abs(actual - expected);
  assert(delta < 0.000001, `${message}: expected ${expected}, got ${actual}`);
}

function stat(id) {
  const value = data.stats?.[id];
  assert(value, `Missing stat ${id}`);
  return value;
}

function assertContext(id, context, expectedMax, expectedWeight) {
  const resolved = resolveMaxStat(data, id, [context]);
  assert(resolved, `Expected ${id} to resolve for ${context}`);
  assert(resolved.source === "context", `Expected ${id}/${context} to use context max`);
  assert(resolved.context === context, `Expected ${id}/${context} context marker`);
  assertClose(resolved.max, expectedMax, `${id}/${context} max`);
  assertClose(calculateWeight(resolved.max), expectedWeight, `${id}/${context} weight`);
}

function assertGlobal(id, expectedMax, expectedWeight) {
  const resolved = resolveMaxStat(data, id, []);
  assert(resolved, `Expected ${id} to resolve globally`);
  assert(resolved.source === "global", `Expected ${id} to use global max`);
  assertClose(resolved.max, expectedMax, `${id} global max`);
  assertClose(calculateWeight(resolved.max), expectedWeight, `${id} global weight`);
}

const spirit = stat("explicit.stat_3981240776");
assert(spirit.contexts.staff === 50, "Expected Staff Spirit max from ModVeiled Amanamu data");
assertGlobal("explicit.stat_3981240776", 61, 1.64);
assertContext("explicit.stat_3981240776", "amulet", 50, 2);
assertContext("explicit.stat_3981240776", "body_armour", 61, 1.64);
assertContext("explicit.stat_3981240776", "staff", 50, 2);

assertGlobal("explicit.stat_3299347043", 214, 0.467);
assertContext("explicit.stat_3299347043", "ring", 119, 0.84);
assertContext("explicit.stat_3299347043", "belt", 174, 0.575);
assertContext("explicit.stat_3299347043", "body_armour", 214, 0.467);

assertGlobal("explicit.stat_2974417149", 238, 0.42);
assertContext("explicit.stat_2974417149", "amulet", 30, 3.33);
assertContext("explicit.stat_2974417149", "wand", 119, 0.84);
assertContext("explicit.stat_2974417149", "staff", 238, 0.42);

assertGlobal("explicit.stat_1545858329", 7, 14.3);
assertContext("explicit.stat_1545858329", "wand", 5, 20);
assertContext("explicit.stat_1545858329", "staff", 7, 14.3);

assertGlobal("explicit.stat_1368271171", 45, 2.22);
assertContext("explicit.stat_1368271171", "ring", 27, 3.7);
assertContext("explicit.stat_1368271171", "staff", 45, 2.22);

console.log("Stat quality test passed: context-sensitive maxima and weights match real source examples.");
