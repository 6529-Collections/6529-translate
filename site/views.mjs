import { contributionLinks } from "./contribute.mjs";
const repo = "https://github.com/6529-Collections/6529-translate";
const escapeMap = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => escapeMap[c]);
export const direction = (l) =>
  ["ar", "fa-IR", "he-IL", "ur-PK"].includes(l) ? "rtl" : "ltr";
export const key = (n) => "g" + String(n).padStart(5, "0");
export const fold = (s) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .trim();
export const areaOrder = [
  "control",
  "settlement",
  "markets",
  "assets",
  "payments",
  "infrastructure",
  "governance",
  "nfts",
  "culture",
  "community",
  "public",
  "services",
];
export function icon(name) {
  const paths = {
    copy: "M8 8h12v13H8zM16 5V3H4v13h1",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
    search: "M18 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0M16 16l6 6",
    chevron: "m6 9 6 6 6-6",
    arrow: "M3 12h17m-7-7 7 7-7 7",
    ext: "M6 18 18 6M7 6h11v11",
    globe:
      "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c6 4 6 16 0 20-6-4-6-16 0-20",
    control:
      "M3 7h16Q21 7 21 9v10Q21 21 19 21H5q-2 0-2-2V7q0-2 2-2l12-3v5M21 12h-6v4h6",
    settlement: "m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5",
    markets: "M3 21V4m0 17h18M7 16l4-6 4 2 6-9m-6 1 6-1v6",
    assets: "M12 2l9 6v8l-9 6-9-6V8l9-6Zm0 0v20M3 8l18 8M3 16l18-8",
    payments: "M2 7h20l-5-5M22 17H2l5 5",
    infrastructure: "M3 4h18v6H3zM3 14h18v6H3zM6 7h1M6 17h1",
    governance: "M2 8l10-6 10 6H2Zm3 3v7m7-7v7m7-7v7M2 21h20",
    community:
      "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 4 5v2",
    nfts: "M12 2l9 5v10l-9 5-9-5V7zM8.5 16V8l7 8V8",
    culture:
      "M2 4h20v16H2zM2 17l7-7 6 6 3-3 4 4M18 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0",
    public: "M12 2v20m-5 0h10M3 7l9-2 9 2M5 7l-4 9h8L5 7Zm14 0-4 9h8l-4-9Z",
    services:
      "M4 15 12 6l8 9M7 18h10M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0m16 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    link: "M9 15l6-6M7 10l-3 3a5 5 0 0 0 7 7l3-3m3-3 3-3a5 5 0 0 0-7-7l-3 3",
    book: "M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1zM12 5v16",
    warning: "M12 3 1.8 21h20.4L12 3ZM12 9v5m0 3v.2",
    menu: "M2 6h20M2 12h20M2 18h20",
  };
  return (
    '<svg aria-hidden="true" class="i i-' +
    name +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
export function rank(en, local, query, products = []) {
  const q = fold(query);
  if (!q) return [];
  const exactNames = new Set(
    products
      .filter((x) => x.id && [x.term, ...(x.aliases ?? [])].some((s) => fold(s) === q))
      .map((x) => x.id),
  );
  const buckets = [[], [], [], [], []];
  for (let n = 0; n < en.length; n++) {
    const a = fold(en[n]),
      b = local === en ? a : fold(local[n]),
      id = key(n + 1);
    if (id === q || a === q || b === q || exactNames.has(id)) buckets[0].push(id);
    else if (
      a.startsWith(q + " (") ||
      b.startsWith(q + " (") ||
      (q.endsWith("s") && a === q.slice(0, -1) + " (6529)")
    )
      buckets[1].push(id);
    else if (a.startsWith(q) || b.startsWith(q)) buckets[2].push(id);
    else if (a.includes(" " + q) || b.includes(" " + q)) buckets[3].push(id);
    else if (a.includes(q) || b.includes(q)) buckets[4].push(id);
  }
  return buckets.flat();
}

// English keys and catalog text are public. Queries stay in the browser.
export function messageIndex(rows, translated, other) {
  return rows.map(([catalog, id, english, kind], i) => {
    const value = translated?.[i] ?? english;
    return {
      catalog,
      index: i,
      id,
      kind,
      value,
      english,
      other: other?.[i],
      token: catalog + ":" + id,
      terms: [english, value, id, catalog + ":" + id].map(fold),
    };
  });
}
export function findMessages(items, query) {
  const q = fold(query);
  if (!q) return [];
  const groups = [[], [], [], [], [], []];
  for (const item of items) {
    let best = groups.length;
    for (const [index, term] of item.terms.entries()) {
      const pos = term.indexOf(q);
      if (pos < 0) continue;
      best = Math.min(
        best,
        term === q
          ? 0
          : index >= 2
            ? 5
            : term === "6529 " + q
              ? 1
              : pos === 0
                ? 2
                : term[pos - 1] === " "
                  ? 3
                  : 4,
      );
    }
    if (best < groups.length) groups[best].push(item);
  }
  return groups.flatMap((g) =>
    g.sort((a, b) => a.value.length - b.value.length),
  );
}
// Keep the original string intact on the detail screen. Only shorten the list.
export function messageExcerpt(value, query) {
  const text = value.replace(/\s+/gu, " ").trim();
  const match =
    query &&
    text.match(new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu"));
  const start = match ? Math.max(0, match.index - 42) : 0;
  const end = Math.max(
    start + 132,
    match ? match.index + match[0].length + 24 : 0,
  );
  const left = start && /[\uDC00-\uDFFF]/.test(text[start]) ? start - 1 : start;
  const right = /[\uDC00-\uDFFF]/.test(text[end]) ? end + 1 : end;
  return (
    (left ? "…" : "") +
    (match
      ? esc(text.slice(left, match.index)) +
        "<mark>" +
        esc(match[0]) +
        "</mark>" +
        esc(text.slice(match.index + match[0].length, right))
      : esc(text.slice(left, right))) +
    (text.length > right ? "…" : "")
  );
}
export function areaName(key) {
  return key
    .replace(/[-_]/g, " ")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(
      /\b(ai|api|nft|tdh|xtdh|ens|qr|ipfs|url|id|ui|faq|nfts)\b/gi,
      (s) => (s.toLowerCase() === "nfts" ? "NFTs" : s.toUpperCase()),
    )
    .replace(/^./, (s) => s.toUpperCase());
}
export function route(pathname, m) {
  const [, p = "", id = "", extra] = pathname.split("/");
  if (
    extra !== undefined ||
    (id && !["language", "term", "protocol", "topic", "docs"].includes(p))
  )
    return ["404", ""];
  if (
    !p ||
    [
      "topics",
      "protocols",
      "languages",
      "review",
      "search",
      "about",
      "license",
      "updates",
    ].includes(p)
  )
    return [p || "home", ""];
  if (
    p === "term" &&
    /^g\d{5}$/.test(id) &&
    +id.slice(1) > 0 &&
    +id.slice(1) <= m.count
  )
    return [p, id];
  if (
    (p === "docs" && (!id || (m.guides ?? []).includes(id))) ||
    (p === "language" && Object.hasOwn(m.languages, id)) ||
    (p === "protocol" && Object.hasOwn(m.protocols, id)) ||
    (p === "topic" && Object.hasOwn(m.topics, id))
  )
    return [p, id];
  return ["404", ""];
}
export function availableDefinitions(m, tag) {
  const missing = new Set(m.holds || []);
  for (const entry of m.pending)
    if (entry.locales.includes(tag)) missing.add(entry.id);
  return m.count - missing.size;
}

export function catalogTotals(m, inherited) {
  const tags = Object.keys(m.languages);
  const keys = m.messages.websiteKeys + m.messages.translateKeys;
  return {
    keys: m.count + keys,
    languages: tags.length,
    translations: tags.reduce(
      (n, tag) =>
        tag === "en-US"
          ? n
          : n + availableDefinitions(m, tag) + keys - inherited[tag],
      0,
    ),
  };
}

export function render({
  meta: m,
  locale: l,
  compare: c,
  strings,
  comparisonStrings,
  messages = [],
  messageError = false,
  path,
  params,
  en,
  local,
  byTopic,
  records,
  manual,
  asset,
  staticTerm = false,
}) {
  const [page, id] = route(path, m),
    langs = m.languages,
    source = "en-US";
  const t = (k) => esc(strings[k] ?? k);
  const fmt = new Intl.NumberFormat(l),
    num = (n) => fmt.format(n);
  const url = (path, values = {}) => {
    const q = new URLSearchParams();
    if (
      (l !== source || params.has("lang") || page === "language") &&
      !path.startsWith("/language/")
    )
      q.set("lang", l);
    if (
      c &&
      (path.startsWith("/term/") || path === "/search" || path === "/search/")
    )
      q.set("compare", c);
    for (const [k, v] of Object.entries(values)) if (v) q.set(k, v);
    return esc(path + (q.size ? "?" + q : ""));
  };
  const label = (i, tag = l) =>
    '<bdi lang="' +
    tag +
    '">' +
    esc((tag === source ? en : local)[+i.slice(1) - 1]) +
    "</bdi>";
  const link = (i, cls = "") =>
    '<a class="' +
    cls +
    '" href="' +
    url("/term/" + i) +
    '">' +
    label(i) +
    "</a>";
  const flag = (tag) =>
    '<svg aria-hidden="true" focusable="false" class="langFlag" width="18" height="12" viewBox="0 0 24 16"><use width="24" height="16" href="' +
    asset +
    "/language-flags.svg#" +
    tag +
    '"></use></svg>';
  const langOptions = (selected, omit = "", excluded = []) =>
    Object.entries(langs)
      .filter(([tag]) => tag !== omit && !excluded.includes(tag))
      .map(
        ([tag, lang]) =>
          '<option value="' +
          tag +
          '"' +
          (tag === selected ? " selected" : "") +
          ' dir="auto">' +
          esc(lang.native) +
          (lang.native === lang.english ? "" : " · " + esc(lang.english)) +
          "</option>",
      )
      .join("");
  const languageName = (x) =>
    esc(x.native) + (x.native === x.english ? "" : " · " + esc(x.english));
  const stats = m.totals
    ? '<dl class="stats">' +
      [
        ["keysTotal", m.totals.keys],
        ["languages", m.totals.languages],
        ["translationsTotal", m.totals.translations],
      ]
        .map(
          ([label, count]) =>
            "<div><dt>" +
            (label === "keysTotal"
              ? '<a href="' +
                url("/language/" + l) +
                '#breakdown">' +
                t(label) +
                "</a>"
              : t(label)) +
            "</dt><dd>" +
            num(count) +
            "</dd></div>",
        )
        .join("") +
      "</dl>"
    : "";
  const totalKeys =
    m.totals?.keys ??
    m.count + (m.messages?.websiteKeys ?? 0) + (m.messages?.translateKeys ?? 0);
  const keyCount = (n) => t("keysTotal") + " · " + num(n);
  const breakdown = [
    ["home", m.count, "/topics"],
    ...(m.messages
      ? [
          ["websiteKeys", m.messages.websiteKeys, "websiteKeys"],
          ["translateKeys", m.messages.translateKeys, "translateKeys"],
        ]
      : []),
  ];
  const keySummary = () =>
    '<dl class="breakdown" id="breakdown">' +
    breakdown
      .map(
        ([label, count, to]) =>
          '<div><dt><a href="' +
          (to.startsWith("/") ? url(to) : libraryUrl({ group: to })) +
          '">' +
          t(label) +
          "</a></dt><dd>" +
          num(count) +
          "</dd></div>",
      )
      .join("") +
    "<div><dt>" +
    t("total") +
    "</dt><dd>" +
    num(totalKeys) +
    "</dd></div></dl>";
  const options = [
    "home",
    "catalogs",
    "topics",
    "protocols",
    "languages",
    "review",
    "updates",
  ];
  const icons = [
    "book",
    "infrastructure",
    "settlement",
    "services",
    "globe",
    "governance",
    "clock",
  ];
  const nav = options
    .map(
      (k, i) =>
        '<a href="' +
        url(k === "home" ? "/" : k === "catalogs" ? "/search" : "/" + k) +
        '"' +
        (k === page ||
        (k === "home" && page === "term") ||
        (k === "catalogs" && page === "search" && !params.get("q")) ||
        (["protocols", "topics", "languages"].includes(k) &&
          k.slice(0, -1) === page)
          ? ' aria-current="page"'
          : "") +
        ' aria-label="' +
        t(k) +
        '">' +
        icon(icons[i]) +
        "<span>" +
        t(k) +
        "</span></a>",
    )
    .join("");
  const logo =
    '<a href="' +
    url("/") +
    '" class="logo" lang="en"><img width="40" height="40" src="' +
    asset +
    '/6529.svg" alt="6529"> <span dir="ltr">Translate</span></a>';
  const agentLink =
    '<a href="/llms.txt" class="agents">' + t("agents") + "</a>";
  const warning =
    '<aside class="beta">' +
    icon("warning") +
    "<div><strong>" +
    t("beta") +
    "</strong> " +
    t("warning") +
    "</div></aside>";
  const header =
    '<a class="skip" href="#main">' +
    t("skip") +
    '</a><header><div class="bound bar"><div class="rail">' +
    logo +
    '<a class="network" href="https://6529.io/">' +
    t("networkResource").replace(
      "6529 Network",
      '<bdi lang="en">6529 Network</bdi>',
    ) +
    "</a>" +
    '<nav id="navigation" aria-label="' +
    t("nav") +
    '">' +
    nav +
    "</nav></div>" +
    '<div class="utilities">' +
    agentLink +
    '<label class="picker">' +
    flag(l) +
    '<bdi lang="' +
    l +
    '">' +
    esc(langs[l].native) +
    "</bdi>" +
    icon("chevron") +
    '<select id="lang" aria-label="' +
    t("language") +
    '">' +
    langOptions(l) +
    '</select></label><button hidden type="button" aria-controls="navigation" aria-expanded="false" id="menu" aria-label="' +
    t("menu") +
    '">' +
    icon("menu") +
    "</button></div></div></header>";
  const query = (params.get("q") || "").slice(0, 150);
  const search =
    '<form role="search" action="/search" class="search">' +
    icon("search") +
    '<input name="q" type="search" maxlength="150" aria-label="' +
    t("search") +
    '" placeholder="' +
    t("searchBox") +
    '" value="' +
    esc(query) +
    '" autocomplete="off" required>' +
    '<input type="hidden" name="lang" value="' +
    l +
    '"><button aria-label="' +
    t("searchButton") +
    '">' +
    icon("arrow") +
    "</button></form>";
  const anchor = (to, k) =>
    '<a class="textlink" href="' +
    url(to) +
    '">' +
    t(k) +
    icon("arrow") +
    "</a>";
  const external = (to, k) =>
    '<a class="textlink" href="' + esc(to) + '">' + t(k) + icon("ext") + "</a>";
  const footer =
    '<footer><div class="bound"><div>' +
    logo +
    [
      ["/about", "about"],
      ["/review", "review"],
      ["/llms.txt", "agents"],
      ["/docs", "guides"],
      ["/license", "licence"],
      ["/updates", "updates"],
    ]
      .map(
        ([path, label]) =>
          '<a href="' +
          (path === "/llms.txt" ? path : url(path)) +
          '">' +
          t(label) +
          "</a>",
      )
      .join("") +
    '</div><p class="released" hidden></p><p class="rights">' +
    '<a href="' +
    url("/license") +
    '#apache">' +
    t("licenseSoftware") +
    " · <bdi>Apache 2.0</bdi></a>" +
    '<a href="' +
    url("/license") +
    '#cc0">' +
    t("licenseOriginal") +
    " · <bdi>CC0 1.0</bdi></a>" +
    "</p><p>" +
    t("hint") +
    "</p></div></footer>";
  const ids = (k) => byTopic[k] || [];
  const areaList = (a) =>
    Object.keys(m.topics).filter((k) => m.topics[k].domain === a);
  const areaIcon = (a) => '<span class="tile ' + a + '">' + icon(a) + "</span>";
  const title = (s, sub = "") =>
    "<h1>" + s + "</h1>" + (sub ? '<p class="lede">' + sub + "</p>" : "");
  const dirList = (items) =>
    '<div class="directory">' + items.join("") + "</div>";
  const row = (path, label, hint = "", ico = "") =>
    '<a class="row" href="' +
    url(path) +
    '">' +
    ico +
    "<span>" +
    label +
    (hint ? "<small>" + hint + "</small>" : "") +
    "</span>" +
    icon("arrow") +
    "</a>";
  const filterBox = (label) =>
    '<div class="directoryFilter" hidden><label>' +
    icon("search") +
    '<input type="search" id="filter-list" aria-label="' +
    t("find") +
    " · " +
    t(label) +
    '" placeholder="' +
    t("find") +
    " · " +
    t(label) +
    '" autocomplete="off"></label><output for="filter-list"><span class="filterLabel">' +
    t(label) +
    ' · </span><span class="filterCount"></span></output></div>';
  const areaGroup = (a) =>
    '<section id="' +
    a +
    '"><h2>' +
    areaIcon(a) +
    t("area." + a) +
    "</h2>" +
    dirList(
      areaList(a).map((k) =>
        row(
          "/topic/" + k,
          t("topic." + k),
          num(ids(k).length) + " " + t("concepts"),
        ),
      ),
    ) +
    "</section>";
  let main = "";
  function list(all) {
    const n = 48,
      p = Math.min(
        Math.max(1, parseInt(params.get("page"), 10) || 1),
        Math.max(1, Math.ceil(all.length / n)),
      );
    const pathPage = (value) =>
      url(path, { page: String(value) }) +
      (query
        ? "#" + esc(new URLSearchParams({ q: query }).toString())
        : page === "search" && params.has("group")
          ? "#group=" + encodeURIComponent(params.get("group"))
          : "");
    if (!all.length) return '<p role="status">' + t("empty") + "</p>";
    return (
      (page === "search" && query
        ? ""
        : '<p class="total">' +
          num(all.length) +
          " · " +
          t(
            page === "protocol" || params.get("group") === "protocolTerms"
              ? "terms"
              : "concepts",
          ) +
          "</p>") +
      dirList(
        all.slice((p - 1) * n, p * n).map((i, index) => {
          const origin = ["topic", "protocol"].includes(page)
            ? { from: page + "/" + id }
            : {};
          if (typeof i !== "string")
            return (
              (index === 0 || typeof all[(p - 1) * n + index - 1] === "string"
                ? '<h2 class="category">' +
                  t("catalogs") +
                  " · " +
                  num(all.filter((v) => typeof v !== "string").length) +
                  "</h2>"
                : "") +
              '<a class="row" href="' +
              libraryUrl({ subject: i.term, ...origin }) +
              '"><span><bdi>' +
              esc(productName(i)) +
              "</bdi><small>" +
              keyCount(i.positions.length) +
              "</small></span>" +
              icon("arrow") +
              "</a>"
            );
          return (
            (index === 0 && all.some((v) => typeof v !== "string")
              ? '<h2 class="category">' +
                t("home") +
                " · " +
                num(all.filter((v) => typeof v === "string").length) +
                "</h2>"
              : "") +
            '<a class="row" href="' +
            url("/term/" + i, origin) +
            '" aria-labelledby="result-' +
            i +
            '" aria-describedby="detail-' +
            i +
            '"><span><span id="result-' +
            i +
            '">' +
            label(i) +
            "</span>" +
            (query &&
            ([en, local].some(
              (names) => fold(names[+i.slice(1) - 1]) === fold(query),
            ) ||
              products.some(
                (x) =>
                  x.id === i &&
                  [x.term, ...(x.aliases ?? [])].some(
                    (term) => fold(term) === fold(query),
                  ),
              ))
              ? '<span class="definitionPreview" data-entry="' + i + '"></span>'
              : "") +
            '<small id="detail-' +
            i +
            '">' +
            (page === "protocol" || params.get("group") === "protocolTerms"
              ? t("definition") + " · "
              : "") +
            (l === source ? t("topic." + m.topicOf[i]) : label(i, source)) +
            "</small></span>" +
            icon("arrow") +
            "</a>"
          );
        }),
      ) +
      (all.length > n
        ? '<div class="pager">' +
          (p > 1
            ? '<a href="' + pathPage(p - 1) + '">' + t("previousPage") + "</a>"
            : "") +
          "<bdi>" +
          num(p) +
          " / " +
          num(Math.ceil(all.length / n)) +
          "</bdi>" +
          (all.length > p * n
            ? '<a href="' + pathPage(p + 1) + '">' + t("nextPage") + "</a>"
            : "") +
          "</div>"
        : "")
    );
  }
  const evidence = (i) => m.evidence[i]?.status;
  function brief(selection, protocol = "") {
    const open = selection.filter(
      (i) =>
        !m.reviews.some((r) => r.locale === l && r.id === i) &&
        !(m.holds || []).includes(i) &&
        !m.pending.some((p) => p.id === i && p.locales.includes(l)),
    );
    if (!open.length) return "";
    const group = protocol ? protocol + " · " + l : l;
    const subject = "Glossary review · " + group;
    const task = [
      esc(subject),
      repo + "/tree/" + m.commit,
      "",
      t("instructions"),
      t("taskInstructions"),
      t("caution"),
      repo + "/blob/main/glossary/reference/CONTRIBUTE.md",
      "",
      ...open.map(
        (i) => "- [ ] " + i + " · " + m.origin + "/term/" + i + "?lang=" + l,
      ),
    ].join("\n");
    const issues =
      repo + "/issues?q=" + encodeURIComponent('"' + subject + '"');
    const project = new URL(repo + "/issues/new");
    project.searchParams.set("title", subject);
    project.searchParams.set(
      "body",
      [
        "Review " + group,
        repo + "/tree/" + m.commit,
        repo + "/blob/main/glossary/reference/CONTRIBUTE.md",
        "Check existing work before posting. Send sensitive findings privately. Use fictional examples only.",
        "",
        ...open.map((i) => "- [ ] " + i),
        "",
        "Who will check these entries?",
      ].join("\n"),
    );
    return (
      '<details class="brief"><summary>' +
      t("reviewBrief") +
      '</summary><pre dir="auto">' +
      task +
      '</pre><div class="actions"><button type="button" id="copy-brief">' +
      t("copyTask") +
      '</button><span id="brief-status" role="status"></span>' +
      external(issues, "check") +
      external(
        project.href.length <= 1900
          ? project.href
          : repo + "/issues/new?title=" + encodeURIComponent(subject),
        "suggest",
      ) +
      "</div></details>"
    );
  }
  const reviewList = (lang, arr) =>
    '<section class="tasks" id="review-tasks"><h2>' +
    t("reviewTask") +
    "</h2><p>" +
    t("instructions") +
    "</p>" +
    "<ol>" +
    arr
      .slice(0, 10)
      .map(
        (i) =>
          '<li><a href="' +
          url("/term/" + i, { lang, compare: lang === source ? "" : source }) +
          '">' +
          label(i, lang) +
          " <small>" +
          i +
          "</small></a></li>",
      )
      .join("") +
    "</ol>" +
    brief(arr) +
    anchor("/docs/corrections", "guide") +
    "</section>";
  const libraryUrl = (fields) =>
    url("/search") + "#" + esc(new URLSearchParams(fields).toString());
  const protocol = new Set(m.protocols["6529"]?.ids || []);
  const products = m.products || [];
  const linkedTerms = (slug) => [
    ...m.protocols[slug].ids,
    ...products.filter((x) => (x.protocol || "6529") === slug && !x.id),
  ];
  const back = (href, text) =>
    '<a class="textlink back" href="' +
    href +
    '">' +
    icon("arrow") +
    "<bdi>" +
    esc(text) +
    "</bdi></a>";
  const subjectUrl = (x) => libraryUrl({ subject: x.term });
  function sourcePage(item) {
    const from = params.get("from");
    if (!from) return "";
    const [kind, slug] = route("/" + from, m);
    const collection =
      kind === "protocol"
        ? linkedTerms(slug)
        : kind === "topic"
          ? ids(slug)
          : [];
    const offset = collection.indexOf(item);
    if (offset < 0) return "";
    const pos = Math.floor(offset / 48) + 1;
    return back(
      url("/" + kind + "/" + slug, pos > 1 ? { page: String(pos) } : {}),
      kind === "protocol" ? m.protocols[slug].name : strings["topic." + slug],
    );
  }
  const productName = (x) => messages[x.label]?.value || x.term;
  const productList = (items) =>
    dirList(
      items.map(
        (x) =>
          '<a class="row" href="' +
          subjectUrl(x) +
          '"><span><bdi>' +
          esc(productName(x)) +
          "</bdi> <small>" +
          (productName(x) !== x.term
            ? '<bdi lang="en">' + esc(x.term) + "</bdi> · "
            : "") +
          t("allKeys") +
          " · " +
          num(x.positions.length) +
          "</small></span>" +
          icon("arrow") +
          "</a>",
      ),
    );
  const protocolTotals = (k) => num(linkedTerms(k).length) + " · " + t("terms");
  const shelves = () =>
    m.messages
      ? '<section class="library"><div class="sectionTitle"><h2>' +
        t("ecosystem") +
        "</h2></div><p>" +
        t("showSiteText") +
        "</p>" +
        dirList(
          ["websiteKeys", "translateKeys"].map(
            (kind) =>
              '<a class="row" href="' +
              libraryUrl({ group: kind }) +
              '"><span>' +
              t(kind) +
              " <small>" +
              num(m.messages[kind]) +
              "</small></span>" +
              icon("arrow") +
              "</a>",
          ),
        ) +
        "</section>"
      : "";
  const catalogGroup = (x) =>
    x.catalog === "sitewide" ? x.id.split(".")[0] : x.catalog;
  function catalogPage() {
    const group = params.get("group"),
      token = params.get("token"),
      area = params.get("area");
    const warning = messageError
      ? '<p role="status">' + t("messageLoadError") + "</p>"
      : "";
    const line = (item) =>
      '<a class="row messageRow" href="' +
      libraryUrl({ token: item.token }) +
      '"><span><bdi>' +
      messageExcerpt(item.value, query || params.get("subject")) +
      '</bdi><small dir="ltr">' +
      esc(item.catalog + " / " + item.id) +
      "</small></span>" +
      icon("arrow") +
      "</a>";
    const compareControl =
      "<label>" +
      t("comparison") +
      ' <select id="compare"><option value="">' +
      t("off") +
      "</option>" +
      langOptions(c, l) +
      "</select></label>";
    const subject = params.get("subject");
    if (subject) {
      const entry = products.find((x) => x.term === subject);
      if (!entry || !messages.length) return warning || title(t("notFound"));
      const explanation = messages[entry.description];
      const n = Math.min(
        Math.ceil(entry.positions.length / 40),
        Math.max(1, parseInt(params.get("batch"), 10) || 1),
      );
      const advance = (batch, label) =>
        '<a href="' +
        libraryUrl({
          subject,
          batch,
          ...(sourcePage(entry) ? { from: params.get("from") } : {}),
        }) +
        '">' +
        t(label) +
        "</a>";
      return (
        (sourcePage(entry) ||
          back(url("/protocol/6529"), strings.protocolTerms)) +
        title(
          "<bdi>" + esc(productName(entry)) + "</bdi>",
          productName(entry) !== entry.term ? esc(entry.term) : "",
        ) +
        (entry.id ? link(entry.id) : "") +
        (explanation
          ? '<p dir="auto">' + esc(explanation.value) + "</p>"
          : "") +
        "<h2>" +
        t("allKeys") +
        " · " +
        num(entry.positions.length) +
        "</h2><p>" +
        t("keyHelp") +
        "</p>" +
        dirList(
          entry.positions
            .slice((n - 1) * 40, n * 40)
            .map((i) => line(messages[i])),
        ) +
        '<div class="pager">' +
        (n > 1 ? advance(n - 1, "previousPage") : "") +
        (n * 40 < entry.positions.length ? advance(n + 1, "nextPage") : "") +
        "</div>"
      );
    }
    if (token) {
      const item = messages.find((x) => x.token === token);
      if (!item) return warning || title(t("notFound"));
      const linked = products.filter((x) => x.positions.includes(item.index));
      const panel = (tag, value) =>
        '<article lang="' +
        tag +
        '" dir="' +
        direction(tag) +
        '"><h2>' +
        esc(langs[tag].native) +
        '</h2><p dir="auto">' +
        esc(value) +
        "</p></article>";
      const sourceKey =
        l === "en-GB" && item.catalog === "translate" ? "en-US" : l;
      const file =
        item.catalog === "translate"
          ? "site/strings/" + sourceKey + ".json"
          : "catalogs/" + item.catalog + "/" + sourceKey + ".json";
      return (
        anchor("/search", "catalogs") +
        title("<bdi>" + messageExcerpt(item.value) + "</bdi>", t(item.kind)) +
        '<div class="keyLine"><code dir="ltr" id="token">' +
        esc(item.token) +
        '</code><button type="button" hidden id="copy-key">' +
        t("messageKey") +
        " " +
        icon("copy") +
        '</button><span role="status" id="key-state"></span></div>' +
        compareControl +
        '<div class="catalog-panels">' +
        panel(l, item.value) +
        (c
          ? panel(c, item.other ?? item.english)
          : l !== source
            ? panel(source, item.english)
            : "") +
        '</div><div class="actions">' +
        external(repo + "/edit/main/" + file, "edit") +
        external(
          repo +
            "/issues/new?" +
            new URLSearchParams({
              title: item.token + " · " + l,
              body: file + "\n" + item.id + "\n" + m.commit,
            }),
          "suggest",
        ) +
        "</div>" +
        (linked.length
          ? "<section><h2>" +
            anchor("/protocol/6529", "protocolTerms") +
            "</h2>" +
            productList(linked) +
            "</section>"
          : "")
      );
    }
    if (group === "cryptoTerms" || group === "protocolTerms") {
      const selected = en
        .map((_, i) => key(i + 1))
        .filter((x) => protocol.has(x) === (group === "protocolTerms"));
      return (
        title(t(group)) +
        list(group === "protocolTerms" ? linkedTerms("6529") : selected)
      );
    }
    const searching = !!query;
    if (
      !searching &&
      !["sharedUI", "siteUI", "translateKeys", "websiteKeys"].includes(group)
    )
      return title(t("catalogs")) + shelves();
    const collection = searching
      ? findMessages(messages, query)
      : messages.filter((x) =>
          group === "websiteKeys"
            ? x.catalog !== "translate"
            : x.kind === group,
        );
    if (!searching && !area && group !== "translateKeys") {
      const sections = new Map();
      for (const x of collection) {
        const name = catalogGroup(x);
        sections.set(name, (sections.get(name) || 0) + 1);
      }
      return (
        title(t(group)) +
        "<p>" +
        t("keyHelp") +
        "</p>" +
        (group === "websiteKeys"
          ? '<div class="actions">' +
            ["sharedUI", "siteUI"]
              .map(
                (kind) =>
                  '<a href="' +
                  libraryUrl({ group: kind }) +
                  '">' +
                  t(kind) +
                  " · " +
                  num(m.messages[kind]) +
                  "</a>",
              )
              .join("") +
            "</div>"
          : "") +
        warning +
        filterBox("area") +
        dirList(
          [...sections]
            .sort(([a], [b]) => a.localeCompare(b, "en"))
            .map(
              ([name, n]) =>
                '<a class="row areaRow" href="' +
                libraryUrl({ group, area: name }) +
                '"><span><bdi lang="en" dir="ltr">' +
                esc(areaName(name)) +
                "</bdi> <small>" +
                keyCount(n) +
                "</small></span>" +
                icon("arrow") +
                "</a>",
            ),
        )
      );
    }
    const subset =
      searching || group === "translateKeys"
        ? collection
        : collection.filter((x) => catalogGroup(x) === area);
    const concepts = searching ? rank(en, local, query, products) : [];
    const chunk = Math.max(1, Number.parseInt(params.get("batch"), 10) || 1);
    const jump = (batch, k) =>
      '<a href="' +
      libraryUrl({ ...(searching ? { q: query } : { group, area }), batch }) +
      '">' +
      t(k) +
      "</a>";
    const counts = {};
    for (const item of subset) counts[item.kind] = (counts[item.kind] || 0) + 1;
    const section = (kind, items) =>
      items.length
        ? "<section><h2>" +
          t(kind) +
          " · " +
          num(counts[kind]) +
          "</h2>" +
          dirList(items.map(line)) +
          "</section>"
        : "";
    const part = subset.slice((chunk - 1) * 40, chunk * 40);
    const body =
      section(
        "translateKeys",
        part.filter((x) => x.kind === "translateKeys"),
      ) +
      section(
        "sharedUI",
        part.filter((x) => x.kind === "sharedUI"),
      ) +
      section(
        "siteUI",
        part.filter((x) => x.kind === "siteUI"),
      );
    const q = fold(query || "");
    const named = q
      ? products.filter((x) =>
          [x.term, productName(x), ...(x.aliases ?? [])].some((s) =>
            fold(s).includes(q),
          ),
        )
      : [];
    const hits = concepts.filter((x) => protocol.has(x));
    const general = concepts.filter((x) => !protocol.has(x));
    const jumps = [
      ["protocolTerms", hits.length],
      ["cryptoTerms", general.length],
      ["nameIndex", named.length],
      ["catalogs", subset.length],
    ].filter(([, count]) => count);
    const shortcuts =
      searching && jumps.length > 1
        ? '<div class="try jumpLinks">' +
          jumps
            .map(
              ([k, n]) =>
                '<a class="chip" data-target="matches-' +
                k +
                '" href="' +
                libraryUrl({
                  q: query,
                  section: k,
                  ...(chunk > 1 ? { batch: chunk } : {}),
                }) +
                '">' +
                t(k) +
                " · " +
                num(n) +
                "</a>",
            )
            .join("") +
          "</div>"
        : "";
    const dictionary = concepts.length
      ? (hits.length
          ? '<section><h2 tabindex="-1" id="matches-protocolTerms">' +
            t("protocolTerms") +
            "</h2>" +
            list(hits) +
            "</section>"
          : "") +
        (general.length
          ? '<section><h2 tabindex="-1" id="matches-cryptoTerms">' +
            t("cryptoTerms") +
            "</h2>" +
            list(general) +
            "</section>"
          : "")
      : "";
    const pager =
      '<div class="pager">' +
      (chunk > 1 ? jump(chunk - 1, "previousPage") : "") +
      (chunk * 40 < subset.length ? jump(chunk + 1, "nextPage") : "") +
      "</div>";
    return (
      (searching
        ? title(t("results"))
        : group === "translateKeys"
          ? title(t("translateKeys"), t("keyHelp"))
          : '<a href="' +
            libraryUrl({ group }) +
            '">' +
            t(group) +
            "</a>" +
            title(esc(area))) +
      warning +
      (!body && !dictionary && !warning && !named.length
        ? '<p role="status">' +
          t("missing") +
          '</p><div class="actions">' +
          anchor("/search", "clear") +
          anchor("/topics", "browse") +
          "</div>"
        : "") +
      shortcuts +
      dictionary +
      (named.length
        ? '<section><h2 tabindex="-1" id="matches-nameIndex">' +
          anchor("/protocol/6529", "nameIndex") +
          " · " +
          num(named.length) +
          "</h2>" +
          productList(named) +
          "</section>"
        : "") +
      (body
        ? '<div id="matches-catalogs" tabindex="-1">' + body + "</div>"
        : "") +
      pager
    );
  }
  if (page === "home") {
    const ideas = ["g00001", "g00011", "g00099", "g00124"];
    main =
      '<section class="hero"><div>' +
      title(t("title")) +
      search +
      '<div class="try">' +
      t("popular") +
      ideas.map((i) => link(i, "chip")).join("") +
      "</div>" +
      warning +
      stats +
      "</div></section>" +
      '<section class="homeareas"><div class="sectionTitle"><h2>' +
      t("browse") +
      "</h2>" +
      anchor("/topics", "allTopics") +
      "</div>" +
      '<div class="areas">' +
      areaOrder
        .map((a) => {
          const keys = areaList(a);
          return (
            '<a href="' +
            url("/topics") +
            "#" +
            a +
            '">' +
            areaIcon(a) +
            "<span>" +
            t("area." + a) +
            "<small>" +
            num(keys.length) +
            " " +
            t("topics") +
            " · " +
            num(keys.reduce((n, k) => n + ids(k).length, 0)) +
            " " +
            t("concepts") +
            "</small></span>" +
            icon("arrow") +
            "</a>"
          );
        })
        .join("") +
      "</div></section>" +
      '<section><div class="sectionTitle"><h2>' +
      t("protocols") +
      "</h2>" +
      anchor("/protocols", "allProtocols") +
      "</div>" +
      dirList(
        ["bitcoin", "ethereum", "solana", "ens", "ipfs", "6529"].map((k) =>
          row("/protocol/" + k, esc(m.protocols[k].name), protocolTotals(k)),
        ),
      ) +
      "</section>" +
      shelves() +
      '<section class="welcome"><p><strong>' +
      t("welcome") +
      "</strong></p><p>" +
      t("intro")
        .replace("{concepts}", num(m.count))
        .replace("{languages}", num(Object.keys(langs).length)) +
      "</p><p>" +
      t("purpose") +
      "</p><strong>" +
      anchor("/review", "invitation") +
      "</strong></section>";
  } else if (page === "topics")
    main =
      back(url("/"), strings.home) +
      title(t("topics")) +
      filterBox("topics") +
      areaOrder.map(areaGroup).join("") +
      shelves();
  else if (page === "topic") {
    const area = m.topics[id].domain;
    main =
      back(url("/topics") + "#" + area, strings.allTopics) +
      title(t("topic." + id), t("area." + area)) +
      list(ids(id));
  } else if (page === "protocols") {
    main =
      back(url("/"), strings.home) +
      title(t("protocols"), t("networkIntro")) +
      filterBox("protocols") +
      m.groups
        .map(
          (group, n) =>
            "<section><h2>" +
            t("group." + n) +
            "</h2>" +
            dirList(
              Object.entries(m.protocols)
                .filter(([, p]) => p.group === n)
                .map(([k, p]) =>
                  row("/protocol/" + k, esc(p.name), protocolTotals(k)),
                ),
            ) +
            "</section>",
        )
        .join("");
  } else if (page === "protocol") {
    const p = m.protocols[id];
    main =
      back(url("/protocols"), strings.allProtocols) +
      title(esc(p.name)) +
      list(linkedTerms(id)) +
      brief(p.ids, p.name);
  } else if (page === "languages" || page === "review") {
    main =
      page === "languages"
        ? title(t("languages"), t("languageHelp")) +
          stats +
          '<details class="counts"><summary>' +
          t("details") +
          "</summary><p>" +
          t("countMethod") +
          "</p>" +
          anchor("/language/" + l, "entriesTotal") +
          "</details>"
        : title(t("help"), t("helpText")) +
          '<div class="actions"><a class="reviewNow" href="' +
          url("/language/" + l) +
          '#review-tasks">' +
          flag(l) +
          esc(langs[l].native) +
          " · " +
          t("reviewTask") +
          icon("arrow") +
          "</a>" +
          anchor("/protocols", "allProtocols") +
          "</div>" +
          '<div class="note">' +
          t("caution") +
          " " +
          external(repo + "/security/advisories/new", "private") +
          '</div><div class="actions">' +
          anchor("/docs/corrections", "guide") +
          agentLink +
          anchor("/docs/agents", "developers") +
          external(repo + "/issues/111", "publicIndex") +
          "</div><h2>" +
          t("index") +
          "</h2><p>" +
          t("englishChecks") +
          " · " +
          num(m.checked) +
          " / " +
          num(m.count) +
          "</p>" +
          "<p>" +
          t("editorial") +
          "</p><h2>" +
          t("languages") +
          "</h2>";
    main +=
      filterBox("languages") +
      dirList(
        Object.entries(langs).map(([tag, x]) =>
          row(
            "/language/" + tag,
            flag(tag) +
              '<span class="languageName"><bdi lang="' +
              tag +
              '">' +
              esc(x.native) +
              "</bdi>" +
              (x.native === x.english ? "" : " · " + esc(x.english)) +
              "</span>",
            page === "languages" ? keyCount(totalKeys) : "",
          ),
        ),
      );
  } else if (page === "language") {
    main =
      anchor("/languages", "allLanguages") +
      title(flag(id) + languageName(langs[id]), id) +
      keySummary() +
      '<details class="counts"><summary>' +
      t("details") +
      "</summary><p>" +
      t("legendCounts") +
      "</p><p>" +
      t("entriesShown") +
      " · " +
      num(availableDefinitions(m, id)) +
      "</p></details>" +
      '<div class="actions">' +
      anchor("/topics", "browse") +
      anchor("/protocols", "protocols") +
      "</div>" +
      reviewList(id, m.queue[id]);
  } else if (page === "search") main = catalogPage();
  else if (["docs", "about", "license"].includes(page)) {
    const slug = page === "docs" ? id : page;
    const go = (k) => (k === "about" ? "/about" : "/docs/" + k);
    if (!slug)
      main =
        title(t("guides")) +
        Object.entries(manual.titles)
          .reduce(
            (groups, [k, v]) => {
              const group = [
                "hosting",
                "deployment",
                "publishing",
                "feedback",
                "alarms",
              ].includes(k)
                ? 2
                : [
                      "contributing",
                      "corrections",
                      "brief",
                      "integrity",
                      "benchmark",
                      "agents",
                      "instructions",
                      "project",
                      "security",
                    ].includes(k)
                  ? 1
                  : 0;
              groups[group].push(row(go(k), esc(v)));
              return groups;
            },
            [[], [], []],
          )
          .map(
            (items, i) =>
              "<section><h2>" +
              [t("read"), t("review"), esc(manual.titles.hosting)][i] +
              "</h2>" +
              dirList(items) +
              "</section>",
          )
          .join("") +
        anchor("/license", "licence");
    else
      main =
        back(url("/docs"), strings.guides) +
        (!l.startsWith("en-") && slug !== "license"
          ? '<p class="note">' +
            t("documentBeta") +
            ' <a href="' +
            url(path, { lang: "en-US" }) +
            '">' +
            t("englishDocument") +
            "</a></p>"
          : "") +
        '<div class="document">' +
        manual.html[slug] +
        (slug === "about"
          ? '<div class="actions">' +
            anchor("/docs/methodology", "reviewGuide") +
            anchor("/docs/interface", "catalogs") +
            anchor("/license", "licence") +
            "</div>"
          : "") +
        "</div>";
  } else if (page === "updates") {
    main =
      back(url("/"), strings.home) +
      title(t("updates"), t("historyIntro")) +
      '<div id="publications"><p role="status">' +
      (m.historyEnabled ? t("loading") : t("historyEmpty")) +
      "</p></div>";
  } else if (page === "404") main = title(t("notFound")) + anchor("/", "home");
  else if (page === "term") {
    const topic = m.topicOf[id],
      group = ids(topic),
      offset = group.indexOf(id),
      e = m.evidence[id];
    const excluded = m.pending
      .filter((p) => p.id === id)
      .flatMap((p) => p.locales);
    const available = Object.keys(langs).filter(
      (tag) => !excluded.includes(tag),
    );
    const actions = (tag) => {
      const links = contributionLinks({
        id,
        locale: tag,
        staticTerm,
        commit: m.commit,
        partSize: m.partSize,
      });
      return (
        '<div class="actions github-actions">' +
        (c
          ? '<bdi lang="' + tag + '">' + esc(langs[tag].native) + "</bdi>"
          : "") +
        external(links.edit, "edit") +
        external(links.issue, "suggest") +
        external(links.source, "original") +
        "</div>"
      );
    };
    const work = contributionLinks({
      id,
      locale: l,
      staticTerm,
      commit: m.commit,
      partSize: m.partSize,
    });
    const held = evidence(id) === "hold";
    const paired = c && !held;
    const explain = (tag) => {
      const heading = (k) =>
        esc((tag === l ? strings : comparisonStrings)?.[k] ?? strings[k]);
      const actual = records[tag] ? tag : source;
      const values = records[actual];
      const attrs = ' lang="' + tag + '" dir="' + direction(tag) + '"';
      const info = records[tag]
        ? ""
        : '<p class="note" lang="' +
          l +
          '" dir="' +
          direction(l) +
          '">' +
          t("stale") +
          "</p>";
      const title =
        '<div class="termHeading"' +
        attrs +
        ">" +
        info +
        '<div class="kicker" lang="' +
        actual +
        '" dir="auto">' +
        esc(langs[actual].native) +
        (c &&
        tag === l &&
        records[c]?.term === records[l]?.term &&
        evidence(id) !== "hold"
          ? '<span class="alsoLanguage" lang="' +
            c +
            '"> · <bdi>' +
            esc(langs[c].native) +
            "</bdi></span>"
          : "") +
        "</div>" +
        (tag === l ? "<h1" : "<h2") +
        ' lang="' +
        actual +
        '" dir="' +
        direction(actual) +
        '">' +
        esc(values.term) +
        (tag === l ? "</h1>" : "</h2>") +
        "</div>";
      if (held)
        return [
          "<article" +
            attrs +
            ">" +
            title +
            '<p class="note">' +
            heading("entriesHold") +
            "</p></article>",
        ];
      const fields = ["definition", "example", "distinction"].map(
        (k) =>
          '<div class="pairField"' +
          attrs +
          ">" +
          (paired
            ? '<span class="fieldLanguage" aria-hidden="true" lang="' +
              actual +
              '">' +
              esc(langs[actual].native) +
              "</span>"
            : "") +
          '<h2 class="field"' +
          (paired
            ? ' aria-label="' +
              heading(k) +
              " · " +
              esc(langs[actual].native) +
              '"'
            : "") +
          ">" +
          heading(k) +
          "</h2>" +
          '<p lang="' +
          actual +
          '" dir="' +
          direction(actual) +
          '">' +
          esc(values[k]) +
          "</p></div>",
      );
      if (paired) return [title, ...fields];
      return [
        "<article" + attrs + ">" + title + fields.join("") + "</article>",
      ];
    };
    const first = explain(l);
    const second = c ? explain(c) : [];
    // Keep the two versions of each field together in reading and display order.
    const entries = first.map((part, i) => part + (second[i] ?? "")).join("");
    const related = Object.entries(m.protocols).filter(([, p]) =>
      p.ids.includes(id),
    );
    const subjectsForEntry = products.filter((x) => x.id === id);
    const adjacent = group.slice(offset + 1, offset + 5);
    if (adjacent.length < 4)
      adjacent.push(...group.slice(0, Math.min(offset, 4 - adjacent.length)));
    main =
      '<div class="breadcrumbs">' +
      (sourcePage(id) ||
        back(url("/topic/" + topic), strings["topic." + topic])) +
      "<bdi>" +
      id +
      "</bdi></div>" +
      '<div class="actions toolbar"><label>' +
      t("compare") +
      ' <select id="compare"><option value="">' +
      t("off") +
      "</option>" +
      langOptions(c, l, excluded) +
      "</select></label>" +
      "</div>" +
      (evidence(id) === "review"
        ? '<p class="note">' + t("notice") + "</p>"
        : "") +
      (paired ? '<article class="entries paired"' : '<div class="entries"') +
      (c &&
      records[c] &&
      records[c].term === records[l]?.term &&
      evidence(id) !== "hold"
        ? ' data-shared-title="true"'
        : "") +
      ">" +
      entries +
      (paired ? "</article>" : "</div>") +
      '<div class="actions share">' +
      (evidence(id) === "hold"
        ? back(url("/topic/" + topic), strings["topic." + topic])
        : '<span class="availability">' +
          t("availability").replace("{count}", num(available.length)) +
          "</span>") +
      '<button id="copy">' +
      icon("link") +
      t("copy") +
      '</button><span role="status" id="message"></span></div>' +
      (related.length
        ? "<section><h2>" +
          t("protocols") +
          "</h2>" +
          dirList(
            related.map(([slug, p]) =>
              row("/protocol/" + slug, esc(p.name), protocolTotals(slug)),
            ),
          ) +
          "</section>"
        : "") +
      (subjectsForEntry.length ? productList(subjectsForEntry) : "") +
      '<section class="sources"><h2>' +
      t("sources") +
      "</h2><p>" +
      t("ai") +
      " · " +
      (e?.status === "support"
        ? t("sourceCheck") +
          '</p><p><a dir="auto" rel="noreferrer" href="' +
          esc(e.url) +
          '">' +
          esc(e.title) +
          " · " +
          esc(e.section) +
          icon("ext") +
          "</a> · " +
          '<time dir="ltr">' +
          esc(e.date) +
          "</time>"
        : t("pending")) +
      "</p></section>" +
      "<section><h2>" +
      t("related") +
      '</h2><div class="try">' +
      adjacent.map((i) => link(i, "chip")).join("") +
      "</div></section>" +
      "<section><h2>" +
      t("correctTitle") +
      "</h2>" +
      (m.corrections && evidence(id) !== "hold"
        ? '<button type="button" hidden class="alternative">' +
          t("alternative") +
          icon("arrow") +
          "</button>"
        : "") +
      "<p>" +
      t("directFix") +
      "</p>" +
      actions(l) +
      (c ? actions(c) : "") +
      '<details class="resources"><summary>' +
      t("tools") +
      '</summary><div class="actions">' +
      external(work.search, "check") +
      external(work.pulls, "reviewLink") +
      anchor("/docs/corrections", "guide") +
      "</div></details>" +
      '<details class="brief feedback"><summary>' +
      t(
        m.corrections && evidence(id) !== "hold" ? "alternative" : "draftTitle",
      ) +
      "</summary>" +
      (m.corrections && evidence(id) !== "hold"
        ? "<p>" + t("publicNote") + "</p>"
        : "") +
      '<p id="mail-help">' +
      t(m.corrections && evidence(id) !== "hold" ? "fieldsHelp" : "mailHelp") +
      '</p><div hidden id="editor">' +
      (!m.corrections || evidence(id) === "hold"
        ? ""
        : "<label>" +
          t("language") +
          ' <select id="for-language">' +
          [l, c]
            .filter((tag) => tag && records[tag])
            .map(
              (tag) =>
                '<option value="' +
                tag +
                '">' +
                esc(langs[tag].native) +
                "</option>",
            )
            .join("") +
          "</select></label><label>" +
          t("correctionField") +
          ' <select id="which">' +
          ["definition", "term", "example", "distinction"]
            .map(
              (k) =>
                '<option value="' +
                k +
                '">' +
                t(k === "term" ? "termLabel" : k) +
                "</option>",
            )
            .join("") +
          '</select></label><div id="original-caption">' +
          t("originalText") +
          '</div><blockquote aria-labelledby="original-caption" id="original" dir="auto"></blockquote>') +
      '<label for="comment">' +
      t("proposal") +
      '</label><textarea autocomplete="off" dir="auto" maxlength="1000" rows="4" id="comment" aria-describedby="mail-help"></textarea>' +
      (!m.corrections || evidence(id) === "hold"
        ? ""
        : '<label for="why">' +
          t("reason") +
          '</label><textarea rows="2" autocomplete="off" maxlength="400" dir="auto" id="why"></textarea>') +
      '<div class="actions"><button type="button" id="copy-draft" disabled>' +
      t("copyDraft") +
      "</button></div>" +
      '<div role="status" id="draft-status"></div><textarea hidden rows="7" readonly dir="auto" id="manual" aria-label="' +
      t("manual") +
      '"></textarea></div>' +
      "<p>" +
      t("sendHelp") +
      '</p><small dir="ltr">' +
      id +
      " · " +
      l +
      " · " +
      (staticTerm ? "6529 Translate" : m.commit.slice(0, 8)) +
      "</small>" +
      (!m.corrections || evidence(id) === "hold"
        ? ""
        : '<div id="publication" hidden><h3>' +
          t("previewIssue") +
          '</h3><div id="preview"></div><details><summary>' +
          t("details") +
          '</summary><code dir="ltr" id="metadata"></code></details><p>' +
          t("retention") +
          '</p><label class="permission"><input type="checkbox" autocomplete="off" id="consent"> ' +
          t("publicConsent") +
          '</label><button type="button" disabled id="submit-correction">' +
          t("sendPublic") +
          '</button><p role="status" tabindex="-1" id="result"></p><button type="button" hidden id="check-receipt">' +
          t("statusCheck") +
          "</button></div>") +
      "</details></section>";
  }
  return (
    header +
    '<main class="bound ' +
    page +
    '" id="main" tabindex="-1">' +
    (page === "home" ? "" : '<div class="smallsearch">' + search + "</div>") +
    (page === "term" ? warning : "") +
    main +
    "</main>" +
    footer
  );
}
