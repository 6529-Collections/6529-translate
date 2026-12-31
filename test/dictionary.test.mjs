import test from "node:test";
import assert from "node:assert/strict";
import { readData, json, base, concept, text } from "../site/data.mjs";
import { countUpdates } from "../tools/reference-counts.mjs";
import {
  areaName,
  messageExcerpt,
  direction,
  catalogTotals,
  rank,
  route,
  render,
  esc,
  areaOrder,
} from "../site/views.mjs";

const { meta, terms, ids, byTopic, folders } = readData("1".repeat(40));
const format = (n) => n.toLocaleString("en-US");
const strings = json("site/strings/en-US.json");
const en = ids.map((i) => terms[i].term);
meta.topicOf = Object.fromEntries(ids.map((i) => [i, terms[i].topic]));
const entry = (id) => ({
  meta,
  locale: "en-US",
  compare: "",
  strings,
  path: "/term/" + id,
  params: new URLSearchParams(),
  en,
  local: en,
  byTopic,
  records: { "en-US": terms[id] },
  asset: "/assets/test",
});

test("Project links and topic groups resolve to the glossary actually on disk", () => {
  assert(meta.count >= 15000);
  assert.equal(ids.length, meta.count);
  assert.equal(folders.length, Math.ceil(meta.count / meta.partSize));
  assert.equal(folders.at(-1), ids[(folders.length - 1) * meta.partSize]);
  assert.deepEqual(Object.keys(meta.areas).sort(), [...areaOrder].sort());
  assert.deepEqual(
    Object.keys(byTopic).sort(),
    Object.keys(meta.topics).sort(),
  );
  assert(meta.protocols.ens.ids.includes("g00124"));
  assert(!meta.protocols.optimism.ids.includes("g12148"));
  assert(!meta.protocols.move.ids.includes("g09724"));
  assert(meta.protocols.move.ids.includes("g03151"));
  assert(meta.protocols.bitcoin.ids.includes("g01383"));
  assert(meta.protocols.ethereum.ids.includes("g10705"));
  assert(!meta.protocols.safe.ids.includes("g08803"));
  assert(!meta.protocols.safe.ids.includes("g15147"));
  assert(meta.protocols["6529"].ids.includes("g15147"));
  assert(meta.protocols["6529"].ids.includes("g15141"));
  assert(!meta.protocols["6529"].ids.includes("g03657"));
  assert(!meta.protocols.bitcoin.ids.includes("g04425"));
  assert(!meta.protocols.usdc.ids.includes("g05120"));
  assert(render(entry("g00124")).includes('href="/protocol/ens"'));
  assert.equal(meta.protocols["6529"].group, 0);
  for (const p of Object.values(meta.protocols)) {
    assert(meta.groups[p.group]);
    for (const i of p.ids) assert(terms[i]);
  }
});
test("The guides count each concept once under its primary topic", () => {
  assert.deepEqual(
    [...countUpdates().keys()],
    [],
    "Run node tools/reference-counts.mjs --write",
  );
});
test("Each language has complete controls and topic names", () => {
  assert.deepEqual(
    Object.keys(meta.languages).sort(),
    json(base + "manifest.json").locales.toSorted(),
  );
  for (const tag in meta.languages) {
    const dict = json(
      "site/strings/" + (tag === "en-GB" ? "en-US" : tag) + ".json",
    );
    assert.deepEqual(Object.keys(dict), Object.keys(strings));
    const slots = (s) => (s.match(/\{[^{}]+\}/g) ?? []).sort();
    for (const [key, s] of Object.entries(dict)) {
      assert.deepEqual(slots(s), slots(strings[key]), tag + " " + key);
      assert(
        typeof s === "string" &&
          s === s.trim() &&
          s &&
          !/^(?:OK|P|PASS|N\/A)$/.test(s) &&
          !/[<>\u0000-\u001F\u202A-\u202E]/u.test(s),
        tag + " " + key,
      );
    }
  }
  for (const k in meta.topics) assert(strings["topic." + k]);
  for (const k in meta.areas) assert(strings["area." + k]);
  for (const n of meta.groups.keys()) assert(strings["group." + n]);
  assert.deepEqual(
    Object.keys(meta.languages)
      .filter((t) => direction(t) === "rtl")
      .sort(),
    ["ar", "fa-IR", "he-IL", "ur-PK"],
  );
  for (const name of ["views", "app"]) {
    for (const m of text("site/" + name + ".mjs").matchAll(
      /(?:\bt\(["']([a-zA-Z]+)["']\)|strings(?:\?\.|\.)([A-Za-z]+))/g,
    )) {
      assert(strings[m[1] || m[2]], "Missing " + m[0]);
    }
  }
});
test("Search accepts an ID, diacritics, English or the translated term and puts exact matches first", () => {
  assert.deepEqual(rank(en, en, "g00124")[0], "g00124");
  assert.equal(rank(en, en, "wallet")[0], concept(1));
  assert.equal(rank(["abc", "abcde"], ["ñandú", "año"], "nandu")[0], "g00001");
  assert.equal(rank(["test"], ["財布"], "財布")[0], "g00001");
  assert.deepEqual(rank(["foo"], ["की"], "कि"), []);
  assert.deepEqual(rank(["hello"], ["hola"], " "), []);
  assert.equal(rank(["Ab", "A"], ["X", "Y"], "a")[0], "g00002");
});
test("Published checks are bound to the current English text and hold no reviewer notes", () => {
  const rows = json(base + "sources.json");
  assert.equal(Object.keys(meta.evidence).length, Object.keys(rows).length);
  for (const [id, record] of Object.entries(rows)) {
    assert.deepEqual(
      Object.keys(record).sort(),
      record.status === "support"
        ? ["date", "digest", "revision", "section", "status", "title", "url"]
        : ["revision", "status"],
      id,
    );
  }
  assert.equal(meta.evidence.g13903.status, "support");
  assert(
    render(entry("g13903")).includes("https://ethereum.org/glossary/#finney"),
  );
});
test("Paths reject invalid IDs, unknown locales and unexpected segments", () => {
  for (const bad of [
    "/term/g00000",
    "/term/g00124/extra",
    "/term/__proto__",
    "/language/constructor",
    "/protocol/not-real",
    "/topic/../",
    "/language/x",
    "/term/" + concept(meta.count + 1),
  ]) {
    assert.equal(route(bad, meta)[0], "404", bad);
  }
  for (const i of ids) assert.deepEqual(route("/term/" + i, meta), ["term", i]);
});
test("Dictionary content renders as plain text with separate language direction and immutable correction references", () => {
  const page = entry("g00124");
  const phrase = '<i>"hello"&</i>';
  page.compare = "ar";
  page.records.ar = { ...page.records["en-US"], term: phrase };
  const html = render(page);
  assert(html.includes('lang="ar" dir="rtl"'));
  assert(!html.includes(phrase) && html.includes(esc(phrase)));
  assert(
    html.includes(
      "/blob/" +
        meta.commit +
        "/glossary/reference/entries/g00001/en-US.json#L125",
    ),
  );
  assert(!html.includes("/security/advisories/new"));
  assert(html.includes("Available in 76 languages and regional variants"));
  assert(
    html.includes("/edit/main/glossary/reference/entries/g00001/ar.json#L125"),
  );
  assert(html.indexOf(strings.edit) < html.indexOf('class="brief feedback"'));
  page.meta = { ...meta, pending: [{ id: "g00124", locales: ["lt-LT"] }] };
  assert(
    render(page).includes("Available in 75 languages and regional variants"),
  );
});
test("Unavailable translations and held definitions are never presented as reviewed", () => {
  const page = entry("g00124");
  page.compare = "ar";
  page.meta = { ...meta, evidence: { g00124: { status: "hold" } } };
  const html = render(page);
  assert(!html.includes(esc(terms.g00124.definition)));
  assert(html.includes(strings.entriesHold));
  assert(html.includes(strings.pending));
  assert(
    !html.split('<div class="actions share">')[0].includes(strings.pending),
  );
  assert(!html.includes(strings.held));
  assert(html.includes("/topic/" + terms.g00124.topic));
  assert(html.includes(strings.stale));
});

test("The review brief lists only unreviewed, current and available entries and escapes untrusted text", () => {
  const p = entry("g00001");
  p.path = "/protocol/bitcoin";
  p.meta = {
    ...meta,
    holds: ["g00002"],
    pending: [{ id: "g00003", locales: ["en-US"] }],
    reviews: [{ id: "g00004", locale: "en-US" }],
    protocols: {
      bitcoin: {
        name: "<b>test</b>",
        ids: ["g00001", "g00002", "g00003", "g00004"],
      },
    },
  };
  const html = render(p);
  assert(!html.includes("<b>test</b>"));
  const brief = html.split('<pre dir="auto">')[1].split("</pre>")[0];
  assert(brief.includes(meta.commit) && brief.includes("g00001"));
  for (const other of ["g00002", "g00003", "g00004"])
    assert(!brief.includes(other));
});

test("Search results and pagination preserve the comparison on both search paths", () => {
  for (const path of ["/search", "/search/"]) {
    assert.equal(route(path, meta)[0], "search");
    const p = entry("g00001");
    p.path = path;
    p.params = new URLSearchParams({ q: "wallet", lang: "en-US" });
    p.compare = "ja-JP";
    const html = render(p);
    assert(html.includes("/term/g00001?lang=en-US&amp;compare=ja-JP"));
    assert(
      html.includes(path + "?lang=en-US&amp;compare=ja-JP&amp;page=2#q=wallet"),
    );
  }
});

test("Protocol pages include all named terms alongside curated examples without extra searches", () => {
  const ids = Object.keys(terms).filter((id) =>
    terms[id].term.startsWith("Conflux "),
  );
  assert(ids.length >= 33);
  assert.deepEqual(new Set(meta.protocols.conflux.ids), new Set(ids));
  for (const { ids } of Object.values(meta.protocols))
    assert.equal(new Set(ids).size, ids.length);
  assert(
    !meta.protocols.safe.ids.some((id) =>
      /safe (?:harbor|transfer)/i.test(terms[id].term),
    ),
  );
  assert(
    !meta.protocols.curve.ids.some((id) => /elliptic/i.test(terms[id].term)),
  );
  const html = render({ ...entry("g00001"), path: "/protocol/conflux" });
  for (const id of ids)
    assert(html.includes('href="/term/' + id + '?from=protocol%2Fconflux"'));
  assert(!html.includes("/search?") && !html.includes("Review progress"));
});
test("Home presents the invitation and actual counts. Entries have no email action or individual review labels", () => {
  const page = entry("g00124"),
    home = render({ ...page, path: "/" });
  for (const k of ["welcome", "purpose", "invitation", "warning"])
    assert(home.includes(esc(strings[k])));
  assert(
    home.includes(format(meta.count)) &&
      home.includes("76") &&
      !home.includes("{concepts}"),
  );
  const term = render(page);
  assert(!/mailto:|support@|No human review|REVIEW\.md/.test(term));
  assert(term.includes(strings.directFix) && term.includes(strings.sendHelp));
  assert(!term.includes(strings.useGitHub));
  assert(term.includes(strings.edit) && term.includes(strings.suggest));
});

test("Comparison headings follow their own language and duplicate names are shown once", () => {
  const p = entry("g00230");
  p.locale = "az-Latn-AZ";
  p.strings = json("site/strings/az-Latn-AZ.json");
  p.compare = "en-GB";
  p.comparisonStrings = strings;
  p.records[p.locale] = p.records["en-US"];
  p.records[p.compare] = p.records["en-US"];
  const html = render(p);
  assert.equal(html.split('class="fieldLanguage" aria-hidden="true"').length - 1, 6);
  const fields = [
    ...html.matchAll(
      /<div class="pairField" lang="([^"]+)"[^>]*>.*?<h2 class="field" aria-label="([^"]+)">([^<]+)<\/h2>/g,
    ),
  ];
  assert.deepEqual(
    fields.map(([, lang, name, heading]) => [lang, name, heading]),
    ["definition", "example", "distinction"].flatMap((k) => [
      [
        p.locale,
        p.strings[k] + " · " + meta.languages[p.locale].native,
        p.strings[k],
      ],
      [
        p.compare,
        strings[k] + " · " + meta.languages[p.compare].native,
        strings[k],
      ],
    ]),
  );
  assert(!html.includes("English (UK) · English (UK)"));
});
test("Language rows count all keys while definition details exclude unavailable translations once", () => {
  const page = entry("g00001");
  page.path = "/languages";
  page.meta = {
    ...meta,
    holds: ["g00001"],
    pending: [
      { id: "g00001", locales: ["en-GB"] },
      { id: "g00002", locales: ["en-GB"] },
    ],
  };
  const html = render(page);
  assert.equal(html.split("Keys · " + format(meta.count)).length - 1, 76);
  assert(!html.includes("Available definitions"));
  for (const [tag, total] of [
    ["en-GB", format(meta.count - 2)],
    ["en-US", format(meta.count - 1)],
  ]) {
    const details = render({
      ...page,
      path: "/language/" + tag,
      meta: { ...page.meta, queue: { [tag]: [] } },
    });
    assert(details.includes("Available definitions · " + total));
  }
});

test("Counts include both apps exactly once and exclude unavailable versions", () => {
  const m = {
    ...meta,
    count: 10,
    languages: { "en-US": {}, "en-GB": {}, "lt-LT": {} },
    messages: { websiteKeys: 20, translateKeys: 5, sharedUI: 8, siteUI: 12 },
    holds: ["g00001"],
    pending: [
      { id: "g00001", locales: ["lt-LT"] },
      { id: "g00002", locales: ["lt-LT"] },
    ],
  };
  const totals = catalogTotals(m, { "lt-LT": 0, "en-GB": 7 });
  assert.deepEqual(totals, { keys: 35, languages: 3, translations: 60 });
  const keys = meta.count + 25;
  const html = render({
    ...entry("g00001"),
    path: "/languages",
    meta: { ...meta, messages: m.messages, totals: { ...totals, keys } },
  });
  assert.equal(html.split("Keys · " + format(keys)).length - 1, 76);
  assert(!html.includes(strings.entriesShown));
  assert(html.includes("<dd>60</dd>"));
  const detail = render({
    ...entry("g00001"),
    path: "/language/en-US",
    meta: {
      ...meta,
      messages: m.messages,
      totals: { ...totals, keys },
      queue: { "en-US": [] },
    },
  });
  for (const [label, n] of [
    ["Dictionary", format(meta.count)],
    ["6529.io keys", "20"],
    ["6529 Translate keys", "5"],
    ["Total entries", format(keys)],
  ]) {
    assert(
      detail.includes(
        label +
          (label === "Total entries" ? "" : "</a>") +
          "</dt><dd>" +
          n +
          "</dd>",
      ),
    );
  }
});
test("Every locale has one flag and an independent text label", () => {
  const flags = [
    ...text("site/language-flags.svg").matchAll(/<symbol id="([^"]+)"/g),
  ].map((x) => x[1]);
  assert.deepEqual(flags.sort(), Object.keys(meta.languages).sort());
  const html = render({ ...entry("g00001"), path: "/languages" });
  for (const tag of flags)
    assert(html.includes("language-flags.svg#" + tag + '"'));
});
test("NFT discovery links to existing definitions without double counting", () => {
  const topics = Object.keys(meta.topics).filter(
    (k) => meta.topics[k].domain === "nfts",
  );
  assert(topics.length >= 9);
  const nfts = topics.flatMap((k) => byTopic[k]);
  assert(nfts.length >= 375);
  for (const i of nfts) assert(byTopic[terms[i].topic].includes(i));
});
test("Only enabled, available entries offer public submission", () => {
  const page = entry("g00230");
  assert(!render(page).includes('id="submit-correction"'));
  page.meta = { ...meta, corrections: true };
  const html = render(page);
  assert(html.includes('id="submit-correction"'));
  assert(html.includes('id="consent"'));
  assert(html.includes('class="actions github-actions"'));
  assert(
    html.indexOf('class="actions github-actions"') <
      html.indexOf('id="submit-correction"'),
  );
  page.meta.evidence = { g00230: { status: "hold" } };
  assert(!render(page).includes('id="submit-correction"'));
});

test("Long message results show a safe contextual match without changing the source", () => {
  const text =
    "x".repeat(1900) + " <script>NextGen</script> " + "y".repeat(2000);
  const short = messageExcerpt(text, "nextGEN");
  assert(short.length < 180);
  assert(short.includes("&lt;script&gt;<mark>NextGen</mark>&lt;/script&gt;"));
  assert.equal(messageExcerpt("one [two]", "[two]"), "one <mark>[two]</mark>");
  assert(!messageExcerpt("a".repeat(131) + "😀🎨").includes("\uFFFD"));
  assert.equal(messageExcerpt("<b> &"), "&lt;b&gt; &amp;");
});
test("The home screen puts search before counts and keeps the risk warning visible", () => {
  const homepage = render({
    ...entry("g00011"),
    path: "/",
    meta: {
      ...meta,
      totals: { keys: 40000, languages: 76, translations: 2900000 },
    },
  });
  assert(homepage.indexOf('name="q"') < homepage.indexOf('class="stats"'));
  assert(homepage.indexOf(strings.warning) < homepage.indexOf('class="stats"'));
  assert(homepage.includes('aria-label="' + strings.catalogs + '"'));
});
test("Empty results offer local ways forward and exact terms keep their source links", () => {
  const search = {
    ...entry("g00011"),
    path: "/search",
    params: new URLSearchParams({ q: "zxzxzxzxzx" }),
  };
  const empty = render(search);
  assert(
    empty.includes(strings.missing) &&
      empty.includes(strings.browse) &&
      empty.includes(strings.clear),
  );
  assert(!empty.includes(strings.empty));
  search.params.set("q", "smart contract");
  const results = render(search);
  assert(results.includes('data-entry="g00011"'));
  assert(results.includes("/term/g00011"));
});

test("Catalog groups use readable labels without changing the keys", () => {
  assert.equal(areaName("acceptConnection"), "Accept Connection");
  assert.equal(areaName("ai"), "AI");
  assert.equal(areaName("nftOwnership"), "NFT Ownership");
});
