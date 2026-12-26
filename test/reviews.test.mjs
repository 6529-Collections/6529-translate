import assert from "node:assert/strict";
import { test } from "node:test";
import { contributionLinks, loadReviews, reader, reviewRevision, sample } from "../tools/reviews.mjs";

const repo = "https://github.com/6529-Collections/6529-translate";
const scope = { id: "g00124", locale: "pt-BR", commit: "b".repeat(40) };

test("a correction starts from the published line and opens a public draft with private alternatives", () => {
  const links = contributionLinks({ ...scope, query: "unrelated search" });
  const path = "glossary/reference/entries/g00001/pt-BR.json#L125";
  assert.equal(links.source, repo + "/blob/" + scope.commit + "/" + path);
  assert.equal(links.edit, repo + "/edit/main/" + path);
  assert.equal(links.privateReport, repo + "/security/advisories/new");
  assert.equal(links.guide, repo + "/blob/main/glossary/reference/CONTRIBUTE.md");
  assert.equal(new URL(links.search).searchParams.get("q"), '"g00124"');
  const issue = new URL(links.issue);
  assert.equal(issue.origin + issue.pathname, repo + "/issues/new");
  assert.match(issue.searchParams.get("title"), /g00124.*pt-BR/);
  const body = issue.searchParams.get("body");
  for (const url of [links.source, links.search]) assert(body.includes(url));
  assert(!body.includes(links.privateReport));
  assert(body.includes(repo + "/pulls?q=%22g00124%22"));
  assert.match(body, /primary source/);
  assert.doesNotMatch(body, /unrelated search/);
});

test("GitHub paths respect part boundaries and reject malformed identifiers", () => {
  for (const [id, line] of [["g00250", "g00001/pt-BR.json#L251"], ["g00251", "g00251/pt-BR.json#L2"]]) {
    assert(contributionLinks({ ...scope, id }).source.endsWith(line));
  }
  for (const change of [
    { id: "g00000" }, { id: "g00001&body=other" }, { commit: "main" },
    { locale: "../" }, { locale: "ar?text" }, { partSize: 0 }, { partSize: 1.2 },
  ]) assert.throws(() => contributionLinks({ ...scope, ...change }));
});

test("review batches stay in one topic and language and can resume after an ID", () => {
  const rows = sample("ja-JP", "names");
  assert.equal(rows.length, 5);
  for (const row of rows) {
    assert.equal(row.locale, "ja-JP");
    assert.equal(row.topic, "names");
    assert(!Object.hasOwn(row, "english"));
  }
  assert.deepEqual(sample("ja-JP", "names", 2, rows[1].id), rows.slice(2, 4));
  assert.throws(() => sample("ja-JP", "missing"), /topic/);
  assert.throws(() => sample("xx", "names"), /locale/);
  for (const limit of [0, 11, 1.5]) assert.throws(() => sample("ja-JP", "names", limit));
  for (const id of ["../", "g00000", "g99999"]) {
    assert.throws(() => sample("ja-JP", "names", 1, id), /ID/);
  }
});

test("the checked-in ledger is valid even when no one has recorded a review", () => {
  assert(Array.isArray(loadReviews()));
  assert.deepEqual(loadReviews([]), []);
});

test("the shared reader resolves only known concepts, language files and topic indexes", () => {
  const entry = reader();
  assert.equal(entry("g00001", "index").topic, "wallets");
  assert.equal(entry("g00001", "en-US").term, "wallet");
  assert.throws(() => entry("g00001", "../manifest"), /locale/);
  assert.throws(() => entry("g00000", "index"), /ID/);
});

// Synthetic records exercise the format only. The test never contacts GitHub.
const record = {
  id: scope.id, locale: scope.locale, kind: "community", revision: reviewRevision(scope.locale, scope.id),
  pr: repo + "/pull/123", author: "writer", reviewer: "reader", maintainer: "curator",
};

test("a review applies only to its ID, topic, language, English text and local text", () => {
  const protocol = { ...record, kind: "protocol" };
  assert.deepEqual(loadReviews([record, protocol]), [record, protocol]);
  for (const change of [{ id: "g00125" }, { locale: "de-DE" }, { revision: "0".repeat(64) }]) {
    assert.deepEqual(loadReviews([{ ...record, ...change }]), []);
  }
  const digest = (changedFile) => reviewRevision(scope.locale, scope.id,
    (_, file) => file === "index" ? { topic: file === changedFile ? "wallets" : "names" } :
      { definition: file === changedFile ? "Changed" : "Original" });
  for (const file of ["index", "en-US", scope.locale]) assert.notEqual(digest(file), digest());
  assert.equal(digest("fr-FR"), digest());
});

test("reject duplicate, self-awarded, ambiguous and off-repository reviews", () => {
  assert.throws(() => loadReviews([record, record]), /Duplicate/);
  for (const change of [
    { author: "Reader" }, { reviewer: "CURATOR" }, { maintainer: "writer" }, { reviewer: "agent[bot]" },
    { kind: "ai" }, { locale: "../" }, { id: "g00000" }, { status: "complete" },
    { revision: "short" }, { pr: repo + "/pull/0" }, { pr: repo + "/issues/123" },
    { pr: repo + "/pull/123?other" }, { pr: "https://example.org/pull/123" },
  ]) assert.throws(() => loadReviews([{ ...record, ...change }]));
});
