import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { makeBrief } from "../tools/brief.mjs";

const script = fileURLToPath(new URL("../tools/brief.mjs", import.meta.url));
const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const run = (...args) => spawnSync(process.execPath, [script, ...args], {
  encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
});
const session = "chainIdentity.session.";

test("a brief without a prefix keeps its shape, content and CLI output", () => {
  for (const [locale, catalog] of [["tr-TR", "sitewide"], ["en-GB", "sitewide"], ["en-GB", "artwork-share"], ["pt-BR"]]) {
    const directory = "catalogs/" + (catalog ?? "header-search") + "/";
    const expected = {
      target: locale,
      brief: read("BRIEF.md").trim(),
      glossary: JSON.parse(read("glossary/terms.json")),
      context: JSON.parse(read(directory + "context.json")),
      source: JSON.parse(read(directory + "en-US.json")),
      current: JSON.parse(read(directory + locale + ".json")),
      inheritsSource: locale === "en-GB",
    };
    // Compare serialized text so that a change in key order also fails.
    const text = JSON.stringify(expected, null, 2);
    assert.ok(JSON.stringify(makeBrief(locale, catalog), null, 2) === text, locale);
    const result = run(...[locale, catalog].filter(Boolean));
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout === text + "\n", locale + " CLI");
  }
});

test("an exact group returns only its messages with the shared guidance", () => {
  const full = makeBrief("tr-TR", "sitewide");
  const brief = makeBrief("tr-TR", "sitewide", { prefix: session });
  const ids = Object.keys(full.source).filter((id) => id.startsWith(session));
  assert.ok(ids.includes(session + "heading"));
  assert.deepEqual(Object.keys(brief.source), ids);
  assert.deepEqual(Object.keys(brief.current), ids);
  for (const id of ids) {
    assert.equal(brief.source[id], full.source[id]);
    assert.equal(brief.current[id], full.current[id]);
  }
  assert.equal(brief.prefix, session);
  assert.equal(brief.brief, full.brief);
  assert.deepEqual(brief.glossary, full.glossary);
  assert.equal(brief.context.usage, full.context.usage);
  assert.equal(Object.hasOwn(brief, "origin"), false);

  const result = run("tr-TR", "sitewide", "--prefix", session);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.equal(result.stdout, JSON.stringify(brief, null, 2) + "\n");
});

test("a broad group spans screens and keeps their notes in source order", () => {
  const full = makeBrief("tr-TR", "sitewide");
  const brief = makeBrief("tr-TR", "sitewide", { prefix: "chainIdentity." });
  const ids = Object.keys(full.source).filter((id) => id.startsWith("chainIdentity."));
  assert.ok(ids.some((id) => id.startsWith(session)) && ids.some((id) => id.startsWith("chainIdentity.wallets.")));
  assert.deepEqual(Object.keys(brief.source), ids);
  assert.deepEqual(Object.keys(brief.current), ids);

  const notes = Object.keys(brief.context.controlGroups);
  assert.deepEqual([...notes].sort(),
    Object.keys(full.context.controlGroups).filter((id) => id.startsWith("chainIdentity.")).sort());
  const position = (note) => ids.findIndex((id) => id === note || id.startsWith(note + "."));
  const positions = notes.map(position);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});

test("a narrow prefix keeps notes for its parent group and drops unrelated ones", () => {
  const { context } = makeBrief("de-DE", "sitewide", { prefix: "profileCms.interactive.look" });
  assert.deepEqual(Object.keys(context.controlGroups), ["profileCms.interactive"]);
  assert.deepEqual(Object.keys(makeBrief("de-DE", "sitewide", { prefix: "waves.streamControls.peer." }).context.areas), ["waves"]);

  const id = "ai.models.howToRead.memory";
  assert.deepEqual(Object.keys(makeBrief("de-DE", "sitewide", { prefix: id }).context.protectedParts), [id]);

  const saving = makeBrief("de-DE", "artwork-share", { prefix: "saveToDevice.f" }).context;
  assert.deepEqual(saving.additionalKeys, ["saveToDevice.failed"]);
  assert.ok(Object.keys(saving.notes).every((key) => key === "saveToDevice.failed"));
  assert.ok(saving.parameters.title);
});

test("UK briefs separate explicit entries from inherited US wording", () => {
  const prefix = "chainIdentity.profile.";
  const { source, current, origin, inheritsSource } = makeBrief("en-GB", "sitewide", { prefix });
  assert.equal(inheritsSource, true);
  assert.deepEqual(Object.keys(origin), Object.keys(source));
  assert.deepEqual(new Set(Object.values(origin)), new Set(["explicit", "inherited"]));
  for (const id of Object.keys(source)) {
    assert.equal(origin[id], Object.hasOwn(current, id) ? "explicit" : "inherited", id);
  }

  // An explicit entry can match US English and is still an explicit choice.
  const same = "desktop.home.playArtwork";
  const matching = makeBrief("en-GB", "sitewide", { prefix: same });
  assert.equal(matching.current[same], matching.source[same]);
  assert.equal(matching.origin[same], "explicit");

  const inherited = makeBrief("en-GB", "sitewide", { prefix: session });
  assert.deepEqual(inherited.current, {});
  assert.ok(Object.values(inherited.origin).every((value) => value === "inherited"));

  const search = makeBrief("en-GB", "header-search", { prefix: "headerSearch." });
  assert.deepEqual(Object.keys(search.origin).filter((id) => search.origin[id] === "explicit").sort(),
    Object.keys(search.current).sort());

  // These UK files repeat US English in full while their status is inherited.
  for (const [catalog, start] of [["artwork-share", "artworkShare."], ["page-share", "headerShare."]]) {
    const copied = makeBrief("en-GB", catalog, { prefix: start });
    assert.deepEqual(copied.current, copied.source);
    assert.ok(Object.values(copied.origin).every((value) => value === "inherited"), catalog);
  }
});

test("a prefix that matches nothing reports the catalog and prefix", () => {
  const message = 'No message IDs in sitewide start with "chainIdentity.sesion."';
  assert.throws(() => makeBrief("tr-TR", "sitewide", { prefix: "chainIdentity.sesion." }), { message });
  const result = run("tr-TR", "sitewide", "--prefix", "chainIdentity.sesion.");
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.ok(result.stderr.startsWith(message + "\nUsage: "));
});

test("invalid arguments fail with a short message and usage", () => {
  for (const prefix of ["", " ", null, 5]) {
    assert.throws(() => makeBrief("tr-TR", "sitewide", { prefix }), /as the prefix/);
  }
  for (const [args, message] of [
    [[], /Choose a locale/],
    [["xx-XX", "sitewide"], /Choose a locale/],
    [["tr-TR", "unknown"], /Unknown catalog unknown/],
    [["tr-TR", "sitewide", session], /Unexpected argument chainIdentity\.session\./],
    [["tr-TR", "sitewide", "--prefix"], /--prefix/],
    [["tr-TR", "sitewide", "--prefix="], /as the prefix/],
    [["tr-TR", "sitewide", "--prefix", "a.", "--prefix", "b."], /Use --prefix once/],
    [["tr-TR", "sitewide", "--prefx", session], /Unknown option '--prefx'/],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 1, args.join(" "));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, message);
    assert.match(result.stderr, /^Usage: node tools\/brief\.mjs/mu);
    assert.doesNotMatch(result.stderr, /^\s+at /mu);
  }
});
