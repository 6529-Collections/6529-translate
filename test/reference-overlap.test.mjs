import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { referenceOverlap } from "../tools/reference-overlap.mjs";

const part = "glossary/reference/entries/g00001/";
const target = part + "es-ES.json";
const source = part + "en-US.json";
const index = part + "index.json";
const en = {
  g00001: { term: "red", definition: "A color.", example: "A red hat.", distinction: "Not blue." },
  g00002: { term: "green", definition: "A color.", example: "A leaf.", distinction: "Not red." },
};
const es = {
  g00001: { term: "rojo", definition: "Un color.", example: "Un sombrero rojo.", distinction: "No azul." },
  g00002: { term: "verde", definition: "Un color.", example: "Una hoja.", distinction: "No rojo." },
};
const topics = { g00001: { topic: "art" }, g00002: { topic: "art" } };

function rows(value) {
  return "{\n" + Object.entries(value).map(([id, record]) =>
    "  " + JSON.stringify(id) + ": " + JSON.stringify(record)).join(",\n") + "\n}\n";
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "reference-overlap-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, {
    cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  mkdirSync(join(root, part), { recursive: true });
  const write = (path, data) => writeFileSync(join(root, path), rows(data), "utf8");
  function save(name) {
    git("add", ".");
    git("commit", "-qm", name);
    return git("rev-parse", "HEAD");
  }
  write(target, es);
  write(source, en);
  write(index, topics);
  const base = save("Base");
  function proposal(from, path, value) {
    git("checkout", "--detach", from);
    write(path, value);
    return save("Change");
  }
  return { root, git, base, proposal, write, save };
}

function edit(records, id, fields) {
  return { ...records, [id]: { ...records[id], ...fields } };
}

test("different construction bases and disjoint fields compose to an exact blob without writes", t => {
  const f = fixture(t);
  const first = f.proposal(f.base, target, edit(es, "g00001", { term: "color rojo" }));
  const active = edit(es, "g00002", { example: "Una hoja verde." });
  const current = f.proposal(f.base, target, active);
  const second = f.proposal(current, target, edit(active, "g00001", { definition: "Un tono literal $&." }));
  const before = f.git("status", "--porcelain");
  const head = f.git("rev-parse", "HEAD");
  const report = referenceOverlap(f.root, current, [[f.base, first], [current, second]]);
  assert.equal(report.canCompose, true);
  assert.equal(report.distinctEntries, 1);
  assert.equal(report.distinctFields, 2);
  const combined = edit(active, "g00001", { term: "color rojo", definition: "Un tono literal $&." });
  const hash = execFileSync("git", ["hash-object", "--stdin"], {
    cwd: f.root, encoding: "utf8", input: rows(combined),
  }).trim();
  assert.deepEqual(report.composedFiles, [{ path: target, blob: hash }]);
  assert.equal(f.git("status", "--porcelain"), before);
  assert.equal(f.git("rev-parse", "HEAD"), head);
  assert.doesNotMatch(JSON.stringify(report), /color rojo|Un tono/);
});

test("duplicate value proposals and incompatible proposals are distinguished", t => {
  const f = fixture(t);
  const first = f.proposal(f.base, target, edit(es, "g00001", { term: "color rojo" }));
  const intermediate = f.proposal(f.base, target, edit(es, "g00002", { example: "Una hoja verde." }));
  const second = f.proposal(intermediate, target,
    edit(edit(es, "g00002", { example: "Una hoja verde." }), "g00001", { term: "color rojo" }));
  const opposite = f.proposal(f.base, target, edit(es, "g00001", { term: "otro tono" }));
  let report = referenceOverlap(f.root, f.base, [[f.base, first], [intermediate, second]]);
  assert.equal(report.canCompose, true);
  assert.equal(report.identical.length, 1);
  assert.equal(report.conflicting.length, 0);
  report = referenceOverlap(f.root, f.base, [[f.base, first], [f.base, opposite]]);
  assert.equal(report.canCompose, false);
  assert.equal(report.conflicting.length, 1);
  assert.deepEqual(report.composedFiles, []);
  report = referenceOverlap(f.root, first, [[f.base, first]]);
  assert.equal(report.canCompose, true);
  assert.equal(report.alreadyApplied.length, 1);
});

test("source, topic and target drift suppress composition hashes", t => {
  const f = fixture(t);
  const first = f.proposal(f.base, target, edit(es, "g00001", { term: "color rojo" }));
  const current = f.proposal(f.base, source, edit(en, "g00001", { definition: "A warm color." }));
  f.write(index, { ...topics, g00001: { topic: "games" } });
  f.write(target, edit(es, "g00001", { term: "escarlata" }));
  const drift = f.save("Change source, topic and target");
  const report = referenceOverlap(f.root, drift, [[f.base, first]]);
  assert.equal(report.canCompose, false);
  assert.equal(report.sourceDrift.length, 1);
  assert.equal(report.targetDrift.length, 1);
  assert.deepEqual(report.composedFiles, []);
  assert.equal(referenceOverlap(f.root, current, [[f.base, first]]).sourceDrift.length, 1);
});

test("source changes and duplicate heads are rejected as invalid input", t => {
  const f = fixture(t);
  const first = f.proposal(f.base, target, edit(es, "g00001", { term: "color rojo" }));
  const mixed = f.proposal(f.base, source, edit(en, "g00001", { definition: "A warm color." }));
  assert.throws(() => referenceOverlap(f.root, f.base, [[f.base, mixed]]), /translation-only/);
  assert.throws(() => referenceOverlap(f.root, f.base, [[f.base, first], [f.base, first]]), /Duplicate proposal/);
});

test("CLI exit codes and invalid rows are reported without printing their text", t => {
  const f = fixture(t);
  const first = f.proposal(f.base, target, edit(es, "g00001", { term: "color rojo" }));
  const other = f.proposal(f.base, target, edit(es, "g00001", { term: "otro tono" }));
  const tool = fileURLToPath(new URL("../tools/reference-overlap.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [tool, ...args], { cwd: f.root, encoding: "utf8" });
  const conflict = run(f.base, f.base, first, f.base, other);
  assert.equal(conflict.status, 1);
  assert.equal(JSON.parse(conflict.stdout).canCompose, false);
  assert.equal(run(f.base, f.base).status, 2);
  f.git("checkout", "--detach", f.base);
  writeFileSync(join(f.root, target), '{\n  "g00001": {"term":"fictional sentinel",broken}\n}\n');
  const malformed = f.save("Malformed row");
  const bad = run(f.base, f.base, malformed);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Invalid reference row/);
  assert.doesNotMatch(bad.stderr, /fictional sentinel/);
  f.git("checkout", "--detach", f.base);
  writeFileSync(join(f.root, target), rows(es) + "\n");
  const formattingOnly = f.save("Formatting only");
  assert.throws(() => referenceOverlap(f.root, f.base, [[f.base, formattingOnly]]), /Not a canonical field edit/);
  f.git("checkout", "--detach", f.base);
  f.git("update-index", "--chmod=+x", target);
  f.git("commit", "-qm", "Mode change");
  const modeChange = f.git("rev-parse", "HEAD");
  assert.throws(() => referenceOverlap(f.root, f.base, [[f.base, modeChange]]), /translation-only/);
});
