import assert from "node:assert/strict";
import {
  copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

for (const catalog of ["header-search", "artwork-share", "page-share"]) {
  test(catalog + " must contain the sitewide locale inventory", async (t) => {
    const fixture = mkdtempSync(join(tmpdir(), "6529-locale-inventory-"));
    t.after(() => rmSync(fixture, { recursive: true, force: true }));
    const root = fileURLToPath(new URL("../", import.meta.url));
    const scoped = join(fixture, "catalogs", catalog);
    mkdirSync(join(fixture, "tools"), { recursive: true });
    mkdirSync(join(fixture, "catalogs", "sitewide"), { recursive: true });
    cpSync(join(root, "catalogs", catalog), scoped, { recursive: true });
    copyFileSync(join(root, "tools", "catalog.mjs"), join(fixture, "tools", "catalog.mjs"));
    copyFileSync(
      join(root, "catalogs", "sitewide", "manifest.json"),
      join(fixture, "catalogs", "sitewide", "manifest.json"),
    );

    const { checkCatalog } = await import(pathToFileURL(join(fixture, "tools", "catalog.mjs")).href);
    const manifestPath = join(scoped, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const originalCount = checkCatalog(catalog).locales;
    const originalGerman = readFileSync(join(scoped, "de-DE.json"));
    const germanEntry = manifest.locales["de-DE"];
    delete manifest.locales["de-DE"];
    rmSync(join(scoped, "de-DE.json"));
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

    // The directory and its manifest still agree, but one sitewide locale is absent.
    assert.throws(() => checkCatalog(catalog), new RegExp("Locale inventory mismatch in " + catalog));

    // Replacing the missing locale with a different valid tag preserves the count
    // without restoring the inventory. Compare IDs, not just the number of locales.
    manifest.locales["de-AT"] = { status: "draft" };
    writeFileSync(join(scoped, "de-AT.json"), originalGerman);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    assert.equal(Object.keys(manifest.locales).length, originalCount);
    assert.throws(() => checkCatalog(catalog), new RegExp("Locale inventory mismatch in " + catalog));

    delete manifest.locales["de-AT"];
    rmSync(join(scoped, "de-AT.json"));
    manifest.locales["de-DE"] = germanEntry;
    writeFileSync(join(scoped, "de-DE.json"), originalGerman);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    assert.equal(checkCatalog(catalog).locales, originalCount);
  });
}
