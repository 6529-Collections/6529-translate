import test from "node:test";
import assert from "node:assert/strict";
import { discovery } from "../site/discovery.mjs";
import { suggestion } from "../site/contribute.mjs";
import { json, base } from "../site/data.mjs";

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
  assert(task.source.includes(commit + "/" + task.file));
  assert(task.issues.includes(task.id) && task.pulls.includes(task.id));
  assert(files["llms.txt"].includes(host + "/agents.json"));
  assert(files["llms-full.txt"].includes("SECURITY.md"));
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
  const url = new URL(draft.href);
  assert.equal(url.protocol, "mailto:");
  assert.equal(url.pathname, "support@6529.io");
  assert.deepEqual([...url.searchParams.keys()], ["subject", "body"]);
  assert.equal(url.hash, "");
  assert.equal(url.searchParams.get("body"), draft.body);
  assert(
    draft.body.includes(commit) && draft.body.includes("g00124?lang=ja-JP"),
  );
  assert(draft.body.endsWith(note.replaceAll("\n", "\r\n")));
});
