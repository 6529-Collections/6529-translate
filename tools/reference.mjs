import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const base = new URL("../glossary/reference/", import.meta.url);
const read = (path) => readFileSync(new URL(path, base), "utf8");
const json = (path) => path === "manifest.json" || path === "topics.json"
  ? metadata(path)
  : JSON.parse(read(path));

function metadata(path) {
  const text = read(path);
  const value = JSON.parse(text);
  // Accept compact canonical JSON too: local test fixtures use it.
  const compact = JSON.stringify(value);
  assert(text === compact || text === compact + "\n" ||
    text === JSON.stringify(value, null, 2) + "\n",
    path + " must use canonical JSON without duplicate keys");
  return value;
}
const fields = ["term", "definition", "example", "distinction"];
const sortedFields = [...fields].sort();
const unsafe = /[\u0000-\u001F\u007F\u202A-\u202E\uFFFD<>]/u;
const number = /\p{Decimal_Number}/u;

// Treat decimal digits as numbers even if a locale uses its own glyphs.
function digit(ch) {
  const n = ch.codePointAt(0);
  let first = n;
  while (first > 0 && number.test(String.fromCodePoint(first - 1))) first--;
  return String((n - first) % 10);
}

function quantities(text) {
  return (text.match(/\p{Decimal_Number}+/gu) ?? [])
    .map((value) => Array.from(value, digit).join(""))
    .sort();
}

function checkEntry(value, source, at, sourceGroups) {
  assert(value && typeof value === "object" && !Array.isArray(value), at);
  const keys = Object.keys(value);
  if (keys.length !== fields.length || keys.some((key) => !fields.includes(key))) {
    assert.deepEqual(keys.sort(), sortedFields, at);
  }
  for (const field of fields) {
    const text = value[field];
    assert(typeof text === "string" && text.trim() && !unsafe.test(text), at + " " + field);
    if (source) {
      const expected = sourceGroups === undefined ? quantities(source[field]) : sourceGroups[field];
      const actual = quantities(text);
      // The arrays contain sorted strings. Compare them directly in the
      // common equal case, retaining the detailed assertion on differences.
      if (actual.length !== expected.length || actual.some((number, i) => number !== expected[i])) {
        assert.deepEqual(actual, expected, at + " " + field + " numbers");
      }
    }
  }
}

export function validateEntry(value, source, at) {
  checkEntry(value, source, at);
}

