import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const fields = ["term", "definition", "example", "distinction"];
const targetPath = /^glossary\/reference\/entries\/g\d{5,}\/[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*\.json$/;
const usage = "Usage: node tools/reference-overlap.mjs CURRENT BASE HEAD [BASE HEAD ...]";

function git(root, args, input) {
  return execFileSync("git", args, {
    cwd: root, input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
}

function commit(root, ref) {
  return git(root, ["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"]).trim();
}

function sameKeys(a, b) {
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

// The reference uses one canonical JSON record per physical line.
function parseRows(text, path, expectedFields) {
  const lines = text.trimEnd().split(/\r?\n/);
  if (lines.shift() !== "{" || lines.pop() !== "}") throw new Error("Invalid reference file: " + path);
  const rows = new Map();
  for (const [i, line] of lines.entries()) {
    const comma = i < lines.length - 1 ? "," : "";
    let record;
    try { record = JSON.parse("{" + (comma ? line.slice(0, -1) : line) + "}"); }
    catch { throw new Error("Invalid reference row: " + path + " line " + (i + 2)); }
    const [id] = Object.keys(record);
    const value = record[id];
    if (!/^g\d{5,}$/.test(id) || rows.has(id) || !value || Array.isArray(value) ||
        !sameKeys(Object.keys(value), expectedFields) ||
        !expectedFields.every(field => typeof value[field] === "string") ||
        line !== "  " + JSON.stringify(id) + ": " + JSON.stringify(value) + comma) {
      throw new Error("Invalid reference row: " + path + " " + id);
    }
    rows.set(id, value);
  }
  return { text, rows };
}

function changedPaths(root, base, head) {
  const values = git(root, ["diff", "--no-renames", "--raw", "-z", base, head]).split("\0");
  values.pop();
  const paths = [];
  for (let i = 0; i < values.length; i += 2) {
    const [metadata, path] = values.slice(i, i + 2);
    const [oldMode, newMode, , , status] = metadata.split(" ");
    if (status !== "M" || oldMode !== ":100644" || newMode !== "100644" ||
        !targetPath.test(path) || path.endsWith("/en-US.json") || path.endsWith("/index.json")) {
      throw new Error("Not a translation-only reference change: " + path);
    }
    paths.push(path);
  }
  if (!paths.length) throw new Error("No reference changes: " + head);
  return paths;
}

function codeOf(path) {
  return path.split("/").at(-1).slice(0, -5);
}

function identity(path, id, field) {
  return { path, locale: codeOf(path), id, field };
}

function replaceRow(text, path, id, before, next) {
  const prefix = "  " + JSON.stringify(id) + ": ";
  const original = prefix + JSON.stringify(before);
  const replacement = prefix + JSON.stringify(next);
  if (text.split(original).length !== 2) throw new Error("Cannot locate reference row: " + path + " " + id);
  return text.replace(original, () => replacement);
}

/**
 * Read committed reference snapshots only. Never write a file, index or ref.
 * Values are compared in memory; the report contains IDs and proposed blob hashes,
 * not the glossary text.
 */
export function referenceOverlap(root, currentRef, baseHeadPairs) {
  if (!baseHeadPairs.length) throw new Error("Supply at least one base/head pair");
  const current = commit(root, currentRef);
  const proposals = baseHeadPairs.map(([base, head]) => ({
    base: commit(root, base), head: commit(root, head), changedFiles: 0, changedEntries: 0, changedFields: 0,
  }));
  if (new Set(proposals.map(p => p.head)).size !== proposals.length) throw new Error("Duplicate proposal head");
  const cache = new Map(), blobs = new Map();
  function read(ref, path, expectedFields = fields) {
    const key = ref + ":" + path;
    if (!cache.has(key)) {
      const oid = git(root, ["rev-parse", "--verify", "--end-of-options", key]).trim();
      const cacheKey = oid + ":" + expectedFields.join(",");
      if (!blobs.has(cacheKey)) {
        blobs.set(cacheKey, parseRows(git(root, ["cat-file", "blob", oid]), path, expectedFields));
      }
      cache.set(key, blobs.get(cacheKey));
    }
    return cache.get(key);
  }

  const changes = new Map(), entries = new Set();
  const sourceDrift = [], targetDrift = [], alreadyApplied = [];
  for (const [proposal, p] of proposals.entries()) {
    // A base must be the actual ancestor from which the proposed diff was made.
    try { git(root, ["merge-base", "--is-ancestor", p.base, p.head]); }
    catch { throw new Error("Proposal base is not an available ancestor: " + p.head); }
    const paths = changedPaths(root, p.base, p.head);
    p.changedFiles = paths.length;
    for (const path of paths) {
      const a = read(p.base, path), b = read(p.head, path), c = read(current, path);
      if (!sameKeys([...a.rows.keys()], [...b.rows.keys()]) ||
          !sameKeys([...a.rows.keys()], [...c.rows.keys()])) throw new Error("Reference ID inventory drift: " + path);
      const folder = path.slice(0, path.lastIndexOf("/") + 1);
      const sourceA = read(p.base, folder + "en-US.json"), sourceC = read(current, folder + "en-US.json");
      const indexA = read(p.base, folder + "index.json", ["topic"]), indexC = read(current, folder + "index.json", ["topic"]);
      let proposedText = a.text;
      for (const [id, old] of a.rows) {
        const next = b.rows.get(id), active = c.rows.get(id);
        const changed = fields.filter(field => old[field] !== next[field]);
        if (!changed.length) continue;
        proposedText = replaceRow(proposedText, path, id, old, next);
        p.changedEntries++;
        entries.add(path + "\0" + id);
        if (!sourceA.rows.has(id) || !sourceC.rows.has(id) || !indexA.rows.has(id) || !indexC.rows.has(id) ||
            JSON.stringify(sourceA.rows.get(id)) !== JSON.stringify(sourceC.rows.get(id)) ||
            JSON.stringify(indexA.rows.get(id)) !== JSON.stringify(indexC.rows.get(id))) {
          sourceDrift.push({ proposal: p.head, path, locale: codeOf(path), id });
        }
        for (const field of changed) {
          p.changedFields++;
          const key = path + "\0" + id + "\0" + field;
          if (!changes.has(key)) changes.set(key, []);
          changes.get(key).push({ proposal: p.head, old: old[field], next: next[field], path, id, field });
          if (active[field] === next[field]) alreadyApplied.push({ proposal: p.head, ...identity(path, id, field) });
          else if (active[field] !== old[field]) targetDrift.push({ proposal: p.head, ...identity(path, id, field) });
        }
      }
      if (proposedText !== b.text) throw new Error("Not a canonical field edit: " + path);
    }
  }

  const identical = [], conflicting = [];
  for (const edits of changes.values()) {
    if (edits.length < 2) continue;
    const { path, id, field } = edits[0];
    const target = edits.every(e => e.next === edits[0].next) ? identical : conflicting;
    target.push({ ...identity(path, id, field), proposals: edits.map(e => e.proposal) });
  }
  const canCompose = !sourceDrift.length && !targetDrift.length && !conflicting.length;
  const composedFiles = [];
  if (canCompose) {
    const fileEdits = new Map();
    for (const edits of changes.values()) {
      const { path, id, field, next } = edits[0];
      if (!fileEdits.has(path)) fileEdits.set(path, new Map());
      const rows = fileEdits.get(path);
      if (!rows.has(id)) rows.set(id, { ...read(current, path).rows.get(id) });
      rows.get(id)[field] = next;
    }
    for (const [path, rows] of [...fileEdits].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
      const snapshot = read(current, path);
      let text = snapshot.text;
      for (const [id, next] of rows) {
        text = replaceRow(text, path, id, snapshot.rows.get(id), next);
      }
      const blob = git(root, ["hash-object", "--stdin"], text).trim();
      composedFiles.push({ path, blob });
    }
  }

  return {
    current, proposals, distinctEntries: entries.size, distinctFields: changes.size,
    identical, conflicting, sourceDrift, targetDrift, alreadyApplied, canCompose, composedFiles,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [current, ...revisions] = process.argv.slice(2);
  if (current === "--help") console.log(usage);
  else if (!current || !revisions.length || revisions.length % 2) {
    console.error(usage);
    process.exitCode = 2;
  } else {
    try {
      const pairs = [];
      for (let i = 0; i < revisions.length; i += 2) pairs.push(revisions.slice(i, i + 2));
      const report = referenceOverlap(process.cwd(), current, pairs);
      console.log(JSON.stringify(report, null, 2));
      if (!report.canCompose) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
