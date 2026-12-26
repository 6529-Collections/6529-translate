import assert from "node:assert/strict";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

async function fixture(t) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const temp = mkdtempSync(join(tmpdir(), "6529-catalog-metadata-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const catalog = join(temp, "catalogs", "header-search");
  mkdirSync(join(temp, "tools"), { recursive: true });
  mkdirSync(join(temp, "catalogs", "sitewide"), { recursive: true });
  cpSync(join(root, "catalogs", "header-search"), catalog, { recursive: true });
  copyFileSync(join(root, "tools", "catalog.mjs"), join(temp, "tools", "catalog.mjs"));
  copyFileSync(join(root, "catalogs", "sitewide", "manifest.json"), join(temp, "catalogs", "sitewide", "manifest.json"));
  const { checkCatalog } = await import(pathToFileURL(join(temp, "tools", "catalog.mjs")).href);
  return { catalog, check: () => checkCatalog("header-search") };
}

for (const [file, find, duplicate] of [
  ["context.json", /    "headerSearch.clear": [^\n]+,\n/u, '    "headerSearch.clear": "Fictional superseded note.",\n'],
  ["manifest.json", /      "status": "source"\n/u, '      "status": "draft",\n'],
]) {
  test("rejects a shadowed duplicate in " + file + " before checking parsed metadata", async (t) => {
    const { catalog, check } = await fixture(t);
    const path = join(catalog, file);
    const original = readFileSync(path, "utf8");
    const before = check();
    const changed = original.replace(find, (line) => duplicate + line);
    assert.notEqual(changed, original);
    // The later value masks the duplicate and the parsed revision is unchanged.
    assert.deepEqual(JSON.parse(changed), JSON.parse(original));
    writeFileSync(path, changed);
    assert.throws(check, new RegExp("no duplicate keys in " + file));
    writeFileSync(path, original.replaceAll("\n", "\r\n"));
    assert.deepEqual(check(), before);
  });
}
