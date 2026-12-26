import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { labelCollisions, referenceLabelReport } from "../tools/reference-labels.mjs";

const row = (id, topic, english, term) => ({ id, topic, english, term });

test("compatibility and case equivalents group without dropping accents or punctuation", () => {
  const rows = [row("g00004", "art", "accent omitted", "cafe"),
    row("g00002", "social", "second", "CAFE\u0301"), row("g00003", "art", "punctuation", "café!"),
    row("g00001", "art", "first", " Café "), row("g00005", "art", "third", "ＣＡＦÉ")];
  const report = labelCollisions(rows, "es-ES");
  assert.equal(report.concepts, 5);
  assert.equal(report.candidates, 3);
  assert.deepEqual(report.groups, [{ label: "café", members: [rows[3], rows[1], rows[4]] }]);
});

test("topic filter retains the other-topic members of a collision", () => {
  const rows = [row("g00001", "art", "work", "obra"), row("g00002", "social", "project", "obra"),
    row("g00003", "social", "single", "único"), row("g00004", "social", "one", "uno"),
    row("g00005", "social", "first", "uno")];
  assert.equal(labelCollisions(rows, "es-ES").groups.length, 2);
  const result = labelCollisions(rows, "es-ES", "art");
  assert.deepEqual(result.groups, [{ label: "obra", members: rows.slice(0, 2) }]);
  assert.equal(result.candidates, 2);
  assert.deepEqual(labelCollisions(rows, "es-ES", "games").groups, []);
});

test("locale-specific casing and stable numeric ID order are preserved", () => {
  const rows = [row("g100000", "art", "late", "I"), row("g00001", "art", "early", "ı"),
    row("g99999", "art", "middle", "I"), row("g00002", "art", "separate", "i")];
  const result = labelCollisions(rows, "tr-TR");
  assert.deepEqual(result.groups[0].members.map(x => x.id), ["g00001", "g99999", "g100000"]);
  assert.throws(() => labelCollisions([rows[0], rows[0]], "tr-TR"), /Invalid or duplicate/);
  assert.throws(() => labelCollisions([row("g00001", "art", "blank", " ")], "tr-TR"), /Invalid or duplicate/);
});

test("real corpus and CLI distinguish empty results from invalid locale or topic", () => {
  const report = referenceLabelReport("en-US");
  assert(report.concepts > 0);
  assert.deepEqual(report.groups, []);
  assert.equal(report.candidates, 0);
  const tool = fileURLToPath(new URL("../tools/reference-labels.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [tool, ...args], { encoding: "utf8" });
  assert.equal(run("--help").status, 0);
  assert.equal(run().status, 2);
  assert.equal(run("not-a-locale").status, 2);
  assert.equal(run("es-ES", "--topic", "no-such-topic").status, 2);
  assert.equal(run("es-ES", "--topic").status, 2);
  const actual = run("es-ES", "--topic", "art");
  assert.equal(actual.status, 0, actual.stderr);
  const parsed = JSON.parse(actual.stdout);
  assert.equal(parsed.concepts, report.concepts);
  assert.equal(parsed.topic, "art");
  assert(parsed.groups.every(g => g.members.some(x => x.topic === "art")));
});
