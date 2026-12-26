import assert from "node:assert/strict";
import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { revision } from "./catalog.mjs";
import { manifest, validateEntry } from "./reference.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const base = "glossary/reference/";
const concept = (n) => "g" + String(n).padStart(5, "0");
const label = (term) => term.normalize("NFKC").toLowerCase().trim();
const pretty = (obj) => JSON.stringify(obj, null, 2) + "\n";
const lines = (rows) => !Object.keys(rows).length ? "{}\n" : "{\n" + Object.entries(rows)
  .map(([id, value]) => '  "' + id + '": ' + JSON.stringify(value))
  .join(",\n") + "\n}\n";

function fields(value, required, at, optional = []) {
  assert(value && typeof value === "object" && !Array.isArray(value), at);
  for (const key of required) assert(Object.hasOwn(value, key), at + " missing " + key);
  for (const key of Object.keys(value)) {
    assert(required.includes(key) || optional.includes(key), at + " unexpected " + key);
  }
}

export function parseBatch(text) {
  // JSON.parse silently keeps only the last value of a repeated key.
  // Count object members before and after parsing, ignoring colons inside strings.
  let members = 0;
  const data = JSON.parse(text, (_, value) => {
    if (value && typeof value === "object" && !Array.isArray(value)) members += Object.keys(value).length;
    return value;
  });
  const syntax = text.replace(/"(?:[^"\\]|\\.)*"/gu, "");
  assert.equal(members, syntax.split(":").length - 1, "Duplicate JSON key");
  return data;
}

function evidence(source, english, id) {
  fields(source, ["url", "title", "section", "date", "digest"], id + " source");
  for (const [key, value] of Object.entries(source)) {
    assert(typeof value === "string" && value.trim() && !/[\u0000-\u001f\u007f\u202a-\u202e\ufffd<>]/u.test(value),
      id + " source " + key);
  }
  const { url, title, section, date, digest } = source;
  assert(/^https:\/\/[^\s\\]+$/u.test(url) && URL.canParse(url), id + " source URL");
  const link = new URL(url);
  assert(!link.username && !link.password, id + " source URL credentials");
  assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date, id + " source date");
  assert.match(digest, /^[a-f0-9]{64}$/, id + " source digest");
  return { status: "support", url, title, section, date, digest, revision: revision(english) };
}

function ordered(value, english, at) {
  validateEntry(value, english, at);
  const { term, definition, example, distinction } = value;
  return { term, definition, example, distinction };
}

// Stage beside each destination before replacing any file. Publish the
// manifest last so an interrupted import cannot advertise missing entries.
function save(changes, directories) {
  const staged = new Map();
  try {
    for (const folder of directories) mkdirSync(folder);
    for (const [path, { after }] of changes) {
      const temp = path + "." + randomUUID() + ".tmp";
      writeFileSync(temp, after, { flag: "wx" });
      staged.set(path, temp);
    }
    for (const [path, { before }] of changes) {
      const stat = lstatSync(path, { throwIfNoEntry: false });
      assert(before === undefined ? !stat : stat?.isFile() && readFileSync(path, "utf8") === before,
        "Destination changed during import: " + path);
    }
    for (const [path, temp] of staged) {
      renameSync(temp, path);
      staged.delete(path);
    }
  } finally {
    for (const temp of staged.values()) unlinkSync(temp);
  }
}

