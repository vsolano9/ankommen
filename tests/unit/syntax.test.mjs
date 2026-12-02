import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * List the JavaScript files under a folder.
 *
 * :param dir: The folder.
 * :return: The file paths.
 */
function scripts(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return scripts(path);
    }
    return entry.name.endsWith(".js") || entry.name.endsWith(".mjs") ? [path] : [];
  });
}

test("every page and build script parses (the browser would refuse the whole module)", () => {
  const files = [...scripts(join(ROOT, "src")), ...scripts(join(ROOT, "scripts")), ...scripts(join(ROOT, "video"))];
  assert.ok(files.length > 15);
  for (const file of files) {
    const run = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    assert.equal(run.status, 0, `${file}\n${run.stderr}`);
  }
});
