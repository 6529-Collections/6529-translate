import assert from "node:assert/strict";
import { json } from "./data.mjs";

const catalogs = ["sitewide", "artwork-share", "header-search", "page-share"];
const read = (name, tag) =>
  name === "translate"
    ? json("site/strings/" + (tag === "en-GB" ? "en-US" : tag) + ".json")
    : json("catalogs/" + name + "/" + tag + ".json");

// Only flag strings known to be reusable. A short label alone does not
// establish that the underlying action has the same meaning elsewhere.
function group(key) {
  return /^(common\.|dateControls\.|dateCountdown\.|displayTimeZone\.|globalError\.|headerShare\.)/.test(
    key,
  )
    ? "sharedUI"
    : "siteUI";
}

export function library() {
  const records = catalogs.flatMap((name) =>
    Object.entries(read(name, "en-US")).map(([key, value]) => [
      name,
      key,
      value,
      group(key),
    ]),
  );
  const siteCount = records.length;
  for (const [key, value] of Object.entries(read("translate", "en-US")))
    records.push(["translate", key, value, "translateKeys"]);
  const ids = new Set(records.map(([name, key]) => name + ":" + key));
  assert.equal(ids.size, records.length);
  const counts = {
    sharedUI: 0,
    siteUI: 0,
    websiteKeys: siteCount,
    translateKeys: 0,
  };
  for (const row of records) counts[row[3]]++;
  const inherited = {};
  function values(tag) {
    if (tag === "en-US") return records;
    const messages = Object.fromEntries(
      [...catalogs, "translate"].map((name) => [name, read(name, tag)]),
    );
    inherited[tag] = records.filter(
      ([name, key]) =>
        tag === "en-GB" &&
        (name === "translate" || messages[name][key] == null),
    ).length;
    return records.map(([name, key, english]) => {
      const value =
        messages[name][key] ?? (tag === "en-GB" ? english : undefined);
      assert(
        typeof value === "string" && value.trim(),
        name + "/" + tag + "/" + key,
      );
      return value;
    });
  }
  const offsets = new Map(
    records.map(([name, key], i) => [name + ":" + key, i]),
  );
  const products = json("site/product-terms.json").map(
    ({ term, id, aliases, labelKey, descriptionKey, keys }) => {
      const positions = keys.map((k) => {
        assert(offsets.has(k), term + " missing " + k);
        return offsets.get(k);
      });
      assert(
        positions.length && new Set(positions).size === positions.length,
        term,
      );
      const offset = (key) => {
        if (!key) return;
        const i = offsets.get("sitewide:" + key);
        assert(positions.includes(i), term + " missing " + key);
        return i;
      };
      return {
        term,
        id,
        aliases,
        label: offset(labelKey),
        description: offset(descriptionKey),
        positions,
      };
    },
  );
  assert.equal(
    new Set(products.map((x) => x.term.toLowerCase())).size,
    products.length,
  );
  const linked = new Set(products.flatMap((x) => x.positions));
  return { counts, inherited, values, products, linkedKeys: linked.size };
}
