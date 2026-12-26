// Refresh only current-edition counts. Review samples and the integrity
// baseline describe historical editions and must keep their original figures.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { base, concept, root, text } from "../site/data.mjs";
import { glossaryTotal } from "../site/manual.mjs";
import { manifest } from "./reference.mjs";
import { reader } from "./reviews.mjs";

const format = (n) => n.toLocaleString("en-US");

function topicTable(source, count) {
  const entries = reader();
  const topics = new Map();
  for (let n = 1; n <= count; n++) {
    const { topic } = entries(concept(n), "index");
    topics.set(topic, (topics.get(topic) ?? 0) + 1);
  }

  // The lower table maps each primary topic code to an area. The separate
  // NFT and protocol indexes overlap these topics and add no new concepts.
  const areas = new Map();
  const lines = source.split("\n");
  for (const [i, line] of lines.entries()) {
    const cells = line.split(" | ");
    const code = cells[2]?.match(/^`([^`]+)`$/)?.[1];
    if (!code) continue;
    const total = topics.get(code);
    assert(total, "Unknown or repeated topic " + code);
    assert.match(cells[3], /^[\d,]+$/, "Check topic count for " + code);
    topics.delete(code);
    areas.set(cells[1], (areas.get(cells[1]) ?? 0) + total);
    cells[3] = format(total);
    lines[i] = cells.join(" | ");
  }
  assert.equal(topics.size, 0, "Missing topics in TOPICS.md");
  let foundTotal = false;
  for (const [i, line] of lines.entries()) {
    const area = line.match(/^\| ([^|]+) \|/)?.[1];
    if (area === "**Total**") {
      assert.match(line, /\*\*[\d,]+\*\* \|$/);
      lines[i] = line.replace(/[\d,]+(?=\*\* \|$)/, format(count));
      foundTotal = true;
    } else if (areas.has(area)) {
      assert.match(line, / [\d,]+ \|$/);
      lines[i] = line.replace(/[\d,]+(?= \|$)/, format(areas.get(area)));
      areas.delete(area);
    }
  }
  assert(foundTotal && areas.size === 0, "Missing totals in TOPICS.md");
  return lines.join("\n");
}

export function countUpdates() {
  const { count } = manifest();
  const updates = new Map();
  for (const file of ["README.md", base + "README.md", base + "TOPICS.md"]) {
    const before = text(file);
    assert.equal(before.match(glossaryTotal)?.length, file === "README.md" ? 2 : 1, file);
    let after = before.replace(glossaryTotal, format(count));
    if (file === base + "TOPICS.md") after = topicTable(after, count);
    if (before !== after) updates.set(file, after);
  }
  return updates;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, ...rest] = process.argv.slice(2);
  assert(!rest.length && ["--write", "--check"].includes(mode),
    "Usage: node tools/reference-counts.mjs --write|--check");
  for (const [file, data] of countUpdates()) {
    assert(mode === "--write", file + " needs node tools/reference-counts.mjs --write");
    writeFileSync(new URL(file, root), data);
  }
}
