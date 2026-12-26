import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const tool = new URL("../tools/reference.mjs", import.meta.url);
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "reference-scope-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const refs = join(root, "glossary", "reference");
  const part = join(refs, "entries", "g00001");
  const script = join(root, "tools", "reference.mjs");
  mkdirSync(part, { recursive: true });
  mkdirSync(join(root, "tools"));
  copyFileSync(tool, script);
  const locales = ["en-US", "es-ES", "de-DE"];
  writeFileSync(join(refs, "manifest.json"), JSON.stringify({
    version: 1, source: "en-US", locales, count: 2, partSize: 250,
  }));
  writeFileSync(join(refs, "topics.json"), JSON.stringify({ test: { title: "Test" } }));
  const entry = (term, definition) => ({
    term, definition, example: "2 + 2", distinction: "3",
  });
  const source = { g00001: entry("A", "A 10"), g00002: entry("B", "B 20") };
  const es = { g00001: entry("Uno", "Uno 10"), g00002: entry("Dos", "Dos 20") };
  const de = { g00001: entry("Eins", "Eins 10"), g00002: entry("Zwei", "Zwei 20") };
  function write(file, rows) {
    writeFileSync(join(part, file + ".json"), "{\n" + Object.entries(rows)
      .map(([key, row]) => "  " + JSON.stringify(key) + ": " + JSON.stringify(row)).join(",\n") + "\n}\n");
  }
  write("index", { g00001: { topic: "test" }, g00002: { topic: "test" } });
  write("en-US", source);
  write("es-ES", es);
  write("de-DE", de);
  const check = (...args) => spawnSync(process.execPath, [script, "--check", ...args], { encoding: "utf8" });
  return { part, check, write, source, es, de };
}

test("scoped validation keeps full validation distinct and names the selected scope", (t) => {
  const { check, write, de } = fixture(t);
  const full = check();
  assert.equal(full.status, 0, full.stderr);
  assert.deepEqual(JSON.parse(full.stdout), { concepts: 2, locales: 3, entries: 6 });
  const es = check("es-ES");
  assert.equal(es.status, 0, es.stderr);
  assert.deepEqual(JSON.parse(es.stdout), {
    scope: "locale", locale: "es-ES", source: "en-US", checkedEntries: 2, checkedSourceEntries: 2,
  });
  assert.equal(check("en-US").status, 0);
  write("de-DE", { ...de, g00001: { ...de.g00001, definition: "Eins 1" } });
  assert.equal(check("es-ES").status, 0);
  for (const args of [[], ["de-DE"]]) {
    const result = check(...args);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /g00001 de-DE definition numbers/);
    assert.equal(result.stdout, "");
  }
});

test("scoped validation rejects bad selections, target records, source and inventory", (t) => {
  const { check, write, source, es, part } = fixture(t);
  assert.match(check("es").stderr, /Unknown locale/);
  assert.match(check("../").stderr, /Unknown locale/);
  assert.match(check("es-ES", "de-DE").stderr, /Usage: --check/);
  write("es-ES", { ...es, g00001: { ...es.g00001, example: "2" } });
  assert.match(check("es-ES").stderr, /g00001 es-ES example numbers/);
  write("es-ES", es);
  write("en-US", { ...source, g00002: { ...source.g00002, term: "A" } });
  assert.match(check("es-ES").stderr, /g00002 duplicate English label/);
  write("en-US", source);
  write("index", { g00001: { topic: "test" }, g00002: { topic: "missing" } });
  assert.match(check("es-ES").stderr, /g00002 unknown topic/);
  write("index", { g00001: { topic: "test" }, g00002: { topic: "test" } });
  unlinkSync(join(part, "de-DE.json"));
  assert.notEqual(check("es-ES").status, 0, "must still validate the complete file inventory");
});
