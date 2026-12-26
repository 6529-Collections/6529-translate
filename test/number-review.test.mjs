import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { reviewCandidates } from "../tools/number-review.mjs";

test("lists uncommon literal number words once per source ID, in source order within the message", () => {
  const source = {
    "z.last": "A million records, a hundredth part and forty-seven transactions.",
    "a.first": "Read TWELVE, twenty-first, thirty one, ninety\u2011nine and fourteen.",
    "m.example": "Eleven and eleven; thousands of records.",
  };
  assert.deepEqual(reviewCandidates("sitewide", source), [
    { catalog: "sitewide", id: "a.first", words: ["TWELVE", "twenty-first", "thirty one", "ninety\u2011nine", "fourteen"] },
    { catalog: "sitewide", id: "m.example", words: ["Eleven", "eleven", "thousands"] },
    { catalog: "sitewide", id: "z.last", words: ["million", "hundredth", "forty-seven"] },
  ]);
});

test("ignores common small number words, placeholders, digits and embedded word fragments", () => {
  const source = {
    "example.empty": "One first second ten 47 {fourteen} {fixed0} millionaire hundredfold xforty forty2 forty_name.",
    "example.cue": "Rounded to the thousand.",
    "other.cue": "The first fourteen digits.",
  };
  assert.deepEqual(reviewCandidates("sitewide", source, "example."), [
    { catalog: "sitewide", id: "example.cue", words: ["thousand"] },
  ]);
  assert.deepEqual(reviewCandidates("sitewide", source, "missing."), []);
});

test("CLI reads only manifest-selected source, filters and distinguishes empty results from bad scope", (t) => {
  const root = mkdtempSync(join(tmpdir(), "number-review-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ["garden", "shed"]) {
    mkdirSync(join(root, name));
    const write = (file, value) => writeFileSync(join(root, name, file + ".json"), JSON.stringify(value));
    write("manifest", { source: "en-US", locales: { "en-US": {}, "xx-XX": {} } });
    write("en-US", { "tools.save": "Save", "tools.count": "Count fourteen baskets" });
    // The locale in the manifest deliberately has no file: this is a source-only report.
  }
  const cli = fileURLToPath(new URL("../tools/number-review.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, "--root", root, ...args], { encoding: "utf8" });
  const candidate = run("--catalog", "shed", "--prefix", "tools.count", "--json");
  assert.equal(candidate.status, 0, candidate.stderr);
  assert.deepEqual(JSON.parse(candidate.stdout), [
    { catalog: "shed", id: "tools.count", words: ["fourteen"] },
  ]);
  const all = run("--json");
  assert.equal(all.status, 0, all.stderr);
  assert.deepEqual(JSON.parse(all.stdout).map(({ catalog }) => catalog), ["garden", "shed"]);
  assert.equal(run("--json").stdout, all.stdout);
  assert.match(run("--catalog", "garden").stdout, /garden tools\.count: fourteen[\s\S]*1 source review candidates/);
  const empty = run("--catalog", "shed", "--prefix", "tools.save", "--json");
  assert.equal(empty.status, 0, empty.stderr);
  assert.deepEqual(JSON.parse(empty.stdout), []);
  const wrongCatalog = run("--catalog", "unknown");
  assert.equal(wrongCatalog.status, 1);
  assert.match(wrongCatalog.stderr, /Unknown catalog/);
  const wrongPrefix = run("--catalog", "shed", "--prefix", "not-a-real-message");
  assert.equal(wrongPrefix.status, 1);
  assert.match(wrongPrefix.stderr, /No source message matches prefix/);
  assert.match(run("--help").stdout, /not an automatic fix/);
});
