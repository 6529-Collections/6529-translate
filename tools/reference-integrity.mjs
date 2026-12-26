import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { revision } from "./catalog.mjs";
import { manifest } from "./reference.mjs";
import { loadReviews, reader, reviewRevision } from "./reviews.mjs";

const base = new URL("../glossary/reference/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, base), "utf8"));
const fields = ["term", "definition", "example", "distinction"];

function english() {
  const { source, count, partSize } = manifest();
  const entries = Object.create(null);
  for (let i = 1; i <= count; i += partSize) {
    const folder = "g" + String(i).padStart(5, "0");
    Object.assign(entries, read("entries/" + folder + "/" + source + ".json"));
  }
  assert.equal(Object.keys(entries).length, count);
  return entries;
}

function words(text) {
  return text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

// Compare adjacent word pairs. Use sets so a repeated phrase counts only once.
function phrases(tokens) {
  return new Set(tokens.slice(1).map((word, i) => tokens[i] + " " + word));
}

// A match is a lead for a reader. Even an identical definition can be wrong
// under just one name, and two spellings can have different technical meanings.
export function duplicates(entries = english()) {
  const groups = new Map();
  const index = new Map();
  const pairs = [];
  const counts = { concepts: 0, sameName: 0, sameDefinition: 0, similarDefinition: 0, wordOrder: 0 };
  const frequency = new Map();
  const rows = Object.keys(entries).sort().map((id) => {
    const { term, definition } = entries[id];
    const tokens = words(term);
    const label = tokens.join("");
    const order = tokens.sort().join(" ");
    const text = words(definition);
    const normalized = text.join(" ");
    const grams = phrases(text);
    for (const gram of grams) frequency.set(gram, (frequency.get(gram) ?? 0) + 1);
    return { id, term, label, order, normalized, grams };
  });
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  for (const row of rows) {
    const { id, term, label, order, normalized, grams } = row;
    const candidates = new Set();
    for (const key of ["name:" + label, "order:" + order, "definition:" + normalized]) {
      const group = groups.get(key) ?? [];
      for (const other of group) candidates.add(other);
      group.push(row);
      groups.set(key, group);
    }

    // For Dice >= 0.70 the intersection must cover at least half of each
    // set. Index a prefix in a shared sort order to avoid all-pairs search.
    if (grams.size >= 8) {
      const prefix = [...grams]
        .sort((a, b) => frequency.get(a) - frequency.get(b) || compare(a, b))
        .slice(0, Math.floor(grams.size / 2) + 1);
      for (const gram of prefix) {
        const group = index.get(gram) ?? [];
        for (const other of group) candidates.add(other);
        group.push(row);
        index.set(gram, group);
      }
    }

    for (const other of candidates) {
      const reasons = [];
      if (label && label === other.label) reasons.push("sameName");
      else if (order && order === other.order) reasons.push("wordOrder");
      let common = 0;
      for (const gram of grams) if (other.grams.has(gram)) common++;
      const total = grams.size + other.grams.size;
      if (normalized && normalized === other.normalized) reasons.push("sameDefinition");
      else if (Math.min(grams.size, other.grams.size) >= 8 && 20 * common >= 7 * total) {
        reasons.push("similarDefinition");
      }
      if (!reasons.length) continue;
      const priority = reasons.includes("sameDefinition") || reasons.includes("sameName") ? 1
        : reasons.includes("similarDefinition") ? 2 : 3;
      pairs.push({
        ids: [other.id, id], terms: [other.term, term], priority, reasons,
        dice: total ? Number((2 * common / total).toFixed(4)) : null,
      });
      for (const reason of reasons) counts[reason]++;
    }
    counts.concepts++;
  }
  pairs.sort((a, b) => a.priority - b.priority || b.dice - a.dice ||
    compare(a.ids.join(), b.ids.join()));
  return { counts: { ...counts, pairs: pairs.length }, pairs };
}

// Pin the English edition, not a claim about how it was reviewed.
// Rebuild the original fingerprint from the unchanged fields and a sparse
// table of old field hashes. A shallow checkout needs no Git history to check.
const edition = {
  commit: "6215a627f236fdd71fc41cb964f97e21f035945e",
  count: 15000,
  digest: "75781ba846831a34a1944f2e6c1f7ef55b1cc848a32c20bc353abd8858c3cd9d",
};
const ledger = new URL("integrity.json", base);
const concept = (n) => "g" + String(n).padStart(5, "0");

function metadata() {
  const text = readFileSync(ledger, "utf8");
  const data = JSON.parse(text);
  assert(text === JSON.stringify(data, null, 2) + "\n", "Use canonical JSON without duplicate keys");
  assert.deepEqual(Object.keys(data).sort(), ["checks", "original", "version"]);
  assert.equal(data.version, 1);
  return data;
}

export function changedFields(entries, original, baseline = edition) {
  const changes = new Map();
  assert(original && typeof original === "object" && !Array.isArray(original));
  for (const [id, hashes] of Object.entries(original)) {
    assert(/^g\d{5}$/.test(id) && Object.hasOwn(entries, id) && id <= concept(baseline.count), id);
    assert(Object.keys(hashes).length > 0, "Empty change " + id);
    for (const [field, hash] of Object.entries(hashes)) {
      assert(fields.includes(field), id + " unknown field " + field);
      assert.match(hash, /^[0-9a-f]{64}$/);
    }
  }
  const rows = [];
  for (const id of Object.keys(entries).sort()) {
    const recorded = original[id] ?? {};
    const added = rows.length >= baseline.count;
    if (!added) {
      assert.equal(id, concept(rows.length + 1), "Missing baseline concept");
      rows.push([id, ...fields.map((field) => recorded[field] ?? revision(entries[id][field]))]);
    }
    // Keep a tracked field on the list even after a revert. A translation
    // might have been corrected against the intermediate wording.
    const changed = fields.filter((field) => added || Object.hasOwn(recorded, field));
    if (changed.length) changes.set(id, changed);
  }
  assert.equal(revision(rows), baseline.digest,
    "Untracked English edit. Run node tools/reference-integrity.mjs --track and include integrity.json");
  return changes;
}

// Only this command reads local Git objects and writes the pending list.
// It never marks a translation as checked, or changes any entry.
function track() {
  const data = metadata();
  const entries = english();
  const { partSize } = manifest();
  for (let n = 1; n <= edition.count; n += partSize) {
    const path = "glossary/reference/entries/" + concept(n) + "/en-US.json";
    const text = execFileSync("git", ["-c", "protocol.allow=never", "cat-file", "blob", edition.commit + ":" + path], {
      cwd: fileURLToPath(new URL("../", import.meta.url)),
      stdio: ["ignore", "pipe", "pipe"], encoding: "utf8",
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_NO_REPLACE_OBJECTS: "1" },
    });
    for (const [id, before] of Object.entries(JSON.parse(text))) {
      for (const field of fields) {
        if (before[field] === entries[id][field]) continue;
        data.original[id] ??= {};
        data.original[id][field] = revision(before[field]);
      }
    }
  }
  const tracked = changedFields(entries, data.original).size;
  writeFileSync(ledger, JSON.stringify(data, null, 2) + "\n");
  return { tracked };
}

export function pendingReviews(changes, locales, checks, current, reviewed) {
  assert(Array.isArray(checks), "Expected an array of checks");
  const seen = new Set();
  const cleared = new Set(reviewed.map(({ id, locale }) => id + "/" + locale));
  for (const check of checks) {
    assert.deepEqual(Object.keys(check).sort(), ["id", "locale", "method", "pr", "revision"]);
    const { id, locale, pr } = check;
    const key = id + "/" + locale;
    assert(changes.has(id) && locales.includes(locale), "Unexpected check " + key);
    assert(!seen.has(key), "Duplicate check " + key);
    seen.add(key);
    assert(["dual-model", "back-translation"].includes(check.method), "Missing review method " + key);
    assert.match(pr, /^https:\/\/github\.com\/6529-Collections\/6529-translate\/pull\/[1-9]\d*$/);
    assert.match(check.revision, /^[0-9a-f]{64}$/);
    if (check.revision === current(locale, id)) cleared.add(key);
  }
  const pending = [];
  for (const [id, fields] of changes) {
    const missing = locales.filter((locale) => !cleared.has(id + "/" + locale));
    if (missing.length) pending.push({ id, fields, locales: missing });
  }
  return pending;
}

export function reviewPlan() {
  const { source, locales } = manifest();
  const { original, checks } = metadata();
  const changes = changedFields(english(), original);
  const entry = reader();
  const pending = pendingReviews(changes, locales.filter((l) => l !== source), checks,
    (locale, id) => reviewRevision(locale, id, entry), loadReviews());
  const pairs = pending.reduce((count, item) => count + item.locales.length, 0);
  return { version: 1, source, tracked: changes.size, pairs, pending };
}

export function* queue(plan = reviewPlan()) {
  const entry = reader();
  for (const { id, fields, locales } of plan.pending) {
    for (const locale of locales) {
      const hash = reviewRevision(locale, id, entry);
      yield {
        id, locale, fields, topic: entry(id, "index").topic,
        source: entry(id, plan.source), target: entry(id, locale), revision: hash,
      };
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, ...extra] = process.argv.slice(2);
    const usage = "Usage: node tools/reference-integrity.mjs --duplicates | --track | --check | --plan | --queue";
    assert(!extra.length, usage);
    if (command === "--duplicates") console.log(JSON.stringify(duplicates(), null, 2));
    else if (command === "--track") console.log(JSON.stringify(track()));
    else if (command === "--queue") {
      for (const pair of queue()) console.log(JSON.stringify(pair));
    } else if (command === "--plan" || command === "--check") {
      const { pending, ...summary } = reviewPlan();
      console.log(JSON.stringify(command === "--check" ? summary : { ...summary, pending }, null, 2));
    } else throw new Error(usage);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
