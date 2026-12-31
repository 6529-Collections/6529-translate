import assert from "node:assert/strict";
import { test } from "node:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const pretty = (value) => JSON.stringify(value, null, 2) + "\n";
const row = (value) => '{\n  "g00001": ' + JSON.stringify(value) + '\n}\n';

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "reference-metadata-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const tools = join(root, "tools");
  const ref = join(root, "glossary", "reference");
  const shard = join(ref, "entries", "g00001");
  mkdirSync(tools);
  mkdirSync(shard, { recursive: true });
  cpSync(new URL("../tools/reference.mjs", import.meta.url), join(tools, "reference.mjs"));
  const config = { version: 1, source: "en-US", locales: ["en-US", "es-ES"], count: 1, partSize: 250 };
  const topics = { names: { title: "Names", domain: "control" } };
  const write = (name, text) => writeFileSync(join(ref, name), text);
  write("manifest.json", pretty(config));
  write("topics.json", pretty(topics));
  write("entries/g00001/index.json", row({ topic: "names" }));
  write("entries/g00001/en-US.json", row({ term: "name", definition: "A name.", example: "A label.", distinction: "Not a number." }));
  write("entries/g00001/es-ES.json", row({ term: "nombre", definition: "Un nombre.", example: "Una etiqueta.", distinction: "No es un número." }));
  const api = await import(pathToFileURL(join(tools, "reference.mjs")).href);
  return { api, write, config, topics };
}

test("canonical reference metadata is accepted", async (t) => {
  const { api, config, topics, write } = await fixture(t);
  assert.deepEqual(api.manifest(), config);
  assert.deepEqual(api.validate(), { concepts: 1, locales: 2, entries: 2 });
  for (const suffix of ["", "\n"]) {
    write("manifest.json", JSON.stringify(config) + suffix);
    write("topics.json", JSON.stringify(topics) + suffix);
    assert.deepEqual(api.manifest(), config);
    assert.deepEqual(api.validate(), { concepts: 1, locales: 2, entries: 2 });
  }
});

test("reference manifest rejects shadowed keys before validation", async (t) => {
  const { api, write, config } = await fixture(t);
  for (const duplicate of [
    '"count": 19,',
    '"co\\u0075nt": 19,',
    '"source": "fr-FR",',
  ]) {
    write("manifest.json", pretty(config).replace('"version": 1,', '"version": 1,\n  ' + duplicate));
    assert.throws(() => api.manifest(), /manifest\.json.*canonical JSON/);
  }
  write("manifest.json", JSON.stringify(config).replace('"version":1,', '"version":1,"count":19,'));
  assert.throws(() => api.manifest(), /manifest\.json.*canonical JSON/);
  write("manifest.json", pretty(config));
  assert.deepEqual(api.manifest(), config);
});

test("reference topics reject duplicate topic IDs and nested properties", async (t) => {
  const { api, write, topics } = await fixture(t);
  const valid = pretty(topics);
  for (const duplicate of [
    valid.replace('"names": {', '"names": {"title":"Old","domain":"old"},\n  "names": {'),
    valid.replace('"domain": "control"', '"domain": "old",\n    "domain": "control"'),
  ]) {
    write("topics.json", duplicate);
    assert.throws(() => api.validate(), /topics\.json.*canonical JSON/);
  }
  write("topics.json", JSON.stringify(topics).replace('"domain":"control"', '"domain":"old","domain":"control"'));
  assert.throws(() => api.validate(), /topics\.json.*canonical JSON/);
  write("topics.json", valid);
  assert.deepEqual(api.validate(), { concepts: 1, locales: 2, entries: 2 });
});

for (const variant of ["canonical", "byte order mark", "trailing byte order mark", "index byte order mark", "reversed fields"]) {
  test("reference file format: " + variant, async (t) => {
    const { api, write } = await fixture(t);
    const entry = { term: "nombre", definition: "Un nombre.", example: "Una etiqueta.", distinction: "No es un número." };
    if (variant === "index byte order mark") {
      write("entries/g00001/index.json", "\uFEFF" + row({ topic: "names" }));
      assert.throws(() => api.validate(), /index\.json/);
      return;
    }
    const data = variant === "reversed fields" ? Object.fromEntries(Object.entries(entry).reverse()) : entry;
    const prefix = variant === "byte order mark" ? "\uFEFF" : "";
    const suffix = variant === "trailing byte order mark" ? "\uFEFF" : "";
    write("entries/g00001/es-ES.json", prefix + row(data) + suffix);
    if (variant === "canonical") assert.equal(api.validate().entries, 2);
    else assert.throws(() => api.validate(), /es-ES\.json/);
  });
}
