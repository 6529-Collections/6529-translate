// Public data only. The browser never needs access to a GitHub token.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { loadReviews } from "../tools/reviews.mjs";
import { reviewPlan } from "../tools/reference-integrity.mjs";
export const root = new URL("../", import.meta.url);
export const text = (path) => readFileSync(new URL(path, root), "utf8");
export const json = (path) => JSON.parse(text(path));
export const base = "glossary/reference/";
export const hash = (data) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex");
export const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
export const concept = (n) => "g" + String(n).padStart(5, "0");

// The repository guide highlights examples. A protocol page also links
// titles that name the protocol, regardless of the reader's language.
function namedEntries(name, terms) {
  const aliases = {
    "Lightning Network": "Lightning",
    "XRP Ledger": "XRP Ledger|XRPL",
    "Decentralized identifiers": "decentralized identifiers?|DID|DIDs",
  };
  const match = new RegExp(
    "\\b(?:" +
      (aliases[name] ?? name.replace(/[.*+?^$()|[\]\\]/g, "\\$&")) +
      ")\\b",
    "i",
  );
  return Object.keys(terms).filter((id) => {
    const title = terms[id].term;
    if (!match.test(title)) return false;
    // Transaction confirmation depth, Bitcoin Cash software and an Ethereum Classic event.
    if (
      (name === "Safe" && id === "g08803") ||
      (name === "Bitcoin" && id === "g04425") ||
      (name === "Ethereum" && id === "g14733")
    )
      return false;
    // These concepts describe a cognitive bias and social graph migration.
    if (name === "Optimism" && id === "g12148") return false;
    if (name === "Move" && id === "g09724") return false;
    if (name === "Safe")
      return (
        /^Safe(?: |$)/.test(title) && !/^Safe (batch )?transfer/i.test(title)
      );
    if (name === "Curve") return title.startsWith("Curve ");
    if (name === "Nym") return title.startsWith("Nym ");
    if (name === "Move") return /\bMove\b/.test(title);
    if (name === "Bitcoin") return !/\bBitcoin Cash\b/i.test(title);
    return true;
  });
}
function projects(terms) {
  const extra = json("site/protocol-links.json");
  const groups = [],
    protocols = {};
  for (const line of text(base + "PROTOCOLS.md").split(/\r?\n/)) {
    if (line.startsWith("## Adding")) break;
    if (line.startsWith("## ")) groups.push(line.slice(3));
    if (!line.startsWith("| ") || !line.includes("entries/")) continue;
    const name = line.split("|")[1].trim(),
      key = slug(name);
    const ids = Array.from(
      line.matchAll(/\[([^\]]+)\]\(entries\/g(\d{5})\/en-US\.json#L(\d+)\)/g),
      (m) => {
        const id = concept(+m[2] + +m[3] - 2);
        assert.equal(
          terms[id]?.term,
          m[1],
          "Check " + name + " link for " + id,
        );
        return id;
      },
    );
    assert(
      ids.length && key && !Object.hasOwn(protocols, key),
      "Check protocol " + name,
    );
    const links = extra[key] || [];
    assert.equal(new Set(links).size, links.length);
    for (const id of links)
      assert(Object.hasOwn(terms, id), key + " missing " + id);
    protocols[key] = {
      name,
      ids: [...new Set([...ids, ...namedEntries(name, terms), ...links])],
      group: groups.length - 1,
    };
  }
  for (const key of Object.keys(extra))
    assert(Object.hasOwn(protocols, key), key);
  return { protocols, groups };
}

export function readData(commit) {
  assert.match(commit, /^[0-9a-f]{40}$/);
  const config = json(base + "manifest.json"),
    topics = json(base + "topics.json");
  const { count, partSize, locales } = config;
  const languages = {};
  for (const line of text("LANGUAGES.md").split(/\r?\n/)) {
    if (!line.includes("| [Sample]")) continue;
    const [, english, native, tag] = line
      .split("|")
      .map((s) => s.trim().replaceAll("\x60", ""));
    languages[tag] = { native, english };
  }
  assert.deepEqual(Object.keys(languages).sort(), [...locales].sort());
  const areas = {};
  for (const line of text(base + "TOPICS.md").split(/\r?\n/)) {
    if (
      !line.startsWith("| ") ||
      !line.includes("| " + String.fromCharCode(96))
    )
      continue;
    const [, label, area, code] = line
      .split("|")
      .map((s) => s.trim().replaceAll("\x60", ""));
    assert.equal(topics[code].title, label);
    areas[topics[code].domain] = area;
  }
  const terms = {},
    ids = [],
    byTopic = {},
    folders = [];
  for (let n = 1; n <= count; n += partSize) {
    const part = concept(n),
      dir = base + "entries/" + part + "/";
    const index = json(dir + "index.json"),
      values = json(dir + "en-US.json");
    for (const [id, entry] of Object.entries(values)) {
      assert.equal(id, concept(ids.length + 1));
      const { topic } = index[id];
      assert(topics[topic] && areas[topics[topic].domain]);
      (byTopic[topic] ??= []).push(id);
      terms[id] = { ...entry, topic };
      ids.push(id);
    }
    folders.push(part);
  }
  assert.equal(ids.length, count);
  // NFT collections cross primary topics. Preserve the original topic and
  // the dictionary total even when a term has another route into it.
  areas.culture = "Art and collecting";
  areas.community = "Online communities and games";
  for (const k of ["games", "narratives", "names", "social"])
    topics[k].domain = "community";
  const nftTopics = {};
  const seen = new Set();
  areas.nfts = "NFTs";
  for (const [slug, { title, ids: linked }] of Object.entries(
    json("site/nft-topics.json"),
  )) {
    assert(
      /^nft-[a-z]+$/.test(slug) &&
        !Object.hasOwn(topics, slug) &&
        linked.length,
    );
    for (const i of linked) {
      assert(terms[i] && !seen.has(i), "Check NFT entry " + i);
      seen.add(i);
    }
    topics[slug] = { title, domain: "nfts" };
    nftTopics[slug] = byTopic[slug] = linked;
  }
  const { groups, protocols } = projects(terms);
  const reviews = loadReviews(),
    pending = reviewPlan().pending;
  const source = json(base + "sources.json");
  const evidence = {};
  for (const [id, record] of Object.entries(source)) {
    assert(Object.hasOwn(terms, id), "Unknown concept " + id);
    const { topic, ...content } = terms[id];
    if (record.revision !== hash(content)) continue;
    assert(["support", "hold", "review"].includes(record.status));
    if (record.status === "support") {
      const url = new URL(record.url);
      assert(
        url.protocol === "https:" &&
          !url.username &&
          !url.password &&
          record.title.length &&
          record.section.length,
      );
      assert.match(record.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.match(record.digest, /^[a-f0-9]{64}$/);
      evidence[id] = {
        status: record.status,
        url: record.url,
        title: record.title,
        section: record.section,
        date: record.date,
      };
    } else evidence[id] = { status: record.status };
  }
  const meta = {
    commit,
    count,
    partSize,
    languages,
    topics,
    areas,
    nftTopics,
    groups,
    protocols,
    reviews,
    pending,
    evidence,
  };
  return { meta, terms, ids, byTopic, folders };
}
