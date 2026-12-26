import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { revision } from "../tools/catalog.mjs";
import { extendReference, parseBatch } from "../tools/extend-reference.mjs";
import { manifest } from "../tools/reference.mjs";

const ref = "glossary/reference/";
const { locales } = manifest();
const source = {
  url: "https://example.org/reference#item", title: "A guide", section: "Item",
  date: "2026-01-01", digest: "a".repeat(64),
};

function entry(term) {
  return {
    topic: "art", source: { ...source },
    locales: Object.fromEntries(locales.map((tag) => [tag, {
      example: tag === "ar" ? "٢ + ٢" : "2 + 2",
      term, distinction: "Separate use", definition: tag + " text",
    }])),
  };
}

function fixture(t, count = 1) {
  const root = mkdtempSync(join(tmpdir(), "extend-reference-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const read = (path) => readFileSync(join(root, path), "utf8");
  const json = (path) => JSON.parse(read(path));
  const write = (path, data) => writeFileSync(join(root, path), data);
  const pretty = (path, data) => write(path, JSON.stringify(data, null, 2) + "\n");
  const folder = ref + "entries/g00001/";
  mkdirSync(join(root, folder), { recursive: true });
  mkdirSync(join(root, "site"));
  pretty(ref + "manifest.json", { ...manifest(), count });
  pretty(ref + "topics.json", { art: { title: "Art" } });
  write(ref + "sources.json", '{\n  "g00001": {"status":"hold"}\n}\n');
  pretty("site/product-terms.json", [
    { term: "Old", id: "g00001" }, { term: "New", aliases: ["Another"], keys: ["catalog:key"] },
  ]);
  pretty("site/protocol-links.json", { other: ["g00001"] });
  pretty("site/nft-topics.json", { "nft-assets": { title: "Assets", ids: ["g00001"] } });
  for (const key of ["index", ...locales]) {
    const rows = Array.from({ length: count }, (_, i) => {
      const id = "g" + String(i + 1).padStart(5, "0");
      const data = key === "index" ? { topic: "art" } :
        { term: "Old " + id, definition: key + " old", example: "Old", distinction: "Prior" };
      return '  "' + id + '": ' + JSON.stringify(data);
    });
    write(folder + key + ".json", "{\n" + rows.join(",\n") + "\n}\n");
  }
  const run = (entries, options) => extendReference({ base: count, entries }, { root, ...options });
  return { root, read, json, write, run, folder };
}

test("a dry run predicts a cross-part append and a second batch fills the last part", (t) => {
  const { root, read, json, run, folder } = fixture(t, 249);
  const entries = [{ ...entry("New (6529)"), product: "New", nft: "nft-assets" }, entry("Another item")];
  const before = read(folder + "en-US.json");
  const dry = run(entries);
  assert.deepEqual(dry, { write: false, first: "g00250", last: "g00251", count: 251,
    locales: locales.length, files: 2 * (locales.length + 1) + 5 });
  assert.equal(read(folder + "en-US.json"), before);
  assert.equal(json(ref + "manifest.json").count, 249);
  assert.deepEqual(readdirSync(join(root, ref + "entries")), ["g00001"]);
  assert.deepEqual(run(entries, { write: true }), { ...dry, write: true });
  assert.throws(() => run(entries, { write: true }), /Stale base/);

  const next = ref + "entries/g00251/";
  assert.equal(json(ref + "manifest.json").count, 251);
  assert(read(folder + "en-US.json").startsWith(before.slice(0, -3) + ",\n"));
  const english = json(folder + "en-US.json").g00250;
  assert.deepEqual(Object.keys(english), ["term", "definition", "example", "distinction"]);
  assert.deepEqual(json(ref + "sources.json").g00250, { status: "support", ...source, revision: revision(english) });
  assert.deepEqual(json(ref + "sources.json").g00001, { status: "hold" });
  assert.deepEqual(json("site/product-terms.json"), [
    { term: "Old", id: "g00001" }, { term: "New", id: "g00250", aliases: ["Another"], keys: ["catalog:key"] },
  ]);
  assert.deepEqual(json("site/protocol-links.json"), { other: ["g00001"], 6529: ["g00250"] });
  assert.deepEqual(json("site/nft-topics.json")["nft-assets"].ids, ["g00001", "g00250"]);
  assert.deepEqual(json(next + "index.json"), { g00251: { topic: "art" } });
  for (const tag of locales) {
    assert.deepEqual(json(folder + tag + ".json").g00250, entries[0].locales[tag]);
    assert.deepEqual(json(next + tag + ".json"), { g00251: entries[1].locales[tag] });
  }

  const complete = read(folder + "en-US.json");
  extendReference({ base: 251, entries: [entry("Third item")] }, { root, write: true });
  assert.equal(read(folder + "en-US.json"), complete);
  assert.deepEqual(Object.keys(json(next + "index.json")), ["g00251", "g00252"]);
  assert.equal(json(ref + "manifest.json").count, 252);
});

test("product synonyms reuse one concept and one protocol link", (t) => {
  const { root, json, run } = fixture(t);
  const file = "site/product-terms.json";
  writeFileSync(join(root, file),
    JSON.stringify([...json(file), { term: "Alias", keys: ["catalog:other"] }], null, 2) + "\n");
  run([{ ...entry("Brand"), product: "New", productAliases: ["Alias"] }], { write: true });
  assert.deepEqual(json(file).slice(1).map((x) => x.id), ["g00002", "g00002"]);
  assert.deepEqual(json("site/protocol-links.json")["6529"], ["g00002"]);
});

test("reject a bad final entry without changing the first entry or any links", (t) => {
  const { run, read, folder } = fixture(t);
  const before = read(folder + "en-US.json");
  const first = { ...entry("New"), product: "New" };
  for (const [change, expected] of [
    [(x) => { delete x.locales["en-GB"]; }, /missing en-GB/],
    [(x) => { x.locales.other = {}; }, /unexpected other/],
    [(x) => { x.locales.ar.example = "٢"; }, /numbers/],
    [(x) => { x.locales.ar.definition = x.locales["en-US"].definition; }, /untranslated/],
    [(x) => { x.locales.ar.term = "<b>"; }, /ar term/],
    [(x) => { x.locales["en-US"].term = " ＮＥＷ "; }, /duplicate English/],
    [(x) => { x.locales["en-US"].term = "old G00001"; }, /duplicate English/],
    [(x) => { x.id = "g00001"; }, /unexpected id/],
    [(x) => { x.topic = "constructor"; }, /unknown topic/],
    [(x) => { x.product = "new"; }, /unknown product/],
    [(x) => { x.product = "New"; }, /already linked/],
    [(x) => { x.product = "Old"; }, /already linked/],
    [(x) => { x.productAliases = ["New"]; }, /expected product and alias list/],
    [(x) => { x.nft = "art"; }, /unknown NFT/],
    [(x) => { x.source.date = "2026-02-30"; }, /date/],
    [(x) => { x.source.url = "http://example.org"; }, /URL/],
    [(x) => { x.source.url = "https://name@example.org"; }, /credentials/],
    [(x) => { x.source.digest = "x".repeat(64); }, /digest/],
    [(x) => { x.source.revision = "123"; }, /unexpected revision/],
  ]) {
    const last = entry("Second");
    change(last);
    assert.throws(() => run([first, last], { write: true }), expected);
  }
  assert.equal(read(folder + "en-US.json"), before);
  assert(!read("site/protocol-links.json").includes("6529"));
});

test("a mismatched partial part stops the entire append", (t) => {
  const { run, read, write, folder } = fixture(t);
  const path = folder + "en-US.json";
  const before = read(path);
  write(folder + "zu-ZA.json", before.replace("g00001", "g00002"));
  assert.throws(() => run([entry("New")], { write: true }), /Check existing IDs/);
  assert.equal(read(path), before);
});

test("batch parsing rejects duplicate fields while preserving punctuation", () => {
  const batch = { base: 15000, entries: [entry('He said: "look: here"')] };
  assert.deepEqual(parseBatch(JSON.stringify(batch)), batch);
  assert.throws(() => parseBatch('{"entries":[],"\\u0065ntries":[]}'), /Duplicate JSON key/);
});
