import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { manifest, search } from "./reference.mjs";

const topicsFile = new URL("../glossary/reference/topics.json", import.meta.url);
const usage = "Usage: node tools/reference-topic.mjs LOCALE TOPIC [--count]";

// Generic search also matches English and translated labels. Reviewers claim
// a topic, so return only records assigned to that exact topic by the index.
export function* topicEntries(locale, topic) {
  if (!manifest().locales.includes(locale)) throw new Error("Unknown locale " + locale);
  const topics = JSON.parse(readFileSync(topicsFile, "utf8"));
  if (typeof topic !== "string" || !Object.hasOwn(topics, topic)) throw new Error("Unknown topic " + topic);
  for (const row of search(locale, topic)) {
    if (row.topic === topic) yield row;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === "--help") {
      console.log(usage);
    } else {
      const [locale, topic, ...rest] = args;
      if (!locale || !topic || (rest.length && (rest.length !== 1 || rest[0] !== "--count"))) {
        throw new Error("Supply one locale and one exact topic code");
      }
      let count = 0;
      for (const row of topicEntries(locale, topic)) {
        count++;
        if (!rest.length) console.log(JSON.stringify(row));
      }
      if (rest.length) console.log(JSON.stringify({ locale, topic, count }));
    }
  } catch (error) {
    console.error(error.message + "\n" + usage);
    process.exitCode = 2;
  }
}
