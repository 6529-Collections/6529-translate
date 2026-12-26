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

test("English terms and topic codes use English casing independently of Turkish terms", () => {
  const locale = "tr-TR";
  const ids = (rows) => rows.map(({ id }) => id);
  const englishIds = ids([...search("en-US", "identity")].filter(({ english }) =>
    english.toLocaleLowerCase("en-US").includes("identity")));
  assert(englishIds.length > 0);
  for (const query of ["identity", "Identity", "IDENTITY"]) {
    const result = [...search(locale, query)];
    assert.deepEqual(ids(result.filter(({ english }) =>
      english.toLocaleLowerCase("en-US").includes("identity"))), englishIds);
  }
  const topicIds = (query) => ids([...search(locale, query)].filter(({ topic }) => topic === "finality"));
  assert(topicIds("finality").length > 0);
  assert.deepEqual(topicIds("FINALITY"), topicIds("finality"));

  const localizedIds = (query, part) => ids([...search(locale, query)].filter(({ term }) =>
    term.toLocaleLowerCase(locale).includes(part)));
  assert(localizedIds("kimlik", "kimlik").length > 0);
  assert.deepEqual(localizedIds("KİMLİK", "kimlik"), localizedIds("kimlik", "kimlik"));
  const dotless = search(locale, "g00084").next().value;
  assert(dotless.term.toLocaleLowerCase(locale).includes("saklamalı"));
  assert(localizedIds("SAKLAMALI", "saklamalı").includes(dotless.id));
  assert(!localizedIds("saklamali", "saklamalı").includes(dotless.id));
});
