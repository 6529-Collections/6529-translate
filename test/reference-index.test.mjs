import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

test("reference index rows require exactly one known string topic", async (t) => {
  // Use the real validator and search with a one-concept fictional corpus.
  const root = mkdtempSync(join(tmpdir(), "reference-index-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const tools = join(root, "tools");
  const reference = join(root, "glossary", "reference");
  const part = join(reference, "entries", "g00001");
  mkdirSync(tools, { recursive: true });
  mkdirSync(part, { recursive: true });

  const module = join(tools, "reference.mjs");
  copyFileSync(new URL("../tools/reference.mjs", import.meta.url), module);
  const { validate, search } = await import(pathToFileURL(module));
  const write = (file, data) => writeFileSync(file, JSON.stringify(data));
  const row = (file, data) => writeFileSync(join(part, file),
    "{\n  \"g00001\": " + JSON.stringify(data) + "\n}\n");
  write(join(reference, "manifest.json"),
    { version: 1, source: "en-US", locales: ["en-US"], count: 1, partSize: 250 });
  write(join(reference, "topics.json"), { art: { title: "Art", domain: "culture" } });
  row("en-US.json", {
    term: "painting",
    definition: "An image made with pigment.",
    example: "An artist paints a landscape.",
    distinction: "A painting differs from a photograph.",
  });

  row("index.json", { topic: "art" });
  assert.deepEqual(validate(), { concepts: 1, locales: 1, entries: 1 });
  const [entry] = search("en-US", "art");
  assert.equal(entry.id, "g00001");
  assert.equal(entry.topic, "art");
  assert.deepEqual([...search("en-US", "g00001")], [entry]);

  for (const bad of [
    { topic: ["art"] }, { topic: { code: "art" } }, { topic: "art", extra: true },
    { topic: 1 }, { topic: null }, {}, null, ["art"],
  ]) {
    row("index.json", bad);
    assert.throws(() => validate(), /g00001 invalid topic index row/);
  }
  row("index.json", { topic: "missing" });
  assert.throws(() => validate(), /g00001 unknown topic/);
});
