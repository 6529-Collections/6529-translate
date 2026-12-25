import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { reportOverlap } from "../tools/overlap.mjs";

const script = fileURLToPath(new URL("../tools/overlap.mjs", import.meta.url));

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "translation-overlap-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const catalog = "header-search";
  const folder = join(cwd, "catalogs", catalog);
  mkdirSync(folder, { recursive: true });
  const write = (file, value) => writeFileSync(join(folder, file), JSON.stringify(value, null, 2) + "\n");
  const source = { "sample.first": "First", "sample.last": "Last", "sample.shared": "Shared", "sample.conflict": "Conflict" };
  const german = { "sample.first": "Erste", "sample.last": "Letzte", "sample.shared": "Gemeinsam", "sample.conflict": "Konflikt" };
  const uk = { "sample.first": "First" };
  git("init", "-q");
  write("en-US.json", source);
  write("context.json", { prefix: "sample." });
  write("manifest.json", {
    source: "en-US", locales: { "en-US": { status: "source" }, "de-DE": { status: "draft" }, "en-GB": { status: "inherited" } },
  });
  write("de-DE.json", german);
  write("en-GB.json", uk);
  function save(message) {
    git("add", ".");
    git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgSign=false", "commit", "-qm", message);
    return git("rev-parse", "HEAD");
  }
  const base = save("base");
  function proposal(name, files, parent = base) {
    git("checkout", "-q", "--detach", parent);
    for (const [file, data] of Object.entries(files)) write(file, data);
    return save(name);
  }
  const left = proposal("left", {
    "de-DE.json": { ...german, "sample.first": "A-only", "sample.shared": "Both", "sample.conflict": "Different-A" },
    "en-GB.json": {},
  });
  const right = proposal("right", {
    "de-DE.json": { ...german, "sample.last": "B-only", "sample.shared": "Both", "sample.conflict": "Different-B" },
    "en-GB.json": { "sample.first": "UK explicit different", "sample.last": "Last" },
  });
  const report = heads => reportOverlap({ catalog, base, heads, cwd });
  return { cwd, catalog, git, write, german, source, base, left, right, proposal, report };
}

test("disjoint IDs, identical edits and conflicts are distinct, with no message text", t => {
  const f = fixture(t);
  const report = f.report([f.left, f.right]);
  assert.deepEqual(report.proposals.map(p => p.changedIds), [4, 5]);
  assert.equal(report.distinctChangedIds, 6);
  assert.deepEqual(report.identical, [{ locale: "de-DE", id: "sample.shared", commits: [f.left, f.right] }]);
  assert.deepEqual(report.conflicting, [
    { locale: "de-DE", id: "sample.conflict", commits: [f.left, f.right] },
    { locale: "en-GB", id: "sample.first", commits: [f.left, f.right] },
  ]);
  assert.doesNotMatch(JSON.stringify(report), /A-only|B-only|Different-A|UK explicit different/);
  // Sparse override additions equal to source count as file edits.
  assert.deepEqual(report.proposals[1].locales, [
    { locale: "de-DE", changedIds: 3 }, { locale: "en-GB", changedIds: 2 },
  ]);
});

test("three proposals include a repeated deletion and classify any divergent edit once", t => {
  const f = fixture(t);
  const third = f.proposal("third", {
    "de-DE.json": { ...f.german, "sample.shared": "Third" }, "en-GB.json": {},
  });
  const report = f.report([f.left, f.right, third]);
  assert.equal(report.distinctChangedIds, 6);
  assert.deepEqual(report.identical, []);
  assert.deepEqual(report.conflicting.find(item => item.id === "sample.shared").commits, [f.left, f.right, third]);
  const deletions = f.report([f.left, third]);
  assert.ok(deletions.identical.some(item => item.locale === "en-GB" && item.id === "sample.first"));
});

test("source, context and manifest drift prevent misleading comparisons", t => {
  const f = fixture(t);
  for (const [file, value] of Object.entries({
    "en-US.json": { ...f.source, "sample.first": "Changed" },
    "context.json": { prefix: "other." },
    "manifest.json": { source: "en-US", locales: {} },
  })) {
    const head = f.proposal(file, { [file]: value });
    assert.throws(() => f.report([f.left, head]), /Source, context or manifest changed/);
  }
  const unknown = f.proposal("unknown", { "fr-FR.json": f.german });
  assert.throws(() => f.report([f.left, unknown]), /Not an existing locale file/);
});

test("unknown and duplicate revisions fail; comparison ignores the working tree", t => {
  const f = fixture(t);
  assert.throws(() => f.report([f.left, f.left]), /distinct proposal/);
  assert.throws(() => f.report([f.left, "no-such-commit"]), /Cannot resolve local commit/);
  assert.throws(() => reportOverlap({
    catalog: f.catalog, base: f.left, heads: [f.right, f.base], cwd: f.cwd,
  }), /not a known ancestor/);
  const expected = f.report([f.left, f.right]);
  f.write("de-DE.json", { "working-only": "Ignored" });
  const state = f.git("status", "--porcelain");
  assert.deepEqual(f.report([f.left, f.right]), expected);
  assert.equal(f.git("status", "--porcelain"), state);
  const args = [script, f.catalog, f.base, f.left, f.right];
  const text = execFileSync(process.execPath, args, { cwd: f.cwd, encoding: "utf8" });
  assert.match(text, /Conflicting overlapping edits: 2/);
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, [...args, "--json"], {
    cwd: join(f.cwd, "catalogs"), encoding: "utf8",
  })), expected);
});
