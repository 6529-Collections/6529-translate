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
  "culture",
  "public",
  "services",
];
export function icon(name) {
  const paths = {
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
export function rank(en, local, query) {
  const q = fold(query);
  if (!q) return [];
  const buckets = [[], [], [], []];
  for (let n = 0; n < en.length; n++) {
    const a = fold(en[n]),
      b = local === en ? a : fold(local[n]),
      id = key(n + 1);
    if (id === q || a === q || b === q) buckets[0].push(id);
    else if (a.startsWith(q) || b.startsWith(q)) buckets[1].push(id);
    else if (a.includes(" " + q) || b.includes(" " + q)) buckets[2].push(id);
    else if (a.includes(q) || b.includes(q)) buckets[3].push(id);
  }
  return buckets.flat();
}

export function route(pathname, m) {
  const [, p = "", id = "", extra] = pathname.split("/");
  if (
    extra !== undefined ||
    (id && !["language", "term", "protocol", "topic"].includes(p))
  )
    return ["404", ""];
  if (
    !p ||
    ["topics", "protocols", "languages", "review", "search", "about"].includes(
      p,
    )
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
    (p === "language" && Object.hasOwn(m.languages, id)) ||
    (p === "protocol" && Object.hasOwn(m.protocols, id)) ||
    (p === "topic" && Object.hasOwn(m.topics, id))
  )
    return [p, id];
  return ["404", ""];
}
export function render({
  meta: m,
  locale: l,
  compare: c,
  strings,
  path,
  params,
  en,
  local,
  byTopic,
  records,
  asset,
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
  const langOptions = (selected, omit = "") =>
    Object.entries(langs)
      .filter(([tag]) => tag !== omit)
      .map(
        ([tag, lang]) =>
          '<option value="' +
          tag +
          '"' +
          (tag === selected ? " selected" : "") +
          ' dir="auto">' +
          esc(lang.native) +
          " · " +
          esc(lang.english) +
          "</option>",
      )
      .join("");
  const options = ["home", "topics", "protocols", "languages", "review"];
  const icons = ["book", "settlement", "services", "globe", "governance"];
  const nav = options
    .map(
      (k, i) =>
        '<a href="' +
        url(k === "home" ? "/" : "/" + k) +
        '"' +
        ([k, k.slice(0, -1)].includes(page) ? ' aria-current="page"' : "") +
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
    '<a href="/llms.txt" class="agents">' + t("agents") + icon("ext") + "</a>";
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
    '</a><header><div class="bound bar">' +
    logo +
    '<nav id="navigation" aria-label="' +
    t("nav") +
    '">' +
    nav +
    "</nav>" +
    '<div class="utilities">' +
    agentLink +
    '<label class="picker">' +
    icon("globe") +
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
    '<a href="' +
    url("/about") +
    '">' +
    t("about") +
    "</a>" +
    '<a href="' +
    url("/review") +
    '">' +
    t("review") +
    "</a>" +
    agentLink +
    '<a href="' +
    repo +
    '">GitHub ' +
    icon("ext") +
    "</a></div><p>" +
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
      (query ? "#" + esc(new URLSearchParams({ q: query }).toString()) : "");
    if (!all.length) return '<p role="status">' + t("empty") + "</p>";
    return (
      '<p class="total">' +
      num(all.length) +
      " · " +
      t("concepts") +
      "</p>" +
      dirList(
        all
          .slice((p - 1) * n, p * n)
          .map((i) =>
            row(
              "/term/" + i,
              label(i),
              l === source ? t("topic." + m.topicOf[i]) : label(i, source),
            ),
          ),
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
  const stats = (lang, selection = null) => {
    const done = new Set(
      m.reviews
        .filter(
          (r) => r.locale === lang && (!selection || selection.includes(r.id)),
        )
        .map((r) => r.id),
    );
    return (
      '<span class="total">' +
      t("recorded") +
      " · <bdi>" +
      num(done.size) +
      " / " +
      num(selection?.length ?? m.count) +
      "</bdi></span>"
    );
  };
  const human = (i, tag) =>
    m.reviews
      .filter((r) => r.id === i && r.locale === tag)
      .map(
        (r) =>
          '<a href="' +
          esc(r.pr) +
          '">' +
          t(r.kind === "protocol" ? "expert" : "community") +
          " · <bdi>" +
          esc(r.reviewer) +
          "</bdi></a>",
      )
      .join(" · ") || t("unreviewed");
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
      external(project.href, "suggest") +
      "</div></details>"
    );
  }
  const reviewList = (lang, arr) =>
    '<section class="tasks"><h2>' +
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
    external(repo + "/blob/main/glossary/reference/CONTRIBUTE.md", "guide") +
    "</section>";
  if (page === "home") {
    const ideas = ["g00001", "g00011", "g00099", "g00124"];
    main =
      '<section class="hero"><div><div class="kicker">' +
      num(m.count) +
      " " +
      t("concepts") +
      " <span>·</span> " +
      num(Object.keys(langs).length) +
      " " +
      t("languages") +
      "</div>" +
      title(t("title"), t("intro")) +
      warning +
      search +
      '<div class="try">' +
      t("popular") +
      ideas.map((i) => link(i, "chip")).join("") +
      "</div></div></section>" +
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
          row("/protocol/" + k, esc(m.protocols[k].name)),
        ),
      ) +
      "</section>";
  } else if (page === "topics")
    main = title(t("topics")) + areaOrder.map(areaGroup).join("");
  else if (page === "topic") {
    const area = m.topics[id].domain;
    main =
      anchor("/topics", "allTopics") +
      title(t("topic." + id), t("area." + area)) +
      list(ids(id));
  } else if (page === "protocols") {
    main =
      title(t("protocols"), t("networkIntro")) +
      m.groups
        .map(
          (group, n) =>
            "<section><h2>" +
            t("group." + n) +
            "</h2>" +
            dirList(
              Object.entries(m.protocols)
                .filter(([, p]) => p.group === n)
                .map(([k, p]) => row("/protocol/" + k, esc(p.name))),
            ) +
            "</section>",
        )
        .join("");
  } else if (page === "protocol") {
    const p = m.protocols[id];
    main =
      anchor("/protocols", "allProtocols") +
      title(esc(p.name), t("projectScope")) +
      list(p.ids) +
      "<section><h2>" +
      t("index") +
      "</h2>" +
      stats(l, p.ids) +
      brief(p.ids, p.name) +
      '<p><a class="textlink" href="' +
      url("/search", { q: p.name }) +
      '">' +
      t("searchButton") +
      " · " +
      esc(p.name) +
      icon("arrow") +
      "</a></p>" +
      "<p>" +
      t("taskInstructions") +
      "</p>" +
      external(repo + "/blob/main/glossary/reference/CONTRIBUTE.md", "guide") +
      "</section>";
  } else if (page === "languages" || page === "review") {
    main =
      page === "languages"
        ? title(t("languages"), t("languageHelp"))
        : title(t("help"), t("helpText")) +
          "<p>" +
          t("emailHelp") +
          "</p>" +
          agentLink +
          '<div class="note">' +
          t("caution") +
          " " +
          external(repo + "/security/advisories/new", "private") +
          '</div><div class="actions">' +
          external(
            repo + "/blob/main/glossary/reference/CONTRIBUTE.md",
            "guide",
          ) +
          external(repo + "/blob/main/AGENT-GUIDE.md", "developers") +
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
    main += dirList(
      Object.entries(langs).map(([tag, x]) =>
        row(
          "/language/" + tag,
          '<bdi lang="' +
            tag +
            '">' +
            esc(x.native) +
            "</bdi> · " +
            esc(x.english),
          stats(tag),
        ),
      ),
    );
  } else if (page === "language") {
    main =
      anchor("/languages", "allLanguages") +
      title(esc(langs[id].native), esc(langs[id].english) + " · " + id) +
      stats(id) +
      '<div class="actions">' +
      anchor("/topics", "browse") +
      anchor("/protocols", "protocols") +
      "</div>" +
      reviewList(id, m.queue[id]);
  } else if (page === "search")
    main = title(t("results")) + (query ? list(rank(en, local, query)) : "");
  else if (page === "about")
    main =
      title(t("aboutTitle"), t("aboutText")) +
      "<p>" +
      t("hint") +
      '</p><div class="actions">' +
      external(
        repo + "/blob/main/glossary/reference/REVIEW.md",
        "reviewGuide",
      ) +
      external(repo + "/blob/main/INTERFACE.md", "catalogs") +
      external(repo + "/blob/main/glossary/README.md#reuse", "licence") +
      external(repo, "view") +
      "</div>";
  else if (page === "404") main = title(t("notFound")) + anchor("/", "home");
  else if (page === "term") {
    const topic = m.topicOf[id],
      group = ids(topic),
      offset = group.indexOf(id),
      e = m.evidence[id];
    const links = contributionLinks({
      id,
      locale: l,
      commit: m.commit,
      partSize: m.partSize,
    });
    const explain = (tag) => {
      const rec = records[tag],
        missing = !rec;
      const values = rec || records[source],
        actual = missing ? source : tag;
      const info = missing ? '<p class="note">' + t("stale") + "</p>" : "";
      return (
        "<article>" +
        info +
        '<div class="kicker" lang="' +
        actual +
        '" dir="auto">' +
        esc(langs[actual].native) +
        "</div>" +
        (tag === l ? "<h1" : "<h2") +
        ' lang="' +
        actual +
        '" dir="' +
        direction(actual) +
        '">' +
        esc(values.term) +
        (tag === l ? "</h1>" : "</h2>") +
        (evidence(id) === "hold"
          ? '<p class="note">' + t("held") + "</p>"
          : ["definition", "example", "distinction"]
              .map(
                (k) =>
                  (tag === l ? '<h2 class="field">' : '<h3 class="field">') +
                  t(k) +
                  (tag === l ? "</h2>" : "</h3>") +
                  '<p lang="' +
                  actual +
                  '" dir="' +
                  direction(actual) +
                  '">' +
                  esc(values[k]) +
                  "</p>",
              )
              .join("")) +
        '<div class="human">' +
        human(id, actual) +
        "</div></article>"
      );
    };
    const adjacent = group.slice(offset + 1, offset + 5);
    if (adjacent.length < 4)
      adjacent.push(...group.slice(0, Math.min(offset, 4 - adjacent.length)));
    main =
      '<div class="breadcrumbs">' +
      anchor("/topic/" + topic, "topic." + topic) +
      "<bdi>" +
      id +
      "</bdi></div>" +
      '<div class="actions toolbar"><label>' +
      t("comparison") +
      ' <select id="compare"><option value="">' +
      t("off") +
      "</option>" +
      langOptions(c, l) +
      "</select></label>" +
      '<button id="copy">' +
      icon("link") +
      t("copy") +
      '</button><span role="status" id="message"></span></div>' +
      (evidence(id) === "review"
        ? '<p class="note">' + t("notice") + "</p>"
        : "") +
      '<div class="entries">' +
      explain(l) +
      (c ? explain(c) : "") +
      '</div><section class="sources"><h2>' +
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
          esc(e.date)
        : t("pending")) +
      '</p><div class="actions">' +
      external(links.source, "original") +
      external(
        repo + "/blob/main/glossary/reference/REVIEW.md",
        "reviewGuide",
      ) +
      "</div></section>" +
      "<section><h2>" +
      t("related") +
      '</h2><div class="try">' +
      adjacent.map((i) => link(i, "chip")).join("") +
      "</div></section>" +
      "<section><h2>" +
      t("correctTitle") +
      "</h2><p>" +
      t("caution") +
      " " +
      external(links.privateReport, "private") +
      "</p>" +
      '<details class="brief feedback"><summary>' +
      t("noGithub") +
      "</summary>" +
      '<p id="mail-help">' +
      t("mailHelp") +
      '</p><div hidden id="editor"><label for="comment">' +
      t("correction") +
      '</label><textarea autocomplete="off" dir="auto" maxlength="1000" rows="4" id="comment" aria-describedby="mail-help"></textarea>' +
      '<div class="actions"><button type="button" id="draft" disabled>' +
      t("draft") +
      '</button><button type="button" id="copy-draft" disabled>' +
      t("copyDraft") +
      "</button></div>" +
      '<div role="status" id="draft-status"></div><textarea hidden rows="7" readonly dir="auto" id="manual" aria-label="' +
      t("manual") +
      '"></textarea></div>' +
      "<p>" +
      t("sendHelp") +
      '<br><bdi>support@6529.io</bdi></p><small dir="ltr">' +
      id +
      " · " +
      l +
      " · " +
      m.commit.slice(0, 8) +
      "</small></details><p>" +
      t("issueIntro") +
      " " +
      t("public") +
      '</p><div class="actions">' +
      external(links.search, "check") +
      external(links.issue, "suggest") +
      external(links.edit, "edit") +
      external(links.guide, "guide") +
      "</div></section>";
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
