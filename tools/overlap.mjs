// Report overlapping translation edits between committed proposals at a common base.
// This is an ID-level report, not a merge or a substitute for catalog validation.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { catalogRoot } from "./catalog.mjs";

const usage = "Usage: node tools/overlap.mjs CATALOG BASE HEAD HEAD [HEAD ...] [--json]";
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (value, key) => Object.hasOwn(value, key) ? value[key] : undefined;
const keys = (...values) => [...new Set(values.flatMap(value => Object.keys(value)))].sort();

export function reportOverlap({ catalog, base, heads, cwd = process.cwd() }) {
  catalogRoot(catalog);
  assert.ok(Array.isArray(heads) && heads.length >= 2, "Choose at least two proposal revisions");
  const git = (args, directory = cwd) => execFileSync("git", args, {
    cwd: directory, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"],
  });
  const root = git(["rev-parse", "--show-toplevel"]).trim();
  const commit = ref => {
    try {
      return git(["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"], root).trim();
    } catch {
      throw new Error("Cannot resolve local commit " + ref);
    }
  };
  const baseCommit = commit(base);
  const proposals = heads.map(commit);
  assert.equal(new Set(proposals).size, proposals.length, "Choose distinct proposal revisions");
  assert.ok(!proposals.includes(baseCommit), "A proposal must differ from the base");
  const folder = "catalogs/" + catalog + "/";
  const read = (ref, file) => {
    const path = folder + file;
    let value;
    try {
      value = JSON.parse(git(["show", ref + ":" + path], root));
    } catch {
      throw new Error("Cannot read JSON file " + path + " at " + ref);
    }
    assert.ok(object(value), "Expected a JSON object in " + path);
    return value;
  };
  const source = read(baseCommit, "en-US.json");
  const manifest = read(baseCommit, "manifest.json");
  read(baseCommit, "context.json");
  assert.equal(manifest.source, "en-US", "Expected an en-US source manifest");
  assert.ok(object(manifest.locales) && Object.hasOwn(manifest.locales, "en-US"), "Invalid locale inventory");

  const baseFiles = new Map();
  const edits = new Map();
  const reports = [];
  function catalogEntries(ref, file) {
    const data = read(ref, file);
    for (const [id, text] of Object.entries(data)) {
      assert.ok(Object.hasOwn(source, id), "Unknown source ID " + file + " " + id);
      assert.equal(typeof text, "string", "Expected message text " + file + " " + id);
    }
    return data;
  }

  for (const head of proposals) {
    try {
      git(["merge-base", "--is-ancestor", baseCommit, head], root);
    } catch {
      throw new Error("Base is not a known ancestor of " + head + "; fetch the common history");
    }
    const changed = git(["diff", "--no-renames", "--name-only", "-z", baseCommit, head, "--", folder], root)
      .split("\0").filter(Boolean);
    let changedIds = 0;
    const locales = [];
    for (const path of changed) {
      const file = path.slice(folder.length);
      assert.ok(!["en-US.json", "context.json", "manifest.json"].includes(file),
        "Source, context or manifest changed in " + head + ": " + file);
      const locale = file.endsWith(".json") ? file.slice(0, -5) : "";
      assert.ok(Object.hasOwn(manifest.locales, locale), "Not an existing locale file: " + path);
      if (!baseFiles.has(file)) baseFiles.set(file, catalogEntries(baseCommit, file));
      const before = baseFiles.get(file);
      const after = catalogEntries(head, file);
      let count = 0;
      for (const id of keys(before, after)) {
        const old = own(before, id);
        const next = own(after, id);
        if (old === next) continue;
        const key = JSON.stringify([locale, id]);
        if (!edits.has(key)) edits.set(key, { locale, id, changes: [] });
        edits.get(key).changes.push({ commit: head, value: next });
        count++;
      }
      if (count) locales.push({ locale, changedIds: count });
      changedIds += count;
    }
    reports.push({ commit: head, changedIds, locales });
  }

  const identical = [];
  const conflicting = [];
  for (const key of [...edits.keys()].sort()) {
    const { locale, id, changes } = edits.get(key);
    if (changes.length < 2) continue;
    // A missing property differs from a present string, including a string
    // identical to en-US. Keep sparse UK override additions/removals visible.
    const overlap = { locale, id, commits: changes.map(change => change.commit) };
    (changes.every(change => change.value === changes[0].value) ? identical : conflicting).push(overlap);
  }

  return {
    catalog, base: baseCommit, proposals: reports, distinctChangedIds: edits.size, identical, conflicting,
  };
}

function run(args) {
  const json = args.includes("--json");
  const positionals = args.filter(arg => arg !== "--json");
  assert.ok(positionals.length >= 4 && !positionals.some(arg => arg.startsWith("-")),
    usage);
  assert.ok(args.length - positionals.length <= 1, "Use --json once");
  const [catalog, base, ...heads] = positionals;
  const report = reportOverlap({ catalog, base, heads });
  if (json) return JSON.stringify(report, null, 2);
  return [
    `Catalog: ${report.catalog}; common base: ${report.base}`,
    ...report.proposals.map(({ commit, changedIds }) => `${commit}: ${changedIds} changed locale/ID pairs`),
    `Distinct changed locale/ID pairs: ${report.distinctChangedIds}`,
    `Identical overlapping edits: ${report.identical.length}`,
    ...report.identical.map(({ locale, id, commits }) => `  ${locale} ${id}: ${commits.join(", ")}`),
    `Conflicting overlapping edits: ${report.conflicting.length}`,
    ...report.conflicting.map(({ locale, id, commits }) => `  ${locale} ${id}: ${commits.join(", ")}`),
    "ID-level report only; check Git mergeability, other files and catalog validation separately.",
  ].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message + "\n" + usage);
    process.exitCode = 1;
  }
}
