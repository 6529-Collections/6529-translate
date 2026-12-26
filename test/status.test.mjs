import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("status lists every manifest locale and counts inherited entries", () => {
  const root = new URL("../catalogs/", import.meta.url);
  const script = fileURLToPath(new URL("../tools/status.mjs", import.meta.url));
  const lines = execFileSync(process.execPath, [script], { encoding: "utf8" })
    .trim()
    .split(/\r?\n/);
  assert.match(lines[0], /From US fallback/);
  assert.match(lines[0], /Inherited US text/);
  const rows = lines.slice(2).map((line) => line.split("|").slice(1, -1).map((part) => part.trim()));
  let total = 0;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const read = (file) => JSON.parse(readFileSync(new URL(entry.name + "/" + file, root), "utf8"));
    const english = read("en-US.json");
    const source = Object.keys(english).length;
    const manifest = read("manifest.json");
    for (const locale of Object.keys(manifest.locales)) {
      const entries = read(locale + ".json");
      const count = Object.keys(entries).length;
      const matches = rows.filter(([name, code]) => name === entry.name && code === locale);
      assert.equal(matches.length, 1);
      const fallback = Object.keys(english).filter((key) => !Object.hasOwn(entries, key)).length;
      assert.deepEqual(matches[0].slice(2, 5).map(Number), [count, source, fallback]);
      // Full-copy inherited catalogs have no physical fallback, but their
      // entries are not locale-specific wording. Explicit copies in a draft
      // or sparse override file do not become inherited merely by matching.
      const inherited = manifest.locales[locale].status === "inherited" &&
        entry.name !== "header-search" ? source : fallback;
      assert.equal(Number(matches[0][6]), inherited, `${entry.name} ${locale}`);
      total++;
    }
  }
  assert.equal(rows.length, total);
});
