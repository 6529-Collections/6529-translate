import test from "node:test";
import assert from "node:assert/strict";
import { discovery } from "../site/discovery.mjs";
import { suggestion } from "../site/contribute.mjs";
import { json, base, concept } from "../site/data.mjs";
import { route } from "../site/views.mjs";

const commit = "b".repeat(40);
test("An agent can locate the exact translation, source, and existing work from its task", () => {
  const host = "https://example.org";
  const m = {
    commit,
    count: 15000,
    partSize: 250,
    languages: { "ja-JP": {} },
    topics: { names: {} },
    protocols: { ens: {} },
    queue: { "ja-JP": ["g00124"] },
    codes: { 123: "names" },
  };
  const files = discovery(m, host, "/assets/" + commit, ["g00001"]);
  const [task] = files["tasks.json"].tasks;
  assert.equal(files["tasks.json"].commit, files["agents.json"].commit);
  assert.equal(task.id, "g00124");
  assert.equal(task.file, base + "entries/g00001/ja-JP.json");
  assert(json(task.file)[task.id].term);
  assert.equal(
    task.translation,
    host + "/assets/" + commit + "/data/g00001/ja-JP.json",
  );
  assert(task.edit.includes("/edit/main/" + task.file));
  assert(
    new URL(task.openIssue).searchParams.get("title").includes(task.locale),
  );
  assert(task.source.includes(commit + "/" + task.file));
  assert(task.issues.includes(task.id) && task.pulls.includes(task.id));
  assert(files["llms.txt"].includes(host + "/agents.json"));
  assert(files["llms-full.txt"].includes("SECURITY.md"));
});
test("A partial batch after the original edition is addressable through its last entry", () => {
  const count = 15002;
  const partSize = 250;
  const folders = Array.from({ length: 61 }, (_, i) =>
    concept(i * partSize + 1),
  );
  const m = {
    commit,
    count,
    partSize,
    languages: { "ja-JP": {} },
    topics: { names: {} },
    protocols: {},
    queue: { "ja-JP": ["g15000", "g15001", "g15002"] },
    codes: { 14999: "names", 15000: "names", 15001: "names" },
  };
  const files = discovery(m, "https://example.org", "/assets/" + commit, folders);
  assert.equal(files["agents.json"].count, count);
  assert.deepEqual(files["agents.json"].batches, folders);
  assert.deepEqual(
    files["tasks.json"].tasks.map((task) =>
      task.source.split("/entries/").at(-1),
    ),
    ["g14751/ja-JP.json#L251", "g15001/ja-JP.json#L2", "g15001/ja-JP.json#L3"],
  );
  assert.deepEqual(route("/term/g15002", m), ["term", "g15002"]);
  assert.equal(route("/term/g15003", m)[0], "404");
});
test("Suggestions preserve Unicode and line breaks without adding recipients or headers", () => {
  const note = "漢字 &bcc=example@example.org\nCc: test\n#fragment";
  const draft = suggestion({
    id: "g00124",
    commit,
    term: "resolver",
    locale: "ja-JP",
    comment: note,
  });
  assert.deepEqual(Object.keys(draft), ["body"]);
  assert(
    draft.body.includes(commit) && draft.body.includes("g00124?lang=ja-JP"),
  );
  assert(draft.body.endsWith(note.replaceAll("\n", "\r\n")));
});
