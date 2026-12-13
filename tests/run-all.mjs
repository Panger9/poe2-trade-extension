// Runs every *.test.mjs file in its own process and fails on the first error.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const root = join(dir, "..");
const files = readdirSync(dir).filter((file) => file.endsWith(".test.mjs")).sort();

for (const file of ["src/weights.js", "src/trade-state.js", "src/poe2db.js", "src/content.js"]) {
  const check = spawnSync(process.execPath, ["--check", join(root, file)], { stdio: "inherit" });
  if (check.status !== 0) process.exit(check.status ?? 1);
}

for (const file of files) {
  const result = spawnSync(process.execPath, [join(dir, file)], { stdio: "inherit", cwd: root });
  if (result.status !== 0) {
    console.error(`FAILED ${file}`);
    process.exit(result.status ?? 1);
  }
}
console.log(`All ${files.length} test files passed.`);
