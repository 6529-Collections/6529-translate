import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { makeBrief } from "../tools/brief.mjs";
import { checkSenses, findSenses, loadSenses, lookupMessage } from "../tools/glossary-senses.mjs";

const root = new URL("../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");
const run = (...args) => spawnSync(
  process.execPath,
  [fileURLToPath(new URL("tools/glossary-senses.mjs", root)), ...args],
  { encoding: "utf8" },
);
const data = loadSenses("pt-BR");
const sense = (id) => data.senses.find((entry) => entry.id === id);
const matches = (query) => findSenses(data, query).map((entry) => entry.id);

// Apply one mistake to a copy of the valid file and expect a specific error.
const rejects = (change, message) => {
  const copy = structuredClone(data);
  change(copy);
  assert.throws(() => checkSenses(copy), message);
};

test("every sense file is valid", () => {
  const files = readdirSync(new URL("glossary/senses/", root)).filter((file) => file.endsWith(".json"));
  assert.ok(files.includes("pt-BR.json"));
  for (const file of files) loadSenses(file.slice(0, -".json".length));
});

test("the schema rejects missing, unknown and inconsistent fields", () => {
  rejects((copy) => { delete copy.license; }, /missing or unknown/);
  rejects((copy) => { copy.senses[0].note = "extra"; }, /missing or unknown/);
  rejects((copy) => { copy.senses[0].meaning = " "; }, /trimmed text/);
  rejects((copy) => { copy.senses[0].decision = "maybe"; }, /keep or translate/);
  rejects((copy) => { copy.senses[0].decision = "translate"; }, /do not match its decision/);
  rejects((copy) => { copy.senses[1].targetForms.push("Drop"); }, /do not match its decision/);
  rejects((copy) => { copy.senses[0].glossaryTerm = "Onda"; }, /glossaryTerm/);
  rejects((copy) => { copy.senses[0].glossaryTerm = ["Wave"]; }, /glossaryTerm/);
  rejects((copy) => { copy.senses[0].contrastWith = ["unknown"]; }, /unknown sense/);
  rejects((copy) => { copy.senses[0].example.target = ""; }, /trimmed text/);
  rejects((copy) => {
    copy.senses[0].firstTimeReader.control = copy.senses[1].catalogIds[0];
  }, /one of its catalogIds/);
});

test("every referenced message exists in both catalogs", () => {
  for (const entry of data.senses) {
    for (const ref of [...entry.catalogIds, ...entry.exceptions.flatMap((item) => item.catalogIds)]) {
      const [catalog, id] = ref.split("/");
      for (const locale of ["en-US", "pt-BR"]) {
        assert.ok(Object.hasOwn(JSON.parse(read(`catalogs/${catalog}/${locale}.json`)), id), `${locale} ${ref}`);
      }
    }
  }
  rejects((copy) => { copy.senses[0].catalogIds.push("sitewide/not.a.message"); }, /missing from en-US/);
  rejects((copy) => {
    copy.senses[1].exceptions[0].catalogIds = ["sitewide/not.a.message"];
  }, /missing from en-US/);
  rejects((copy) => { copy.senses[0].catalogIds.push("unknown/waves"); }, /Unknown catalog/);
  // UK English may inherit messages, so it shows that the target is checked too.
  const british = JSON.parse(read("catalogs/sitewide/en-GB.json"));
  const inherited = Object.keys(JSON.parse(read("catalogs/sitewide/en-US.json")))
    .find((id) => !Object.hasOwn(british, id));
  assert.ok(inherited);
  assert.throws(() => lookupMessage("sitewide/" + inherited, "en-US", "en-GB"), /missing from en-GB/);
});

test("the six senses stay distinct", () => {
  assert.deepEqual(data.senses.map((entry) => entry.id), [
    "wave", "wave-drop", "file-drop", "nft-release", "drop-forge", "mint",
  ]);
  rejects((copy) => { copy.senses[1].id = "wave"; }, /share the id/);
  rejects((copy) => { copy.senses[1].meaning = copy.senses[0].meaning; }, /share the meaning/);
  rejects((copy) => { copy.senses[1].catalogIds.push(copy.senses[0].catalogIds[0]); }, /share the catalogIds/);
  // No two senses share a target form, so the Portuguese wording tells them apart.
  const forms = data.senses.flatMap((entry) => entry.targetForms);
  assert.equal(new Set(forms).size, forms.length);
});

test("pt-BR exceptions are recorded", () => {
  assert.equal(sense("wave-drop").decision, "translate");
  assert.ok(["postagem", "postar"].every((form) => sense("wave-drop").targetForms.includes(form)));
  assert.deepEqual(sense("nft-release").targetForms, ["Drop", "Drops"]);
  assert.deepEqual(sense("drop-forge").targetForms, ["Drop Forge"]);
  assert.ok(["emitir", "emissão"].every((form) => sense("mint").targetForms.includes(form)));
  assert.match(sense("mint").guidance, /Keep criar for making the artwork/);
  for (const id of ["wave-drop", "file-drop", "nft-release", "mint"]) {
    assert.ok(sense(id).exceptions.length > 0, id);
  }
  rejects((copy) => {
    copy.senses[1].exceptions[0].catalogIds = [copy.senses[1].catalogIds[0]];
  }, /both an example and an exception/);
});

test("fictional examples are not catalog messages", () => {
  const catalogText = new Set();
  for (const entry of readdirSync(new URL("catalogs/", root), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const locale of ["en-US", "pt-BR"]) {
      const entries = JSON.parse(read(`catalogs/${entry.name}/${locale}.json`));
      for (const text of Object.values(entries)) catalogText.add(text);
    }
  }
  for (const { example } of data.senses) {
    assert.ok(!catalogText.has(example.source), example.source);
    assert.ok(!catalogText.has(example.target), example.target);
  }
});

test("lookup separates the senses of one English word", () => {
  assert.deepEqual(matches("Drop"), ["wave-drop", "file-drop", "nft-release", "drop-forge"]);
  assert.deepEqual(matches("mint"), ["mint"]);
  assert.deepEqual(matches("postagem"), ["wave-drop"]);
  assert.deepEqual(matches("latestDrop.nextDrop"), ["nft-release"]);
  assert.deepEqual(matches("dro"), []);
});

test("the CLI is reproducible and leaves the existing glossary alone", () => {
  const before = read("glossary/terms.json");
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(run("pt-BR").stdout, first.stdout);
  for (const entry of data.senses) {
    assert.ok(first.stdout.includes(`## ${entry.label}\n`), entry.id);
    const { control } = entry.firstTimeReader;
    const { source, target } = lookupMessage(control, "en-US", "pt-BR");
    assert.ok(first.stdout.includes(`| \`${control}\` | ${source} | ${target} |`), entry.id);
  }
  assert.match(run("pt-BR", "drop", "forge").stdout, /## Drop Forge/);
  assert.equal(read("glossary/terms.json"), before);
  // The brief still gets the original term map, with no sense data mixed in.
  assert.deepEqual(makeBrief("pt-BR").glossary, JSON.parse(before));
});

test("the CLI fails clearly for unknown input", () => {
  for (const [args, message] of [
    [["pt-BR", "zzz"], /No pt-BR sense matches/],
    [["xx-XX"], /no such file/],
    [["../terms"], /Choose a locale tag/],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, message);
  }
});

test("the prototype carries the CC0 dedication", () => {
  assert.equal(data.license, "CC0-1.0");
  assert.match(read("glossary/senses/README.md"), /creativecommons\.org\/publicdomain\/zero\/1\.0/);
});
