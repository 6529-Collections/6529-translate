import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { search } from "../tools/reference.mjs";
import { topicEntries } from "../tools/reference-topic.mjs";

const root = new URL("../glossary/reference/entries/", import.meta.url);
const script = fileURLToPath(new URL("../tools/reference-topic.mjs", import.meta.url));
const parse = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));

function expected(topic, locale) {
  const rows = [];
  for (const part of readdirSync(root).sort()) {
    const index = parse(part + "/index.json");
    const ids = Object.keys(index).filter((id) => index[id].topic === topic);
    if (!ids.length) continue;
    const source = parse(part + "/en-US.json");
    const target = parse(part + "/" + locale + ".json");
    for (const id of ids) rows.push({ id, topic, locale, english: source[id].term, ...target[id] });
  }
  return rows;
}

test("exact topics select the full assigned index scope and no outside label matches", () => {
  for (const [topic, locale] of [["art", "es-ES"], ["storage", "es-ES"], ["names", "tr-TR"]]) {
    const actual = [...topicEntries(locale, topic)];
    assert.ok(actual.length);
    assert.deepEqual(actual, expected(topic, locale));
    assert.equal(new Set(actual.map(({ id }) => id)).size, actual.length);
  }
  assert.ok([...search("es-ES", "art")].some(({ topic }) => topic !== "art"));
});

test("exact topic CLI produces JSONL and an explicit count for the same scope", () => {
  const rows = expected("maps", "ja-JP");
  const output = execFileSync(process.execPath, [script, "ja-JP", "maps"], { encoding: "utf8" });
  assert.deepEqual(output.trim().split("\n").map(JSON.parse), rows);
  const count = execFileSync(process.execPath, [script, "ja-JP", "maps", "--count"], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(count), { locale: "ja-JP", topic: "maps", count: rows.length });
});

test("unknown and non-exact topics, locales and arguments are rejected before output", () => {
  for (const args of [["es-ES", "ART"], ["es-ES", "ar"], ["es-ES", "__proto__"], ["../", "art"],
    ["es-ES"], ["es-ES", "art", "--count", "--count"], ["es-ES", "art", "--typo"]]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
    assert.equal(result.status, 2, args.join(" "));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Usage: node tools\/reference-topic\.mjs/);
  }
});
