import test from "node:test";
import assert from "node:assert/strict";
import { compile, documents } from "../site/manual.mjs";
import { json, text } from "../site/data.mjs";
import { manualBuilder } from "../site/guide-pages.mjs";
import { esc } from "../site/views.mjs";
test("Documentation preserves source links, license texts and formatting tokens across locales", () => {
  const { phrases } = compile();
  const manual = manualBuilder("1".repeat(40));
  const { locales, count } = json("glossary/reference/manifest.json");
  for (const tag of locales) {
    const book = manual(
      tag,
      json("site/strings/" + (tag === "en-GB" ? "en-US" : tag) + ".json"),
    );
    assert.equal(book.missing, 0, tag);
    const number = new Intl.NumberFormat(tag);
    for (const key of ["about", "glossary", "topics"])
      assert(book.html[key].includes(number.format(count)), tag + " " + key);
    assert(
      book.html.topics.includes("<strong>" + number.format(count) + "</strong>"),
      tag,
    );
    assert(book.html.languages.includes(number.format(2_652)), tag);
    assert(book.html.languages.includes(number.format(86_000_000)), tag);
    const pct = new Intl.NumberFormat(tag, {
      style: "percent",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    assert(book.html.languages.includes(pct.format(0.641)), tag);
    const files = book.html.languages.split('<div class="fileList">')[1];
    assert(files, tag);
    const rows = files.split("</div></details>").slice(0, -1);
    assert.equal(rows.length, 75, tag);
    for (const row of rows) {
      assert(row.includes("<summary>"), tag);
      assert.equal((row.match(/<a href=/g) ?? []).length, 5, tag);
    }
    assert.deepEqual(Object.keys(book.titles), Object.keys(documents));
    for (const f of ["LICENSE", "NOTICE", "site/CC0-1.0.txt"])
      assert(book.html.license.includes(esc(text(f))));
    for (const page of Object.values(book.html)) {
      assert.doesNotMatch(page, /<a [^>]*>\s*<\/a>/, tag);
      assert.equal((page.match(/<h1[ >]/g) ?? []).length, 1);
      assert(
        !/<script|javascript:|mailto:|support@6529|href="undefined/i.test(page),
        tag,
      );
    }
    if (!tag.startsWith("en-"))
      assert.deepEqual(
        Object.keys(json("site/manual/" + tag + ".json")).sort(),
        Object.keys(phrases).sort(),
      );
  }
});
