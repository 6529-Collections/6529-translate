import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contributionLinks } from "../site/contribute.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const manifest = JSON.parse(read("glossary/reference/manifest.json"));
const idOf = (n) => "g" + String(n).padStart(5, "0");

test("Correction links resolve to the actual rows across the final glossary shard boundary", () => {
  const { count, partSize, source } = manifest;
  const last = 1 + Math.floor((count - 1) / partSize) * partSize;
  const first = Math.max(1, last - partSize);
  const commit = "1".repeat(40);
  const repo = "https://github.com/6529-Collections/6529-translate";
  // Exercise source, non-Latin RTL, and non-English Latin script data.
  for (const locale of [source, "ar", "es-ES"]) {
    let visited = 0;
    for (let start = first; start <= count; start += partSize) {
      const path = `glossary/reference/entries/${idOf(start)}/${locale}.json`;
      const lines = read(path).split(/\r?\n/);
      const rows = Object.keys(JSON.parse(lines.join("\n")));
      assert.equal(rows.length, Math.min(partSize, count - start + 1));
      for (const [offset, id] of rows.entries()) {
        assert.equal(id, idOf(start + offset));
        const args = { id, locale, commit, partSize };
        const links = contributionLinks(args);
        const line = offset + 2;
        const ref = `${path}#L${line}`;
        assert.equal(links.source, `${repo}/blob/${commit}/${ref}`, id);
        assert.equal(links.edit, `${repo}/edit/main/${ref}`, id);
        assert.equal(
          contributionLinks({ ...args, staticTerm: true }).source,
          `${repo}/blob/main/${ref}`,
          id,
        );
        assert(lines[line - 1].trimStart().startsWith(JSON.stringify(id) + ":"), id);
        const draft = new URL(links.issue);
        assert(draft.searchParams.get("body").includes(`[${id} · ${locale}](${links.source})`), id);
        visited++;
      }
    }
    assert.equal(visited, count - first + 1, locale);
  }
});
