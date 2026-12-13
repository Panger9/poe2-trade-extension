import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { gzipSync } from "node:zlib";

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

export function assertClose(actual, expected, message, epsilon = 1e-6) {
  if (typeof actual !== "number" || Math.abs(actual - expected) > epsilon) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

/** Runs classic extension scripts in an isolated context and returns that context. */
export async function loadClassicScripts(files, extra = {}) {
  const context = { console, atob, Blob, Response, DecompressionStream, URL, ...extra };
  context.globalThis = context;
  vm.createContext(context);
  for (const file of files) {
    vm.runInContext(await readFile(file, "utf8"), context, { filename: file });
  }
  return context;
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export function report(name, count) {
  console.log(`ok  ${name}${count != null ? ` (${count} checks)` : ""}`);
}

/** Trade search URL carrying the given query state, as the PoE2 trade site writes it. */
export function stateUrl(state, league = "Standard") {
  const segment = gzipSync(Buffer.from(JSON.stringify(state))).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(league)}/${segment}`;
}
