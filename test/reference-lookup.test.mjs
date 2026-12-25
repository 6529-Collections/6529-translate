import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";
import { lookup, manifest, search } from "../tools/reference.mjs";

test("direct ID lookup equals text search at first, part boundary and last IDs", () => {
  const { count, partSize } = manifest();
  const id = (n) => "g" + String(n).padStart(5, "0");
  for (const locale of ["en-US", "es-ES"]) {
    for (const key of [id(1), id(partSize), id(partSize + 1), id(count)]) {
      const entry = lookup(locale, key);
      assert.deepEqual([entry], [...search(locale, key)]);
      assert.equal(entry.locale, locale);
    }
  }
  assert.deepEqual(lookup("es-ES", "G00001"), lookup("es-ES", "g00001"));
});

test("direct ID lookup rejects malformed paths or unknown locales and returns no absent entry", () => {
  const { count } = manifest();
  for (const id of ["../g00001", "g1", "g000001", "g-0001", "g99999999999999999999", 1, null]) {
    assert.throws(() => lookup("es-ES", id), /Invalid concept ID/);
  }
  assert.throws(() => lookup("../", "g00001"), /Unknown locale/);
  assert.equal(lookup("es-ES", "g00000"), undefined);
  assert.equal(lookup("es-ES", "g" + String(count + 1).padStart(5, "0")), undefined);
});

test("lookup only reads the selected part, even when other parts are absent", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "reference-lookup-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const tool = join(root, "tools", "reference.mjs");
  const base = join(root, "glossary", "reference");
  const part = join(base, "entries", "g00251");
  mkdirSync(join(root, "tools"));
  mkdirSync(part, { recursive: true });
  copyFileSync(fileURLToPath(new URL("../tools/reference.mjs", import.meta.url)), tool);
  const write = (path, value) => writeFileSync(path, JSON.stringify(value));
  write(join(base, "manifest.json"), { version: 1, source: "en-US",
    locales: ["en-US", "es-ES"], count: 251, partSize: 250 });
  const en = { term: "lantern", definition: "A light.", example: "Use a lantern.", distinction: "Not a candle." };
  const es = { term: "farol", definition: "Una luz.", example: "Usa un farol.", distinction: "No es una vela." };
  write(join(part, "index.json"), { g00251: { topic: "objects" } });
  write(join(part, "en-US.json"), { g00251: en });
  write(join(part, "es-ES.json"), { g00251: es });
  const { lookup: direct } = await import(pathToFileURL(tool).href);
  assert.deepEqual(direct("es-ES", "g00251"), {
    id: "g00251", topic: "objects", locale: "es-ES", english: en.term, ...es,
  });
  assert.equal(direct("es-ES", "g00252"), undefined);
});

test("exact-ID CLI returns one JSON entry and distinguishes not found from invalid input", () => {
  const cli = fileURLToPath(new URL("../tools/reference.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  const ok = run("--id", "ja-JP", "g00001");
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout), lookup("ja-JP", "g00001"));
  const absent = run("--id", "ja-JP", "g00000");
  assert.equal(absent.status, 1);
  assert.equal(absent.stdout, "");
  for (const args of [["--id", "ja-JP"], ["--id", "xx-XX", "g00001"], ["--id", "ja-JP", "../"]]) {
    const bad = run(...args);
    assert.equal(bad.status, 2, bad.stderr);
    assert.match(bad.stderr, /Usage|Unknown locale|Invalid concept ID/);
  }
  const old = run("ja-JP", "g00001");
  assert.equal(old.status, 0, old.stderr);
  assert.equal(old.stdout, ok.stdout);
});
