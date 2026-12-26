import test from "node:test";
import assert from "node:assert/strict";
import { compile, documents } from "../site/manual.mjs";
import { json, text } from "../site/data.mjs";
import { manualBuilder } from "../site/guide-pages.mjs";
import { esc } from "../site/views.mjs";
test("Documentation preserves source links, license texts and formatting tokens across locales", () => {
  const { phrases } = compile();
  const manual = manualBuilder("1".repeat(40));
  for (const tag of json("glossary/reference/manifest.json").locales) {
    const book = manual(
      tag,
      json("site/strings/" + (tag === "en-GB" ? "en-US" : tag) + ".json"),
    );
    assert.equal(book.missing, 0, tag);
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