export function extendReference(batch, { root = repo, write = false } = {}) {
  fields(batch, ["base", "entries"], "Batch");
  assert(Number.isSafeInteger(batch.base) && batch.base > 0, "Invalid base");
  const { entries } = batch;
  assert(Array.isArray(entries) && entries.length > 0, "Expected a nonempty entries array");
  const count = batch.base + entries.length;
  assert(count <= 99999, "Concept exceeds the five-digit ID format");

  const changes = new Map();
  const directories = [];
  const read = (path) => readFileSync(join(root, path), "utf8");
  const json = (path) => JSON.parse(read(path));
  const update = (path, before, after) => {
    if (before !== after) changes.set(join(root, path), { before, after });
  };
  const metadata = new Map();
  const load = (path, serialize = pretty) => {
    const before = read(path);
    const data = JSON.parse(before);
    assert(before === serialize(data), "Check existing format in " + path);
    metadata.set(path, { before, data, serialize });
    return data;
  };
  const config = load(base + "manifest.json");
  assert.equal(config.count, batch.base, "Stale base. Check the current manifest count");
  assert.deepEqual(config, { ...manifest(), count: batch.base }, "Unexpected reference manifest");
  const { partSize, locales, source } = config;
  const topics = json(base + "topics.json");
  const names = new Set();
  for (let first = 1; first <= batch.base; first += partSize) {
    const existing = json(base + "entries/" + concept(first) + "/" + source + ".json");
    for (const { term } of Object.values(existing)) names.add(label(term));
  }
  assert.equal(names.size, batch.base, "Check existing English names and IDs");

  const sources = load(base + "sources.json", lines);
  const products = load("site/product-terms.json");
  const protocols = load("site/protocol-links.json");
  const nftTopics = load("site/nft-topics.json");
  const parts = new Map();
  for (const [offset, item] of entries.entries()) {
    const n = batch.base + offset + 1;
    const id = concept(n);
    fields(item, ["topic", "source", "locales"], id, ["product", "productAliases", "nft"]);
    assert(typeof item.topic === "string" && Object.hasOwn(topics, item.topic), id + " unknown topic");
    fields(item.locales, locales, id + " locales");
    const english = ordered(item.locales[source], null, id + " " + source);
    assert(!names.has(label(english.term)), id + " duplicate English label");
    names.add(label(english.term));
    assert(!Object.hasOwn(sources, id), id + " already has a source");
    sources[id] = evidence(item.source, english, id);

    if (Object.hasOwn(item, "productAliases")) {
      assert(Object.hasOwn(item, "product") && Array.isArray(item.productAliases),
        id + " expected product and alias list");
    }
    if (Object.hasOwn(item, "product")) {
      for (const name of [item.product, ...(item.productAliases ?? [])]) {
        const index = products.findIndex(({ term }) => term === name);
        assert(index >= 0, id + " unknown product");
        const { term, ...rest } = products[index];
        assert(!Object.hasOwn(rest, "id"), id + " product already linked");
        products[index] = { term, id, ...rest };
      }
      (protocols["6529"] ??= []).push(id);
    }
    if (Object.hasOwn(item, "nft")) {
      assert(typeof item.nft === "string" && Object.hasOwn(nftTopics, item.nft), id + " unknown NFT topic");
      nftTopics[item.nft].ids.push(id);
    }

    const first = n - (n - 1) % partSize;
    if (!parts.has(first)) parts.set(first, { index: {}, ...Object.fromEntries(locales.map((l) => [l, {}])) });
    const part = parts.get(first);
    part.index[id] = { topic: item.topic };
    part[source][id] = english;
    for (const locale of locales) {
      if (locale === source) continue;
      const at = id + " " + locale;
      const translated = ordered(item.locales[locale], english, at);
      if (!locale.startsWith("en-")) {
        assert(translated.definition.trim() !== english.definition.trim(), at + " untranslated definition");
      }
      part[locale][id] = translated;
    }
  }

  for (const [first, files] of parts) {
    const folder = base + "entries/" + concept(first) + "/";
    const target = join(root, folder);
    const fresh = first > batch.base;
    const stat = lstatSync(target, { throwIfNoEntry: false });
    assert(fresh ? !stat : stat?.isDirectory(), "Unexpected destination " + folder);
    if (fresh) directories.push(target);
    for (const [key, additions] of Object.entries(files)) {
      const path = folder + key + ".json";
      const before = fresh ? undefined : read(path);
      const rows = fresh ? {} : JSON.parse(before);
      if (!fresh) {
        const expected = Array.from({ length: batch.base - first + 1 }, (_, i) => concept(first + i));
        assert.deepEqual(Object.keys(rows), expected, "Check existing IDs in " + path);
        assert(before === lines(rows), "Check existing format in " + path);
      }
      update(path, before, lines({ ...rows, ...additions }));
    }
  }
  for (const [path, { before, data, serialize }] of metadata) {
    if (data !== config) update(path, before, serialize(data));
  }
  const path = base + "manifest.json";
  update(path, metadata.get(path).before, pretty({ ...config, count }));
  if (write) save(changes, directories);
  return { write, first: concept(batch.base + 1), last: concept(count), count,
    locales: locales.length, files: changes.size };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, flag, ...extra] = process.argv.slice(2);
  if (!file || file.startsWith("--") || (flag !== undefined && flag !== "--write") || extra.length) {
    console.error("Usage: node tools/extend-reference.mjs <file> [--write]");
    process.exitCode = 2;
  } else {
    const batch = parseBatch(readFileSync(file, "utf8"));
    console.log(JSON.stringify(extendReference(batch, { write: flag === "--write" })));
  }
}
