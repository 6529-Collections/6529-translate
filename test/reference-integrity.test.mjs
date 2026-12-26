import assert from "node:assert/strict";
import { test } from "node:test";
import { revision } from "../tools/catalog.mjs";
import { changedFields, duplicates, pendingReviews, queue, reviewPlan } from "../tools/reference-integrity.mjs";
import { manifest } from "../tools/reference.mjs";
import { reviewRevision } from "../tools/reviews.mjs";

test("the checked-in English edition accounts for every field and every pending locale", () => {
  const { source, pairs, pending } = reviewPlan();
  const { locales } = manifest();
  assert.equal(source, "en-US");
  for (const group of pending) {
    assert(group.fields.length && group.locales.length);
    assert(group.locales.every((locale) => locales.includes(locale) && locale !== source));
    assert.equal(new Set(group.locales).size, group.locales.length);
  }
  assert.equal(pairs, pending.reduce((n, group) => n + group.locales.length, 0));
});

test("collisions are grouped by stable pair, including across topics and input order", () => {
  const entries = {
    g00002: { term: "ﬁle_name", definition: "This is an example.", topic: "a" },
    g00001: { term: "File name", definition: "This is an example!", topic: "b" },
    g00003: { term: "name file", definition: "Other." },
    g00004: { term: "file version 2", definition: "Another." },
    g00005: { term: "file version 3", definition: "Unrelated." },
  };
  const report = duplicates(entries);
  assert.deepEqual(report, duplicates(Object.fromEntries(Object.entries(entries).reverse())));
  assert.deepEqual(report.counts, {
    concepts: 5, sameName: 1, sameDefinition: 1, similarDefinition: 0, wordOrder: 2, pairs: 3,
  });
  assert.deepEqual(report.pairs[0].ids, ["g00001", "g00002"]);
  assert.deepEqual(report.pairs[0].reasons, ["sameName", "sameDefinition"]);
});

test("similarity includes the Dice threshold and excludes short passages and repeated filler", () => {
  const entries = {
    g00001: { term: "Alpha", definition: "a b c d e f g h i j k" },
    g00002: { term: "Beta", definition: "a b c d e f g h x y z" },
    g00003: { term: "Gamma", definition: "a b c d e f g" },
    g00004: { term: "Delta", definition: "a b c d e f g l m n o" },
    g00005: { term: "Epsilon", definition: "a b c d e a b c d e a b c d e" },
  };
  const { pairs } = duplicates(entries);
  assert.equal(pairs.length, 1);
  assert.deepEqual(pairs[0].ids, ["g00001", "g00002"]);
  assert.equal(pairs[0].dice, 0.7);
  assert.deepEqual(pairs[0].reasons, ["similarDefinition"]);
});

const source = { term: "Deadline", definition: "An end.", example: "Before noon.", distinction: "Exclusive." };
const baseline = { count: 1, digest: revision([["g00001", ...Object.values(source).map(revision)]]) };
const edit = { ...source, example: "After noon." };
const original = { g00001: { example: revision(source.example) } };

test("a word change with identical numbers needs tracking even if another field is already tracked", () => {
  const changes = (entry, record) => changedFields({ g00001: entry }, record, baseline);
  assert.equal(changes(source, {}).size, 0);
  assert.throws(() => changes(edit, {}), /Untracked/);
  assert.deepEqual(changes(edit, original).get("g00001"), ["example"]);
  assert.throws(() => changes({ ...edit, term: "Start" }, original), /Untracked/);
  assert.throws(() => changes(edit, { g00001: { example: revision(edit.example) } }), /Untracked/);
  assert.throws(() => changes(edit, { g00002: original.g00001 }), /g00002/);
  assert.deepEqual(changes(source, original).get("g00001"), ["example"]);
  const added = changedFields({ g00001: source, g00002: edit }, {}, baseline);
  assert.deepEqual(added.get("g00002"), Object.keys(source));
});

test("only current, scoped evidence closes a pair, including UK English", () => {
  const changes = changedFields({ g00001: edit }, original, baseline);
  const current = (locale, id) => revision([id, locale, edit]);
  const check = {
    id: "g00001", locale: "en-GB", method: "dual-model",
    revision: current("en-GB", "g00001"), pr: "https://github.com/6529-Collections/6529-translate/pull/1",
  };
  const plan = (checks, reviews = []) => pendingReviews(changes, ["en-GB", "de-DE"], checks, current, reviews);
  const both = [{ id: "g00001", fields: ["example"], locales: ["en-GB", "de-DE"] }];
  assert.deepEqual(plan([]), both);
  assert.deepEqual(plan([{ ...check, revision: revision(source) }]), both);
  assert.deepEqual(plan([{ ...check, locale: "de-DE" }]), both);
  assert.deepEqual(plan([check])[0].locales, ["de-DE"]);
  assert.deepEqual(plan([check], [{ id: "g00001", locale: "de-DE" }]), []);
  assert.throws(() => plan([check, check]), /Duplicate/);
  for (const invalid of [
    { locale: "en-US" }, { id: "g00002" }, { method: "unverified" }, { revision: "pending" },
    { pr: "https://github.com/6529-Collections/6529-translate" },
  ]) assert.throws(() => plan([{ ...check, ...invalid }]));
});

test("the queue carries whole entries tied to both texts, topic, ID and language", () => {
  const pending = [{ id: "g00001", fields: ["example"], locales: ["en-GB", "de-DE"] }];
  const rows = [...queue({ source: "en-US", pending })];
  assert.equal(rows.length, 2);
  for (const { id, locale, topic, source, target, revision: hash } of rows) {
    assert.equal(hash, reviewRevision(locale, id));
    assert.equal(hash, revision([id, locale, topic, source, target]));
    assert.notEqual(hash, revision([id, locale, topic, source, { ...target, term: "Edited." }]));
    assert.notEqual(hash, revision([id, locale, topic, { ...source, example: "Edited." }, target]));
  }
});