export function manifest() {
  const m = json("manifest.json");
  assert.equal(m.version, 1);
  assert.equal(m.source, "en-US");
  assert(m.locales.includes(m.source));
  assert.equal(new Set(m.locales).size, m.locales.length);
  assert(m.locales.every((l) => /^[a-z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(l)));
  assert(Number.isSafeInteger(m.count) && m.count > 0);
  assert.equal(m.partSize, 250);
  return m;
}

function* parts(m) {
  for (let i = 1; i <= m.count; i += m.partSize) {
    const keys = Array.from({ length: Math.min(m.partSize, m.count - i + 1) },
      (_, j) => "g" + String(i + j).padStart(5, "0"));
    yield { name: keys[0], keys };
  }
}

// Each physical line holds one complete entry, so Git can display a focused diff.
// Parse lines independently to catch duplicate IDs before JSON.parse hides them.
function records(path, keys) {
  const text = read(path);
  const body = text.trimEnd();
  assert(!/[^ \t\r\n]/.test(text.slice(body.length)), path);
  const rows = body.split(/\r?\n/);
  assert.equal(rows.shift(), "{", path);
  assert.equal(rows.pop(), "}", path);
  assert.equal(rows.length, keys.length, path);
  const result = Object.create(null);
  const isIndex = path.endsWith("/index.json");
  for (const [i, line] of rows.entries()) {
    const item = JSON.parse("{" + (i < rows.length - 1 ? line.slice(0, -1) : line) + "}");
    const key = keys[i];
    assert(Object.hasOwn(item, key), path + " expected " + key);
    const expected = "  " + JSON.stringify(key) + ": " + JSON.stringify(item[key]) +
      (i < rows.length - 1 ? "," : "");
    assert(line === expected, path + " " + key + " must occupy one canonical JSON line");
    // A topic code is a string, not a value that can merely coerce to one.
    if (isIndex) {
      const value = item[key];
      assert(value && typeof value === "object" && !Array.isArray(value) &&
        Object.keys(value).length === 1 && Object.hasOwn(value, "topic") &&
        typeof value.topic === "string", path + " " + key + " invalid topic index row");
    } else {
      const value = item[key];
      assert(value && typeof value === "object" && !Array.isArray(value),
        path + " " + key + " invalid entry row");
      assert.deepEqual(Object.keys(value), fields, path + " " + key + " field order");
    }
    result[key] = item[key];
  }
  return result;
}

function byName(a, b) {
  return a.localeCompare(b, "en");
}

export function validate(requestedLocale) {
  const m = manifest();
  if (requestedLocale !== undefined && !m.locales.includes(requestedLocale)) {
    throw new Error("Unknown locale");
  }
  const targetLocales = requestedLocale === undefined ? m.locales : [requestedLocale];
  const topics = json("topics.json");
  const names = new Set();
  const directories = readdirSync(new URL("entries/", base));
  assert.deepEqual(directories.sort(byName), Array.from(parts(m), (p) => p.name).sort(byName));
  for (const { name, keys } of parts(m)) {
    const folder = "entries/" + name + "/";
    const expected = ["index", ...m.locales].map((l) => l + ".json").sort(byName);
    assert.deepEqual(readdirSync(new URL(folder, base)).sort(byName), expected, name);
    const index = records(folder + "index.json", keys);
    const source = records(folder + m.source + ".json", keys);
    // The English fields are the same for every target locale in this part.
    // Compute their digit groups once, without caching mutable public inputs.
    const sourceGroups = Object.create(null);
    for (const id of keys) {
      validateEntry(source[id], null, id);
      sourceGroups[id] = Object.fromEntries(fields.map((field) => [field, quantities(source[id][field])]));
      const normalized = source[id].term.normalize("NFKC").toLowerCase().trim();
      assert(!names.has(normalized), id + " duplicate English label");
      names.add(normalized);
      assert(Object.hasOwn(topics, index[id].topic), id + " unknown topic");
    }
    for (const locale of targetLocales) {
      if (locale === m.source) continue;
      const rows = records(folder + locale + ".json", keys);
      for (const id of keys) {
        const at = id + " " + locale;
        checkEntry(rows[id], source[id], at, sourceGroups[id]);
        if (!locale.startsWith("en-")) {
          assert(rows[id].definition !== source[id].definition, at + " untranslated definition");
        }
      }
    }
  }
  if (requestedLocale !== undefined) {
    return { scope: "locale", locale: requestedLocale, source: m.source,
      checkedEntries: m.count, checkedSourceEntries: m.count };
  }
  return { concepts: m.count, locales: m.locales.length, entries: m.count * m.locales.length };
}

// Retrieve a known concept without scanning the text of every part.
export function lookup(locale, id) {
  const m = manifest();
  if (!m.locales.includes(locale)) throw new Error("Unknown locale");
  if (typeof id !== "string" || !/^g[0-9]{5,}$/iu.test(id)) throw new Error("Invalid concept ID");
  const key = id.toLowerCase();
  const n = Number(key.slice(1));
  if (!Number.isSafeInteger(n) || key !== "g" + String(n).padStart(5, "0")) {
    throw new Error("Invalid concept ID");
  }
  if (n < 1 || n > m.count) return undefined;
  const first = 1 + Math.floor((n - 1) / m.partSize) * m.partSize;
  const folder = "entries/g" + String(first).padStart(5, "0") + "/";
  const entries = json(folder + locale + ".json");
  const en = locale === m.source ? entries : json(folder + m.source + ".json");
  const index = json(folder + "index.json");
  assert(Object.hasOwn(entries, key) && Object.hasOwn(en, key) && Object.hasOwn(index, key),
    "Missing reference entry " + key);
  return { id: key, topic: index[key].topic, locale, english: en[key].term, ...entries[key] };
}

export function* search(locale, query) {
  const m = manifest();
  if (!m.locales.includes(locale)) throw new Error("Unknown locale");
  if (!query?.trim()) throw new Error("Supply an ID, topic or term");
  // English labels and the stable ID/topic codes must not use the target
  // locale's case rules (for example, Turkish I versus İ).
  const fold = (text, language) => text.normalize("NFKC").toLocaleLowerCase(language);
  const englishQuery = fold(query.trim(), m.source);
  const localQuery = fold(query.trim(), locale);
  for (const { name, keys } of parts(m)) {
    const folder = "entries/" + name + "/";
    const entries = json(folder + locale + ".json");
    const en = locale === m.source ? entries : json(folder + m.source + ".json");
    const index = json(folder + "index.json");
    for (const id of keys) {
      const { topic } = index[id];
      if (id === englishQuery || topic === englishQuery ||
          fold(en[id].term, m.source).includes(englishQuery) ||
          fold(entries[id].term, locale).includes(localQuery)) {
        yield { id, topic, locale, english: en[id].term, ...entries[id] };
      }
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [locale, ...words] = process.argv.slice(2);
  const usage = "Usage: node tools/reference.mjs <locale> <term, ID or topic> | --id <locale> <id> | --locales | --check [locale]";
  if (locale === "--check") {
    if (words.length > 1) throw new Error("Usage: --check [locale]");
    console.log(JSON.stringify(validate(words[0])));
  }
  else if (locale === "--locales") console.log(manifest().locales.join("\n"));
  else if (locale === "--id") {
    if (words.length !== 2) {
      console.error(usage);
      process.exitCode = 2;
    } else {
      try {
        const entry = lookup(words[0], words[1]);
        if (entry) console.log(JSON.stringify(entry));
        else process.exitCode = 1;
      } catch (error) {
        console.error(error.message);
        process.exitCode = 2;
      }
    }
  } else if (!locale || !words.length) {
    console.error(usage);
    process.exitCode = 2;
  } else {
    let count = 0;
    for (const entry of search(locale, words.join(" "))) {
      console.log(JSON.stringify(entry));
      count++;
    }
    if (!count) process.exitCode = 1;
  }
}
