import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const root = new URL("../catalogs/header-search/", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8").replaceAll("\r\n", "\n");
const parse = (name) => JSON.parse(read(name));

export function revision(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function tokens(value) {
  return [...value.matchAll(/\{[A-Za-z][A-Za-z0-9_]*\}/g)].map(([v]) => v).sort();
}

export function checkStrings(source, locale, entries, inherit = false) {
  assert.ok(entries && typeof entries === "object" && !Array.isArray(entries), locale);
  if (!inherit) assert.deepEqual(Object.keys(entries).sort(), Object.keys(source).sort(), locale);
  for (const [id, value] of Object.entries(entries)) {
    const where = locale + " " + id;
    assert.ok(Object.hasOwn(source, id), "Unknown key " + where);
    assert.equal(typeof value, "string", where);
    assert.ok(value.trim() && value.trim() === value, "Empty or padded " + where);
    assert.doesNotMatch(value, /[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u, where);
    assert.doesNotMatch(value.replaceAll(/\{[A-Za-z][A-Za-z0-9_]*\}/g, ""), /[{}]/, where);
    assert.deepEqual(tokens(value), tokens(source[id]), "Placeholder mismatch " + where);
  }
  const merged = { ...source, ...entries };
  const lower = (s) => s.normalize("NFC").toLocaleLowerCase(locale);
  assert.ok(lower(merged["headerSearch.clear"]).includes(lower(merged["headerSearch.clearShort"])),
    "Visible Clear label missing from accessible name in " + locale);
}

export function reviewStatus(entry, sourceRevision, data) {
  if (entry.status !== "ai-reviewed") return entry.status;
  return entry.reviewRevision === revision([sourceRevision, data])
    ? "ai-reviewed"
    : "changed since review";
}

export function checkCatalog() {
  const context = parse("context.json");
  const meta = parse("manifest.json");
  const source = parse("en-US.json");
  assert.ok(Object.keys(source).length > 0);
  for (const [key, value] of Object.entries(source)) {
    assert.ok(key.startsWith(context.prefix), key);
    for (const token of tokens(value)) assert.ok(Object.hasOwn(context.parameters, token.slice(1,-1)), token);
    if (key.endsWith(".one") || key.endsWith(".other")) {
      const base = key.slice(0, key.lastIndexOf("."));
      assert.ok(Object.hasOwn(source, base + ".one") && Object.hasOwn(source, base + ".other"), base);
    }
  }
  assert.equal(meta.source, "en-US");
  assert.equal(meta.locales["en-US"].status, "source");
  assert.equal(meta.sourceRevision, revision([source, context]), "Source or context changed. Refresh the translation review.");
  assert.deepEqual(readdirSync(root).sort(), ["context.json", "manifest.json", ...Object.keys(meta.locales).map(loc => loc + ".json")].sort());
  const reviews = {};
  for (const [locale, entry] of Object.entries(meta.locales)) {
    assert.equal(Intl.getCanonicalLocales(locale)[0], locale);
    assert.ok(["source","inherited","draft","ai-reviewed","reviewed"].includes(entry.status), locale);
    if (entry.status === "source") assert.equal(locale, meta.source);
    if (entry.status === "inherited") assert.equal(locale, "en-GB");
    const file = locale + ".json";
    const data = parse(file);
    // Canonical formatting makes duplicate keys and ambiguous escapes visible.
    assert.equal(read(file), JSON.stringify(data, null, 2) + "\n", "Use one entry per line with two spaces and no duplicate keys in " + file);
    checkStrings(source, locale, data, entry.status === "inherited");
    if (entry.status === "ai-reviewed") {
      assert.match(entry.reviewRevision, /^[a-f0-9]{64}$/u);
    }
    reviews[locale] = reviewStatus(entry, meta.sourceRevision, data);
    if (entry.status === "reviewed") {
      assert.match(entry.review, /^https:\/\/github\.com\/6529-Collections\/6529-translate\/pull\/\d+$/);
      assert.equal(entry.reviewRevision, revision([meta.sourceRevision, data]));
    }
  }
  return { messages: Object.keys(source).length, locales: Object.keys(meta.locales).length, reviews };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(checkCatalog());
}
