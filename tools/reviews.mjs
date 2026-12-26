import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { revision } from "./catalog.mjs";
import { manifest } from "./reference.mjs";

export { contributionLinks } from "../site/contribute.mjs";

const root = new URL("../glossary/reference/", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const { source, locales, count, partSize } = manifest();
const concept = (n) => "g" + String(n).padStart(5, "0");

function checkId(id) {
  assert(typeof id === "string" && /^g\d{5}$/.test(id) && id > concept(0) && id <= concept(count),
    "Unknown concept ID");
}

function checkLocale(locale) {
  assert(locales.includes(locale), "Unknown locale");
}

// Keep just the most recent part of each file in memory.
export function reader() {
  const cache = new Map();
  return (id, file) => {
    checkId(id);
    if (file !== "index") checkLocale(file);
    const n = Number(id.slice(1));
    const part = concept(1 + Math.floor((n - 1) / partSize) * partSize);
    if (cache.get(file)?.part !== part) {
      const data = JSON.parse(read(`entries/${part}/${file}.json`));
      cache.set(file, { part, data });
    }
    const entry = cache.get(file).data[id];
    assert(entry, "Missing " + id + " in " + file);
    return entry;
  };
}

export function reviewRevision(locale, id, entry = reader()) {
  checkLocale(locale);
  checkId(id);
  return revision([id, locale, entry(id, "index").topic, entry(id, source), entry(id, locale)]);
}

function ledger() {
  const text = read("reviews.json");
  const records = JSON.parse(text);
  assert(text === JSON.stringify(records, null, 2) + "\n", "Use canonical JSON without duplicate keys");
  return records;
}

// The maintainer verifies the merged PR, reviewer and scope. The build checks
// the record's shape and suppresses it when either version of the entry changes.
export function loadReviews(records = ledger()) {
  assert(Array.isArray(records), "Expected a list of reviews");
  const entry = reader();
  const seen = new Set();
  return records.filter((record) => {
    assert.deepEqual(Object.keys(record).sort(),
      ["author", "id", "kind", "locale", "maintainer", "pr", "reviewer", "revision"]);
    const { id, locale, kind, pr, author, reviewer, maintainer } = record;
    assert(["community", "protocol"].includes(kind), "Unknown review kind");
    assert.match(pr, /^https:\/\/github\.com\/6529-Collections\/6529-translate\/pull\/[1-9]\d*$/);
    assert.match(record.revision, /^[a-f0-9]{64}$/);
    const people = [author, reviewer, maintainer];
    for (const login of people) {
      assert.match(login, /^(?=.{1,39}$)[a-z0-9]+(?:-[a-z0-9]+)*$/i);
    }
    assert.equal(new Set(people.map((name) => name.toLowerCase())).size, people.length,
      "The author, reviewer and recording maintainer must be different people");
    const current = reviewRevision(locale, id, entry);
    const key = [id, locale, kind].join("/");
    assert(!seen.has(key), "Duplicate review for " + key);
    seen.add(key);
    return record.revision === current;
  });
}

// Show only the chosen language on the first pass, with no English hints.
export function sample(locale, topic, limit = 5, after) {
  checkLocale(locale);
  assert(Object.hasOwn(JSON.parse(read("topics.json")), topic), "Unknown topic");
  assert(Number.isInteger(limit) && limit >= 1 && limit <= 10, "Choose 1 to 10 entries");
  if (after !== undefined) checkId(after);
  const entry = reader();
  const rows = [];
  for (let i = after ? Number(after.slice(1)) + 1 : 1; i <= count && rows.length < limit; i++) {
    const id = concept(i);
    if (entry(id, "index").topic === topic) rows.push({ id, locale, topic, ...entry(id, locale) });
  }
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (command === "--check" && !args.length) {
      const records = ledger();
      const current = loadReviews(records).length;
      console.log(JSON.stringify({ current, stale: records.length - current }));
    } else if (command === "--revision" && args.length === 2) {
      console.log(reviewRevision(...args));
    } else if (command === "--sample" && args.length >= 2 && args.length <= 4) {
      const [locale, topic, limit, after] = args;
      for (const row of sample(locale, topic, limit === undefined ? 5 : Number(limit), after)) {
        console.log(JSON.stringify(row));
      }
    } else {
      throw new Error("Usage: node tools/reviews.mjs --check | --revision LOCALE ID | --sample LOCALE TOPIC [1-10 [AFTER_ID]]");
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
