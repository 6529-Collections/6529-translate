import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { manifest } from "../tools/reference.mjs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const reference = "glossary/reference/";
const cells = line => line.trim().split("|").slice(1, -1).map(cell => cell.trim());

// The directory documents use explicit, simple Markdown tables.
function tableRows(text, headers) {
  const rows = [], lines = text.split(/\r?\n/);
  let tables = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim().startsWith("|") || JSON.stringify(cells(lines[i])) !== JSON.stringify(headers)) continue;
    tables++;
    const separator = cells(lines[++i] ?? "");
    assert(separator.length === headers.length && separator.every(c => /^:?-{3,}:?$/.test(c)), "Malformed table separator");
    while (lines[i + 1]?.trim().startsWith("|")) {
      const row = cells(lines[++i]);
      assert.equal(row.length, headers.length, "Wrong number of columns: " + lines[i]);
      rows.push(row);
    }
  }
  assert(tables > 0 && rows.length > 0, "Missing or empty table: " + headers[0]);
  return rows;
}

function link(cell) {
  const match = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(cell);
  assert(match, "Expected a single Markdown link: " + cell);
  return { label: match[1], href: match[2] };
}

function linkedEntry(cell, anchors, labelField) {
  const { label, href } = link(cell);
  const entry = anchors.get(href);
  assert(entry, "Missing glossary entry line: " + href);
  assert.equal(label, entry[labelField], "Label and entry disagree: " + href);
  return entry;
}

function number(cell) {
  const value = cell.replaceAll("**", "").replaceAll(",", "");
  assert(/^\d+$/.test(value), "Expected count: " + cell);
  return Number(value);
}

function corpus() {
  const m = manifest(), anchors = new Map(), topicCounts = new Map(), first = new Map();
  const topics = JSON.parse(read(reference + "topics.json"));
  for (let i = 1; i <= m.count; i += m.partSize) {
    const part = "entries/g" + String(i).padStart(5, "0") + "/";
    const source = part + m.source + ".json";
    const lines = read(reference + source).split(/\r?\n/);
    const index = JSON.parse(read(reference + part + "index.json"));
    for (const [j, line] of lines.entries()) {
      if (!/^  "g\d{5,}": /.test(line)) continue;
      const value = JSON.parse("{" + line.replace(/,$/, "") + "}");
      const [id] = Object.keys(value);
      const topic = index[id]?.topic;
      assert(Object.hasOwn(topics, topic), "Unknown topic: " + id);
      const entry = { id, topic, term: value[id].term };
      anchors.set(source + "#L" + (j + 1), entry);
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
      if (!first.has(topic)) first.set(topic, id);
    }
  }
  assert.equal(anchors.size, m.count);
  return { m, anchors, topics, topicCounts, first };
}

const actual = corpus();

test("documentation link checker rejects an existing line with the wrong label", () => {
  const anchors = new Map([["entries/g00001/en-US.json#L2", { id: "g00001", topic: "art", term: "painting" }]]);
  assert.equal(linkedEntry("[painting](entries/g00001/en-US.json#L2)", anchors, "term").id, "g00001");
  assert.throws(() => linkedEntry("[drawing](entries/g00001/en-US.json#L2)", anchors, "term"), /Label and entry disagree/);
  assert.throws(() => linkedEntry("[painting](entries/g00001/en-US.json#L3)", anchors, "term"), /Missing glossary entry line/);
});

test("topic directory counts, first examples and area subtotals match the reference", () => {
  const text = read(reference + "TOPICS.md");
  const rows = tableRows(text, ["Topic", "Area", "Code", "Concepts", "First example in English"]);
  const seen = new Set(), areas = new Map();
  for (const [title, area, code, count, example] of rows) {
    const topic = code.replace(/^`|`$/g, "");
    assert(!seen.has(topic) && Object.hasOwn(actual.topics, topic), "Duplicate or unknown topic: " + topic);
    seen.add(topic);
    assert.equal(title, actual.topics[topic].title, topic);
    assert.equal(number(count), actual.topicCounts.get(topic), topic);
    const entry = linkedEntry(example, actual.anchors, "id");
    assert.equal(entry.topic, topic);
    assert.equal(entry.id, actual.first.get(topic));
    const total = areas.get(area) ?? [0, 0];
    areas.set(area, [total[0] + 1, total[1] + number(count)]);
  }
  assert.deepEqual([...seen].sort(), Object.keys(actual.topics).sort());
  const headline = /([\d,]+) entries in ([\d,]+) topics/.exec(text);
  assert(headline && number(headline[1]) === actual.m.count && number(headline[2]) === seen.size,
    "Topic directory size is stale");
  const summary = tableRows(text, ["Area", "Examples", "Topics", "Concepts"]);
  const seenAreas = new Set();
  for (const [area, , topics, concepts] of summary) {
    assert(!seenAreas.has(area), "Duplicate topic area: " + area);
    seenAreas.add(area);
    assert.deepEqual([number(topics), number(concepts)], area === "**Total**"
      ? [seen.size, actual.m.count] : areas.get(area), area);
  }
  assert.deepEqual([...seenAreas].sort(), [...areas.keys(), "**Total**"].sort());
});

test("protocol directory links point to named English entries and list their exact topics", () => {
  const text = read(reference + "PROTOCOLS.md");
  const rows = tableRows(text, ["Project or standard", "Example entries", "Topic codes"]);
  const names = new Set();
  for (const [name, examples, codes] of rows) {
    assert(name && !names.has(name), "Duplicate or missing project: " + name);
    names.add(name);
    const actualTopics = new Set(examples.split(" · ").map(cell => linkedEntry(cell, actual.anchors, "term").topic));
    const declared = codes.split(", ").map(code => code.replace(/^`|`$/g, ""));
    assert.deepEqual([...declared].sort(), [...actualTopics].sort(), name);
  }
  const summary = /under ([\d,]+) names/.exec(text);
  assert(summary && number(summary[1]) === names.size, "Protocol directory size is stale");
});

test("language directory covers the glossary manifest and links to the correct files", () => {
  const rows = tableRows(read("LANGUAGES.md"), ["Language", "Native name", "Locale", "Glossary", "Sitewide", "Header search", "Artwork sharing", "Page sharing"]);
  const seen = new Set();
  for (const [name, native, code, ...links] of rows) {
    const locale = code.replace(/^`|`$/g, "");
    assert(name && native && !seen.has(locale), "Invalid or duplicate language: " + locale);
    seen.add(locale);
    const expected = [reference + "entries/g00001/", "catalogs/sitewide/", "catalogs/header-search/", "catalogs/artwork-share/", "catalogs/page-share/"];
    for (const [i, cell] of links.entries()) {
      const { href } = link(cell);
      assert.equal(href, expected[i] + locale + ".json", locale);
      assert(existsSync(new URL(href, root)), "Missing language file: " + href);
    }
  }
  assert.deepEqual([...seen].sort(), [...actual.m.locales].sort());
});
