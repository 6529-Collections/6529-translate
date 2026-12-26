import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { manifest } from "./reference.mjs";

const base = new URL("../glossary/reference/", import.meta.url);
const json = path => JSON.parse(readFileSync(new URL(path, base), "utf8"));
const usage = "Usage: node tools/reference-labels.mjs LOCALE [--topic TOPIC]";
const compareId = (a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1));

// Match the compatibility/case folding used by reference term search.
// Do not remove accents, punctuation, or internal whitespace.
function labelKey(term, locale) {
  return term.normalize("NFKC").trim().toLocaleLowerCase(locale);
}

/** Return review candidates, not assertions of incorrect translations. */
export function labelCollisions(rows, locale, topic = null) {
  const byLabel = new Map();
  const ids = new Set();
  for (const { id, topic: entryTopic, english, term } of rows) {
    if (!/^g\d{5,}$/.test(id) || ids.has(id) || typeof entryTopic !== "string" ||
        typeof english !== "string" || !english.trim() || typeof term !== "string" || !term.trim()) {
      throw new Error("Invalid or duplicate reference label: " + id);
    }
    ids.add(id);
    const key = labelKey(term, locale);
    if (!byLabel.has(key)) byLabel.set(key, []);
    byLabel.get(key).push({ id, topic: entryTopic, english, term });
  }
  const groups = [...byLabel.entries()]
    .filter(([, members]) => members.length > 1 &&
      (topic === null || members.some(member => member.topic === topic)))
    .map(([label, members]) => ({ label, members: members.sort(compareId) }))
    .sort((a, b) => compareId(a.members[0], b.members[0]));
  return { locale, topic, concepts: ids.size, groups, candidates: groups.reduce((sum, g) => sum + g.members.length, 0) };
}

export function referenceLabelReport(locale, topic = null) {
  const m = manifest();
  if (!m.locales.includes(locale)) throw new Error("Unknown locale: " + locale);
  const topics = json("topics.json");
  if (topic !== null && !Object.hasOwn(topics, topic)) throw new Error("Unknown topic: " + topic);
  function* readRows() {
    for (let i = 1; i <= m.count; i += m.partSize) {
      const part = "entries/g" + String(i).padStart(5, "0") + "/";
      const source = json(part + m.source + ".json");
      const target = locale === m.source ? source : json(part + locale + ".json");
      const index = json(part + "index.json");
      const count = Math.min(m.partSize, m.count - i + 1);
      const ids = Array.from({ length: count }, (_, j) => "g" + String(i + j).padStart(5, "0"));
      for (const file of [source, target, index]) {
        const keys = Object.keys(file);
        if (keys.length !== count || keys.some((id, j) => id !== ids[j])) {
          throw new Error("Reference ID inventory differs: " + part);
        }
      }
      for (const id of ids) {
        const entryTopic = index[id]?.topic;
        if (typeof entryTopic !== "string" || !Object.hasOwn(topics, entryTopic)) {
          throw new Error("Unknown topic for " + id);
        }
        yield { id, topic: entryTopic, english: source[id]?.term, term: target[id]?.term };
      }
    }
  }
  return labelCollisions(readRows(), locale, topic);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--help") console.log(usage);
  else if (!(args.length === 1 || (args.length === 3 && args[1] === "--topic")) || args[0].startsWith("-")) {
    console.error(usage);
    process.exitCode = 2;
  } else {
    try { console.log(JSON.stringify(referenceLabelReport(args[0], args[2] ?? null), null, 2)); }
    catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
