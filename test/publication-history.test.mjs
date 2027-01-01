import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// app.mjs starts the entire site on import. Exercise its actual reader in
// isolation with a queue of receipts and only the DOM operations it uses.
const source = readFileSync(new URL("../site/app.mjs", import.meta.url), "utf8");
const reader = source.match(/^async function showPublications\([\s\S]*?^}/m)?.[0];
assert.ok(reader, "publication reader must be present");

const head = "a".repeat(40);
const older = "b".repeat(40);
const oldest = "c".repeat(40);
const entry = (commit, previous) => ({
  commit, previous, repository: "example/dictionary",
  published: "2026-10-01T12:00:00Z", changes: ["Updated a term"],
});
const labels = {
  historyError: "Unavailable", retry: "Retry", more: "More", loading: "Loading",
  changes: "View changes", publishedOn: "Published",
};

async function read(pages, withList = true) {
  const status = {};
  const requests = [];
  function element(tag) {
    const attrs = new Map();
    return {
      tag, children: [], querySelector: () => status,
      setAttribute: (key, value) => attrs.set(key, value),
      getAttribute: (key) => attrs.get(key),
      removeAttribute: (key) => attrs.delete(key),
      get firstElementChild() { return this.children[0]; },
      addEventListener(name, fn) { this[name] = fn; },
      append(...items) {
        for (const item of items)
          this.children.push(...(item.tag === "fragment" ? item.children : [item]));
      },
      replaceChildren(...items) { this.children = []; this.append(...items); },
      replaceWith(fragment) {
        list.children.splice(list.children.indexOf(this), 1, ...fragment.children);
      },
    };
  }
  const list = element("list");
  const footer = element("footer");
  footer.hidden = true;
  const document = {
    getElementById: () => withList ? list : null,
    querySelector: () => footer,
    createDocumentFragment: () => element("fragment"),
    createElement: element,
  };
  const data = async (path) => {
    requests.push(path);
    return pages.shift();
  };
  const show = runInNewContext("(" + reader + ")", { document, data });
  await show(head, "en", labels);
  const links = () => list.children.filter((el) => el.tag === "article")
    .map((el) => el.children.find((child) => child.tag === "a").href);
  return { footer, status, requests, links, button: () => list.children.at(-1) };
}

const good = entry(head, older);
const bad = entry(older, older);
const corrected = entry(older, oldest);
const compare = (a, b) => "https://github.com/example/dictionary/compare/" + a + "..." + b;
const asset = (id) => "/assets/publications/" + id + ".json";

test("a self-comparison anywhere on page one withholds the page and date until retry", async () => {
  const view = await read([{ entries: [good, bad] }, { entries: [good, corrected] }]);
  assert.equal(view.footer.hidden, true);
  assert.deepEqual(view.links(), []);
  assert.equal(view.status.textContent, labels.historyError);
  assert.equal(view.button().textContent, labels.retry);
  await view.button().click();
  assert.deepEqual(view.requests, [asset(head), asset(head)]);
  assert.deepEqual(view.links(), [compare(older, head), compare(oldest, older)]);
  assert.equal(view.footer.hidden, false);
  assert.equal(view.status.textContent, "");
});

test("a self-comparison cannot set the date on a page without the history list", async () => {
  const invalid = await read([{ entries: [entry(head, head)] }], false);
  assert.equal(invalid.footer.hidden, true);
  const valid = await read([{ entries: [good] }], false);
  assert.equal(valid.footer.hidden, false);
});

test("a rejected older page preserves earlier entries and retries the same page once", async () => {
  const view = await read([{ entries: [good], older }, { entries: [bad] }, { entries: [corrected] }]);
  assert.equal(view.button().textContent, labels.more);
  const date = view.footer.children.at(-1);
  await view.button().click();
  assert.equal(view.footer.hidden, false);
  assert.equal(view.footer.children.at(-1), date);
  assert.deepEqual(view.links(), [compare(older, head)]);
  assert.equal(view.status.textContent, labels.historyError);
  assert.equal(view.button().textContent, labels.retry);
  await view.button().click();
  assert.deepEqual(view.requests, [asset(head), asset(older), asset(older)]);
  assert.deepEqual(view.links(), [compare(older, head), compare(oldest, older)]);
  assert.equal(view.status.textContent, "");
});
