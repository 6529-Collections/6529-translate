import { library } from "../site/messages.mjs";
import { manualBuilder } from "../site/guide-pages.mjs";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { readData, text, json, base, concept, root } from "../site/data.mjs";
import { render, esc, direction, catalogTotals } from "../site/views.mjs";

import { discovery } from "../site/discovery.mjs";
const host = process.env.DICTIONARY_ORIGIN || "https://translate.6529.io";
assert(
  new URL(host).origin === host && host.startsWith("https://"),
  "Set DICTIONARY_ORIGIN to an HTTPS origin without a path",
);
const project = fileURLToPath(root);
const git = (...args) =>
  execFileSync("git", args, {
    cwd: project,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
export function build({ sample = false } = {}) {
  const commit = git("rev-parse", "HEAD");
  const { meta: m, ids, folders, terms, byTopic } = readData(commit);
  const messages = library();
  m.messages = messages.counts;
  m.products = messages.products;
  m.linkedKeys = messages.linkedKeys;
  for (const item of m.products) {
    if (item.id) assert(m.protocols["6529"].ids.includes(item.id));
  }
  m.origin = host;
  m.reader = 1;
  m.publications = true;
  m.flags = true;
  m.historyEnabled = !sample && process.env.PUBLISH_HISTORY === "yes";
  if (process.env.ENABLE_CORRECTIONS === "yes") {
    m.corrections = true;
    m.repository = "https://github.com/6529-Collections/6529-translate";
  }
  const { partSize, count, languages, protocols, topics, pending } = m;
  const output = new URL("dist/" + (sample ? "sample/" : commit + "/"), root);
  if (!sample) {
    assert(!git("status", "--porcelain"), "Build a committed tree");
    assert(!existsSync(output), "Use a clean build directory");
  }
  const created = new Set();
  const put = (name, body) => {
    const path = new URL(name, output);
    assert(path.href.startsWith(output.href));
    const dir = new URL(".", path);
    if (!created.has(dir.href)) {
      mkdirSync(dir, { recursive: true });
      created.add(dir.href);
    }
    writeFileSync(
      path,
      Buffer.isBuffer(body) || typeof body === "string"
        ? body
        : JSON.stringify(body),
    );
  };
  const asset = "/assets/" + (sample ? "sample" : commit);
  const publish = (path, value) => put(asset.slice(1) + "/" + path, value);
  // Term HTML is reusable. The current release supplies the reader and its
  // pinned imports, so a wording-only change does not rewrite every term page.
  for (const file of [
    "style.css",
    "6529.svg",
    "language-flags.svg",
    "montserrat.woff2",
  ])
    put("reader/" + file, readFileSync(new URL("site/" + file, root)));
  put("reader/app.mjs", 'import "' + asset + '/app.mjs";');
  const en = ids.map((i) => terms[i].term);
  m.codes = ids.map((i) => terms[i].topic);
  m.queue = {};
  m.holds = ids.filter((i) => m.evidence[i]?.status === "hold");
  m.checked = Object.values(m.evidence).filter(
    (e) => e.status === "support",
  ).length;
  const queue = ids
    .filter((i) => m.evidence[i]?.status !== "hold")
    .sort((a, b) => Number(!!m.evidence[b]) - Number(!!m.evidence[a]));
  for (const name of [
    "style.css",
    "6529.svg",
    "OFL.txt",
    "language-flags.svg",
    "views.mjs",
    "app.mjs",
    "contribute.mjs",
  ])
    publish(name, text("site/" + name));
  publish(
    "montserrat.woff2",
    readFileSync(new URL("site/montserrat.woff2", root)),
  );
  for (const part of folders) {
    const slice = ids.slice(
      Number(part.slice(1)) - 1,
      Number(part.slice(1)) - 1 + partSize,
    );
    publish(
      "sources/" + part + ".json",
      Object.fromEntries(
        slice.filter((i) => m.evidence[i]).map((i) => [i, m.evidence[i]]),
      ),
    );
  }
  const dictionary = json("site/strings/en-US.json");
  const readStrings = (tag) =>
    json("site/strings/" + (tag === "en-GB" ? "en-US" : tag) + ".json");
  const menus = {};
  const manualFor = manualBuilder(commit);
  let manual;
  for (const [num, locale] of Object.keys(languages).entries()) {
    const strings = readStrings(locale);
    assert.deepEqual(Object.keys(strings), Object.keys(dictionary), locale);
    assert(
      Object.values(strings).every(
        (s) => typeof s === "string" && s.trim().length,
      ),
    );
    const guide = manualFor(locale, strings);
    publish("manual/" + locale + ".json", guide);
    if (locale === "en-US") {
      manual = guide;
      m.guides = Object.keys(guide.titles).filter((k) => k !== "about");
    }
    publish("strings/" + locale + ".json", strings);
    publish("messages/" + locale + ".json", messages.values(locale));
    const done = new Set(
      m.reviews.filter((r) => r.locale === locale).map((r) => r.id),
    );
    const start = num * 10;
    const stale = new Set(
      pending.filter((p) => p.locales.includes(locale)).map((p) => p.id),
    );
    m.queue[locale] = [...queue.slice(start), ...queue.slice(0, start)]
      .filter((id) => !done.has(id) && !stale.has(id))
      .slice(0, 10);
    const names = [];
    for (const part of folders) {
      if (sample && !["g00001", "g13751"].includes(part)) continue;
      const data = json(base + "entries/" + part + "/" + locale + ".json");
      for (const [id, record] of Object.entries(data)) {
        const offset = +id.slice(1) - 1;
        names[offset] = stale.has(id) ? en[offset] : record.term;
        if (m.evidence[id]?.status === "hold" || stale.has(id))
          data[id] = { term: names[offset] };
      }
      publish("data/" + part + "/" + locale + ".json", data);
    }
    if (!sample) assert.equal(names.filter(Boolean).length, count);
    if (sample) for (let i = 0; i < en.length; i++) names[i] ??= en[i];
    publish("names/" + locale + ".json", names);
    menus[locale] = {
      strings,
      names: m.queue[locale].map((i) => names[+i.slice(1) - 1]),
    };
  }
  m.totals = catalogTotals(m, messages.inherited);
  assert(Number.isSafeInteger(m.totals.translations));
  const { evidence, ...index } = m;
  publish("index.json", index);
  for (const [file, data] of Object.entries(
    discovery(m, host, asset, folders, sample),
  ))
    put(file, data);
  m.topicOf = Object.fromEntries(ids.map((i) => [i, terms[i].topic]));
  const sitemap = [];
  const params = new URLSearchParams();
  const pathPage = (path, title, term, lang = "en-US") => {
    const tag = lang === "en-US" ? "en" : lang;
    const details = term ? terms[term] : null;
    const held = term && evidence[term]?.status === "hold";
    const desc = details && !held ? details.definition : dictionary.welcome;
    const strings = menus[lang].strings;
    const local = lang === "en-US" ? en : [];
    if (local !== en)
      for (const [n, i] of m.queue[lang].entries())
        local[+i.slice(1) - 1] = menus[lang].names[n];
    const markup = render({
      meta: m,
      manual,
      asset: term ? "/reader" : asset,
      staticTerm: !!term,
      locale: lang,
      compare: "",
      strings,
      path,
      params,
      en,
      local,
      byTopic,
      records: { "en-US": details },
    });
    const pageTitle = esc(title + " · 6529 Translate");
    const crawl = path !== "/404" && path !== "/search" && !held;
    const canonical = host + path;
    if (crawl) sitemap.push(canonical);
    const media = term ? "/reader" : asset;
    const head =
      '<!doctype html><html lang="' +
      tag +
      '" dir="' +
      direction(lang) +
      '"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      pageTitle +
      "</title>" +
      '<meta name="description" content="' +
      esc(desc) +
      '"><meta name="referrer" content="no-referrer">' +
      '<meta name="release" content="' +
      (term ? "reader" : commit) +
      '">' +
      (crawl
        ? '<link rel="canonical" href="' + canonical + '">'
        : '<meta name="robots" content="noindex">') +
      '<meta property="og:title" content="' +
      pageTitle +
      '"><meta property="og:description" content="' +
      esc(desc) +
      '">' +
      '<link rel="icon" href="' +
      media +
      '/6529.svg"><link rel="preload" href="' +
      media +
      '/montserrat.woff2" as="font" type="font/woff2" crossorigin>' +
      '<link rel="alternate" type="application/json" href="/agents.json" title="Dictionary data and contribution guide">' +
      '<link rel="help" type="text/plain" href="/llms.txt">' +
      '<link rel="alternate" type="application/json" href="/tasks.json" title="Review tasks">' +
      '<link href="' +
      media +
      '/style.css" rel="stylesheet">' +
      '<script type="module" src="' +
      media +
      '/app.mjs"></script></head>';
    const html =
      head + '<body><div id="site">' + markup + "</div></body></html>";
    put((path === "/" ? "index" : path.slice(1)) + ".html", html);
    if (path === "/search") put("search/index.html", html);
  };
  for (const name of [
    "",
    "topics",
    "protocols",
    "languages",
    "review",
    "about",
    "updates",
    "search",
    "404",
  ]) {
    pathPage(
      "/" + name,
      name === "404" ? dictionary.notFound : dictionary[name || "title"],
    );
  }
  pathPage("/docs", dictionary.guides);
  pathPage("/license", dictionary.licence);
  for (const k of m.guides) pathPage("/docs/" + k, manual.titles[k]);
  for (const [k, { title }] of Object.entries(topics))
    pathPage("/topic/" + k, title);
  for (const [k, { name }] of Object.entries(protocols))
    pathPage("/protocol/" + k, name);
  for (const [k, { native }] of Object.entries(languages))
    pathPage("/language/" + k, native, undefined, k);
  for (const id of ids)
    if (!sample || +id.slice(1) <= 250 || id === "g13903")
      pathPage("/term/" + id, terms[id].term, id);
  put(
    "sitemap.xml",
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      sitemap.map((loc) => "<url><loc>" + loc + "</loc></url>").join("\n") +
      "\n</urlset>",
  );
  put(
    "robots.txt",
    "User-agent: *\nAllow: /\nSitemap: " + host + "/sitemap.xml\n",
  );
  put("version.json", {
    commit,
    count,
    locales: Object.keys(languages).length,
    sourceChecks: m.checked,
  });
  console.log(
    "Generated",
    sample ? "sample" : commit,
    sitemap.length,
    "sitemap URLs",
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  build({ sample: process.argv.includes("--sample") });
}
