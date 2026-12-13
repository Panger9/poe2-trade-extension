import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const requiredPackageFiles = [
  "manifest.json",
  "src/content.js",
  "src/poe2db.js",
  "src/trade-state.js",
  "src/weights.js",
  "src/data/stat-maxes.json",
  "src/icons/icon-16.png",
  "src/icons/icon-32.png",
  "src/icons/icon-48.png",
  "src/icons/icon-128.png"
];

const requiredStoreAssets = new Map([
  ["store_ressource/store-icon-128.png", [128, 128]],
  ["store_ressource/small-promo-440x280.png", [440, 280]],
  ["store_ressource/screenshot-1280x800.png", [1280, 800]],
  ["store_ressource/marquee-1400x560.png", [1400, 560]]
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function readJson(path) {
  return JSON.parse(await readFile(resolve(path), "utf8"));
}

async function pngSize(path) {
  const buffer = await readFile(resolve(path));
  assert(buffer.toString("ascii", 1, 4) === "PNG", `${path} is not a PNG`);
  return [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
}

const manifest = await readJson("manifest.json");
assert(manifest.manifest_version === 3, "Manifest must be MV3");
assert(manifest.name && manifest.name.length <= 45, "Manifest name missing or too long");
assert(manifest.description && manifest.description.length <= 132, "Manifest description missing or too long");
assert(manifest.icons?.["128"], "Manifest must declare a 128 icon");
assert(Array.isArray(manifest.content_scripts) && manifest.content_scripts.length > 0, "Missing content script");
assert(!manifest.permissions?.length, "Extension should not request unnecessary permissions");
assert(!manifest.host_permissions?.length, "Extension should not request host permissions");
for (const script of manifest.content_scripts.flatMap((entry) => entry.js)) {
  assert(existsSync(resolve(script)), `Content script missing: ${script}`);
}
const packageJson = await readJson("package.json");
assert(packageJson.version === manifest.version, `package.json ${packageJson.version} != manifest ${manifest.version}`);

for (const file of requiredPackageFiles) {
  assert(existsSync(resolve(file)), `Missing package file: ${file}`);
}

for (const [file, expected] of requiredStoreAssets.entries()) {
  const actual = await pngSize(file);
  assert(actual[0] === expected[0] && actual[1] === expected[1], `${file} must be ${expected.join("x")}, got ${actual.join("x")}`);
}

const data = await readJson("src/data/stat-maxes.json");
assert(data.version === 2, "Expected stat data version 2");
assert(Object.keys(data.pools?.explicit ?? {}).length >= 500, "Expected at least 500 explicit stats with maxima");
assert(Object.keys(data.bases ?? {}).length >= 1000, "Expected base type map");

const zipPath = resolve("release/poe2-trade-weight-autofill.zip");
assert(existsSync(zipPath), "Release zip missing");
const zipText = (await readFile(zipPath)).toString("latin1");
assert(!zipText.includes("src\\"), "Release zip must use forward-slash paths");
for (const file of [...requiredPackageFiles, ...manifest.content_scripts.flatMap((entry) => entry.js)]) {
  assert(zipText.includes(file), `Release zip is missing ${file}`);
}

console.log("Release audit passed: manifest, package files, data, and store assets are present.");
