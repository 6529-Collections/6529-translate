import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
const tens = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";
const units = "one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth";
const other = [
  "eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen",
  "eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth",
  "twentieth|thirtieth|fortieth|fiftieth|sixtieth|seventieth|eightieth|ninetieth",
  "(?:hundred|thousand|million|billion|trillion)(?:s|th|ths)?",
].join("|");
// A review cue, not a number parser. Match uncommon words and their
// compounds, not every occurrence of "one", "second", or "first".
const numberWord = new RegExp(
  "(?<![\\p{L}\\p{M}\\p{N}_])(?:" +
  "(?:" + tens + ")(?:[\\s\\u002d\\u2010\\u2011]+(?:" + units + "))?|" + other +
  ")(?![\\p{L}\\p{M}\\p{N}_])",
  "giu",
);

export function reviewCandidates(catalog, source, prefix = "") {
  return Object.keys(source).sort().filter((id) => id.startsWith(prefix)).flatMap((id) => {
    const text = source[id].replace(/\{[^}]*\}/gu, " ");
    const words = text.match(numberWord) ?? [];
    return words.length ? [{ catalog, id, words }] : [];
  });
}

const help = `Usage: node tools/number-review.mjs [--catalog NAME] [--prefix ID] [--json] [--root DIR]
List source message IDs containing uncommon English number words (above ten,
ordinals, magnitudes). These need a meaning review, not an automatic fix.
A candidate is not evidence that a translation is wrong. The report does
not read translations, compare numbers across languages or write files.`;

function main(args) {
  const { values } = parseArgs({
    args,
    options: {
      root: { type: "string", default: fileURLToPath(new URL("../catalogs/", import.meta.url)) },
      catalog: { type: "string" },
      prefix: { type: "string", default: "" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return console.log(help);
  const catalogs = readdirSync(values.root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(values.root, entry.name, "manifest.json")))
    .map(({ name }) => name).sort();
  assert.ok(catalogs.length, "No source catalogs in root");
  assert.ok(values.catalog === undefined || catalogs.includes(values.catalog), "Unknown catalog " + values.catalog);
  const selected = values.catalog === undefined ? catalogs : [values.catalog];
  const rows = [];
  let matched = false;
  for (const catalog of selected) {
    const read = (file) => JSON.parse(readFileSync(join(values.root, catalog, file + ".json"), "utf8"));
    const source = read(read("manifest").source);
    matched ||= Object.keys(source).some((id) => id.startsWith(values.prefix));
    rows.push(...reviewCandidates(catalog, source, values.prefix));
  }
  assert.ok(!values.prefix || matched, "No source message matches prefix " + values.prefix);
  if (values.json) console.log(JSON.stringify(rows, null, 2));
  else {
    for (const { catalog, id, words } of rows) console.log(catalog + " " + id + ": " + words.join(", "));
    console.log(rows.length + " source review candidates (not translation errors)");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
