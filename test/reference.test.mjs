import assert from "node:assert/strict";
import { test } from "node:test";
import { manifest, search, validate, validateEntry } from "../tools/reference.mjs";

test("the reference covers every declared concept in every declared locale", () => {
  const { count, locales } = manifest();
  assert(count >= 2500);
  assert(locales.length >= 74);
  assert.deepEqual(validate(), {
    concepts: count,
    locales: locales.length,
    entries: locales.length * count,
  });
});

test("each field retains quantities, including repeated and localized digits", () => {
  const source = {
    term: "Test",
    definition: "A group of 1000 units.",
    example: "Combine 2 with 2.",
    distinction: "Compare with 3.",
  };
  const ok = { ...source, example: "اجمع ٢ و٢." };
  validateEntry(ok, source, "test");
  for (const change of [
    { term: "" }, { example: "One 2." }, { definition: "100 units." },
    { distinction: "3 and 3" }, { extra: 0 }, { example: "\u202e2 and 2" },
    { term: "<script>" }, { term: 12 }, { definition: "  " },
    { example: "2 and 3", distinction: "2" },
  ]) {
    assert.throws(() => validateEntry({ ...ok, ...change }, source, "test"), /test/);
  }
});

test("direct entry validation reads the current source on every call", () => {
  const source = {
    term: "Test",
    definition: "A group of 1000 units.",
    example: "Combine 2 with 2.",
    distinction: "Compare with 3.",
  };
  const value = { ...source };
  validateEntry(value, source, "initial");
  validateEntry({ distinction: value.distinction, example: value.example,
    definition: value.definition, term: value.term }, source, "reordered");
  const { term, ...missing } = value;
  assert.throws(() => validateEntry({ ...missing, extra: term }, source, "wrong keys"), /wrong keys/);
  source.definition = "A group of 2000 units.";
  assert.throws(() => validateEntry(value, source, "changed"), /changed definition numbers/);
  value.definition = source.definition;
  validateEntry(value, source, "updated");
});

test("find a stable ID using either label or a subject", () => {
  const byId = [...search("de-DE", "g00001")];
  assert.equal(byId.length, 1);
  const entry = byId[0];
  assert.equal(entry.english, "wallet");
  assert.equal(entry.topic, "wallets");
  for (const query of ["WALLET", entry.term, entry.topic]) {
    assert.deepEqual(search("de-DE", query).next().value, entry);
  }
  assert.equal(search("en-US", "g00001").next().value.term, entry.english);
  assert.throws(() => [...search("../", "wallet")], /Unknown locale/);
  assert.throws(() => [...search("de-DE", " ")], /Supply/);
});
