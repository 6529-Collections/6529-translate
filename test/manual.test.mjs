import test from "node:test";
import assert from "node:assert/strict";
import { compile, countPhrases, documents, glossaryTotal } from "../site/manual.mjs";
import { json, text } from "../site/data.mjs";
import { manualBuilder } from "../site/guide-pages.mjs";
import { esc } from "../site/views.mjs";
test("Documentation preserves source links, license texts and formatting tokens across locales", () => {
  const compiled = compile();
  const manual = manualBuilder("1".repeat(40), compiled);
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
    if (!tag.startsWith("en-")) {
      const expected = new Set(Object.keys(compiled.phrases));
      for (const { original, id } of countPhrases(compiled, tag)) {
        expected.delete(original);
        expected.add(id);
      }
      assert.deepEqual(
        Object.keys(json("site/manual/" + tag + ".json")).sort(),
        [...expected].sort(),
      );
    }
  }
});

test("15,003 requires the few form in all four glossary summaries", () => {
  const compiled = compile((file) => text(file).replace(glossaryTotal, "15,003"));
  for (const [tag, concepts, entries] of [
    ["ar", "مفاهيم", "مداخل"],
    ["ru-RU", "понятия", "записи"],
    ["pl-PL", "pojęcia", "wpisy"],
  ]) {
    const forms = countPhrases(compiled, tag);
    assert.equal(forms.length, 4);
    const translation = { ...compiled.phrases };
    const build = manualBuilder("1".repeat(40), compiled, () => translation);
    const strings = json("site/strings/" + tag + ".json");
    for (const { original, id, body, category } of forms) {
      assert.equal(category, "few", tag);
      assert.notEqual(id, original);
      translation[original] = "OLD FORM " + body;
    }
    const fallback = build(tag, strings);
    assert.equal(fallback.missing, 4);
    for (const page of ["about", "glossary", "topics"]) {
      assert(!fallback.html[page].includes("OLD FORM"));
      assert(fallback.html[page].includes('<span lang="en" dir="ltr">'));
    }
    for (const { id, body } of forms)
      translation[id] = body
        .replace(" concepts in ", " " + concepts + " in ")
        .replace(" entries in ", " " + entries + " in ");
    const book = build(tag, strings);
    assert.equal(book.missing, 0);
    const number = (15003).toLocaleString(tag);
    assert.equal(book.html.about.split(number + " " + concepts).length - 1, 2);
    assert(book.html.glossary.includes(number + " " + concepts));
    assert(book.html.topics.includes(number + " " + entries));
    for (const { original, id } of countPhrases(compiled, tag, 15100))
      assert.equal(id, original);
  }
  for (const { original, id } of countPhrases(compiled, "de-DE"))
    assert.equal(id, original);
});
