import test from "node:test";
import assert from "node:assert/strict";
import { library } from "../site/messages.mjs";
import { findMessages, messageIndex } from "../site/views.mjs";

const { counts, products, linkedKeys, values } = library();
const rows = values("en-US");
const messages = messageIndex(rows, values("az-Latn-AZ"), values("en-GB"));
test("Every key can be retrieved by its catalog and original identifier", () => {
  assert.equal(counts.websiteKeys + counts.translateKeys, rows.length);
  assert.equal(counts.siteUI + counts.sharedUI, counts.websiteKeys);
  for (const name of [
    "sitewide",
    "artwork-share",
    "header-search",
    "page-share",
    "translate",
  ]) {
    const entry = messages.find((x) => x.catalog === name);
    assert(findMessages(messages, entry.token).includes(entry));
    assert(findMessages(messages, entry.value).includes(entry));
    assert(findMessages(messages, entry.english).includes(entry));
  }
});
test("The 6529 name index reuses the actual messages and distinguishes concepts from keys", () => {
  assert(products.length >= 200 && linkedKeys > 3000);
  const byName = new Map(products.map((x) => [x.term, x]));
  for (const name of [
    "NextGen",
    "6529 Gradient",
    "6529 Desktop",
    "Meme Lab",
    "6529 Validator",
    "The Memes by 6529",
  ]) {
    const item = byName.get(name);
    assert.equal(rows[item.label][2], name);
    assert(item.positions.includes(item.description));
    assert(messages[item.description].value.trim());
    assert(messages[item.description].other.trim());
  }
  assert.equal(byName.get("Wave").id, "g07500");
  assert.equal(byName.get("REP").id, undefined);
  assert(
    !byName
      .get("Drop")
      .positions.some((i) => /drag and drop/i.test(rows[i][2])),
  );
  assert.equal(new Set(products.flatMap((x) => x.positions)).size, linkedKeys);
});

test("An exact key outranks a partial text match and UK English inherits missing wording", () => {
  const matches = messageIndex([
    ["translate", "other", "Choose wallet", "translateKeys"],
    ["translate", "wallet", "Account", "translateKeys"],
  ]);
  assert.equal(findMessages(matches, "wallet")[0].id, "wallet");
  const gb = values("en-GB");
  const i = rows.findIndex(([name]) => name === "translate");
  assert.equal(gb[i], rows[i][2]);
});
