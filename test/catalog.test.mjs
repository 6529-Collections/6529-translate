import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStrings, checkCatalog, revision, reviewStatus } from "../tools/catalog.mjs";
import { makeBrief } from "../tools/brief.mjs";

const source = {
  "headerSearch.clear": "Clear search",
  "headerSearch.clearShort": "Clear",
  "headerSearch.a": "Search for {query} in {category}",
};

test("all declared translations match the source contract", () => {
  assert.ok(checkCatalog().messages > 0);
});

test("placeholders may move and an English variant can inherit", () => {
  checkStrings(source, "en-GB", { "headerSearch.a": "{category} search for {query}" }, true);
});

for (const value of ["", " ", "{query}", "{category} {query} {query}", "{category} {term}", "<b>{query}</b> {category}", "{query} {category} {"]) {
  test("reject invalid message " + JSON.stringify(value), () => {
    assert.throws(() => checkStrings(source, "pt-BR", { ...source, "headerSearch.a": value }));
  });
}

test("catch missing, extra and inconsistent accessible labels", () => {
  assert.throws(() => checkStrings(source, "fr-FR", {}));
  assert.throws(() => checkStrings(source, "fr-FR", { ...source, typo: "Extra" }));
  assert.throws(() => checkStrings(source, "de-DE", { ...source, "headerSearch.clearShort": "Löschen" }));
});

test("a context change invalidates a previous review", () => {
  assert.notEqual(revision([source, "status"]), revision([source, "tooltip"]));
});

test("community changes leave the original AI review attached to its own text", () => {
  const original = { status: "ai-reviewed", reviewRevision: revision(["v1", source]) };
  assert.equal(reviewStatus(original, "v1", source), "ai-reviewed");
  assert.equal(reviewStatus(original, "v2", source), "changed since review");
  assert.equal(reviewStatus(original, "v1", { ...source, extra: "new message" }), "changed since review");
});

test("translation context includes the correct screen, glossary and target language", () => {
  const brief = makeBrief("pt-BR");
  assert.ok(brief.glossary.Wave.guidance);
  assert.equal(brief.context.prefix, "headerSearch.");
  assert.equal(brief.target, "pt-BR");
  assert.equal(brief.inheritsSource, false);
  assert.equal(makeBrief("en-GB").inheritsSource, true);
  assert.throws(() => makeBrief("unknown"));
});
