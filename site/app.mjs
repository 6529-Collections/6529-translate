import { suggestion } from "./contribute.mjs";
import {
  key,
  direction,
  render,
  route,
  rank,
  findMessages,
  messageIndex,
  fold,
} from "./views.mjs";

const base = new URL(".", import.meta.url);
const data = async (path) => {
  const response = await fetch(new URL(path, base), { credentials: "omit" });
  if (!response.ok) throw new Error("Could not load " + path);
  return response.json();
};
async function showPublications(commit, locale, labels) {
  const list = document.getElementById("publications");
  const footer = document.querySelector("footer .released");
  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: "UTC",
  });
  function time(value) {
    const el = document.createElement("time");
    el.dateTime = value;
    const display = dates.format(new Date(value));
    el.textContent = /\bM\d{1,2}\b/.test(display)
      ? new Date(value).toISOString().replace("T", " ").slice(0, 19) + " UTC"
      : display;
    return el;
  }
  const hash = /^[a-f0-9]{40}$/;
  const seen = new Set();
  const status = list?.querySelector('[role="status"]');
  async function show(id, button) {
    if (button?.getAttribute("aria-disabled") === "true") return;
    if (button) {
      button.setAttribute("aria-disabled", "true");
      status.textContent = labels.loading;
    }
    try {
      if (!hash.test(id) || seen.has(id)) throw Error();
      const { entries, older } = await data(
        "/assets/publications/" + id + ".json",
      );
      if (entries[0].commit !== id) throw Error();
      if (entries.some((item) => item.previous === item.commit))
        throw Error();
      if (id === commit) {
        footer.replaceChildren(
          labels.publishedOn + " · ",
          time(entries[0].published),
        );
        footer.hidden = false;
      }
      if (!list) return;
      const block = document.createDocumentFragment();
      for (const item of entries) {
        if (
          !hash.test(item.previous) ||
          !hash.test(item.commit) ||
          !/^[\w.-]+\/[\w.-]+$/.test(item.repository)
        )
          throw Error();
        const article = document.createElement("article");
        const ul = document.createElement("ul");
        for (const text of item.changes) {
          const li = document.createElement("li");
          li.dir = "auto";
          li.lang = "en";
          li.textContent = text;
          ul.append(li);
        }
        const link = document.createElement("a");
        link.href =
          "https://github.com/" +
          item.repository +
          "/compare/" +
          item.previous +
          "..." +
          item.commit;
        link.textContent = labels.changes + " · " + item.commit.slice(0, 8);
        article.append(time(item.published), ul, link);
        block.append(article);
      }
      if (older) {
        const more = document.createElement("button");
        more.textContent = labels.more;
        more.type = "button";
        more.addEventListener("click", () => show(older, more));
        block.append(more);
      }
      const first = block.firstElementChild;
      seen.add(id);
      status.textContent = "";
      if (button) {
        const restoreFocus = document.activeElement === button;
        button.replaceWith(block);
        if (restoreFocus) {
          first.tabIndex = -1;
          first.focus();
        }
      } else list.append(block);
    } catch {
      if (!list) return;
      status.textContent = labels.historyError;
      if (button) {
        button.removeAttribute("aria-disabled");
        button.textContent = labels.retry;
      } else {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = labels.retry;
        retry.addEventListener("click", () => show(id, retry));
        list.append(retry);
      }
    }
  }
  await show(commit);
}
let strings;
function setupDirectory(locale, strings) {
  const field = document.getElementById("filter-list");
  if (!field) return;
  const root = field.closest("main");
  const rows = Array.from(root.querySelectorAll(".directory .row"), (row) => {
    const tag = row.pathname.startsWith("/language/")
      ? row.pathname.split("/").pop()
      : "";
    return {
      row,
      name: fold(
        (row.querySelector(".languageName") ?? row).textContent + " " + tag,
      ),
    };
  });
  const groups = [...root.querySelectorAll("section")].filter((s) =>
    s.querySelector(".directory"),
  );
  const box = field.closest(".directoryFilter");
  box.hidden = false;
  function apply() {
    const q = fold(field.value);
    let count = 0;
    for (const { row, name } of rows) {
      row.hidden =
        !name.includes(q) &&
        !name.replaceAll(" ", "").includes(q.replaceAll(" ", ""));
      if (!row.hidden) count++;
    }
    for (const group of groups)
      group.hidden = !group.querySelector(".row:not([hidden])");
    box.querySelector(".filterCount").textContent = count
      ? new Intl.NumberFormat(locale).format(count)
      : strings.missing;
  }
  field.addEventListener("input", apply);
  apply();
}

async function previewDefinition(m, locale, strings) {
  await Promise.all(
    Array.from(document.querySelectorAll(".definitionPreview"), (el) =>
      fillPreview(el, m, locale, strings),
    ),
  );
}

async function fillPreview(el, m, locale, strings) {
  const id = el.dataset.entry;
  if (
    m.holds?.includes(id) ||
    m.pending?.some((x) => x.id === id && x.locales.includes(locale))
  )
    return;
  const folder = key(
    1 + m.partSize * Math.floor((+id.slice(1) - 1) / m.partSize),
  );
  try {
    const sources = await data("sources/" + folder + ".json");
    if (sources[id]?.status === "hold") return;
    const rows = await data("data/" + folder + "/" + locale + ".json");
    if (rows[id]?.definition) {
      el.textContent = rows[id].definition;
      const status = document.createElement("small");
      status.textContent =
        strings.ai +
        " · " +
        (sources[id]?.status === "support"
          ? strings.sourceCheck
          : strings.pending);
      el.append(status);
    }
  } catch {
    /* The term link remains usable when the preview is unavailable. */
  }
}

async function start() {
  const params = new URLSearchParams(location.search);
  const m = await data("index.json");
  const [page, id] = route(location.pathname, m);
  if (page === "search") {
    const hash = location.hash;
    for (const [key, value] of new URLSearchParams(hash.slice(1))) {
      if (
        ["q", "token", "group", "area", "batch", "subject", "from"].includes(
          key,
        )
      )
        params.set(key, value);
    }
    window.addEventListener("hashchange", () => {
      if (hash !== location.hash) location.reload();
    });
  }
  const valid = (l) => Object.hasOwn(m.languages, l);
  let saved;
  try {
    saved = localStorage.getItem("dictionary-language");
  } catch {
    /* Storage is optional. */
  }
  const lang = params.get("lang");
  const locale =
    page === "language"
      ? id
      : valid(lang)
        ? lang
        : valid(saved) && !lang
          ? saved
          : "en-US";
  const other = params.get("compare");
  const compare =
    valid(other) &&
    other !== locale &&
    !m.pending.some((p) => p.id === id && p.locales.includes(other)) &&
    (page === "term" || page === "search")
      ? other
      : "";
  if (page === "term" && other && !compare) {
    const cleaned = new URL(location.href);
    cleaned.searchParams.delete("compare");
    history.replaceState(history.state, "", cleaned);
  }
  const asset = base.pathname.slice(0, -1);
  const options = {
    meta: m,
    locale,
    compare,
    params,
    path: location.pathname,
    asset,
  };
  let library;
  function catalog() {
    const load = (tag) =>
      tag && tag !== "en-US" ? data("messages/" + tag + ".json") : null;
    return (library ??= Promise.all([
      data("messages/en-US.json"),
      load(locale),
      load(compare),
    ])
      .then(([rows, translated, other]) =>
        messageIndex(rows, translated, other),
      )
      .catch(() => {
        library = undefined;
        return null;
      }));
  }
  let catalogRequest;
  if (
    m.messages &&
    ((page === "protocol" && id === "6529" && locale !== "en-US") ||
      (page === "search" &&
        (params.has("subject") ||
          params.has("token") ||
          params.has("q") ||
          [
            "sharedUI",
            "siteUI",
            "websiteKeys",
            "translateKeys",
            "protocolTerms",
          ].includes(params.get("group")))))
  ) {
    catalogRequest = catalog().then((items) => {
      options.messages = items ?? undefined;
      options.messageError = !items;
    });
  }
  const list = async (tag) => data("names/" + tag + ".json");
  const localized = locale !== "en-US";
  const folder =
    page === "term"
      ? key(1 + m.partSize * Math.floor((+id.slice(1) - 1) / m.partSize))
      : "";
  const records = {};
  m.evidence = {};
  const entry = async (tag) => {
    if (m.pending.some((p) => p.id === id && p.locales.includes(tag))) return;
    const value = (await data("data/" + folder + "/" + tag + ".json"))[id];
    if (!value) throw new Error("Missing entry");
    records[tag] = value;
  };
  const [messages, en, local] = await Promise.all([
    data("strings/" + locale + ".json"),
    list("en-US"),
    localized ? list(locale) : null,
    catalogRequest,
    ...(page === "term" && compare
      ? [
          data("strings/" + compare + ".json").then((labels) => {
            options.comparisonStrings = labels;
          }),
        ]
      : []),
    ...(["docs", "about", "license"].includes(page)
      ? [
          data("manual/" + locale + ".json").then((x) => {
            options.manual = x;
          }),
        ]
      : []),
    ...(folder
      ? [
          data("sources/" + folder + ".json").then((rows) => {
            m.evidence = rows;
          }),
          ...[...new Set(["en-US", locale, compare].filter(Boolean))].map(
            entry,
          ),
        ]
      : []),
  ]);
  strings = messages;
  const names = local ?? en;
  for (const item of m.pending)
    if (item.locales.includes(locale))
      names[+item.id.slice(1) - 1] = en[+item.id.slice(1) - 1];
  const byTopic = {};
  for (const [i, k] of m.codes.entries()) {
    (byTopic[k] ??= []).push(key(i + 1));
  }
  Object.assign(byTopic, m.nftTopics);
  m.topicOf = Object.fromEntries(m.codes.map((k, i) => [key(i + 1), k]));
  const usingReader =
    page === "term" &&
    document.querySelector('meta[name="release"]')?.content === "reader";
  if (usingReader)
    document.querySelector('meta[name="release"]').content = m.commit;
  const renderNow =
    usingReader ||
    localized ||
    compare ||
    params.has("lang") ||
    page === "search" ||
    params.has("from") ||
    params.has("page") ||
    page === "language";
  if (renderNow) {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction(locale);
    document.getElementById("site").innerHTML = render({
      ...options,
      strings,
      records,
      en,
      local: names,
      byTopic,
    });
    document.title =
      (document.querySelector("h1")?.textContent || strings.title) +
      " · 6529 Translate";
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  setupDirectory(locale, strings);
  if (page === "search") {
    const preview = previewDefinition(m, locale, strings);
    // App results use fragments so a query stays in the browser. Their DOM
    // is built asynchronously, after native back navigation restores scroll.
    const results = document.getElementById("main");
    const savedPosition = history.state?.result;
    if (savedPosition && savedPosition.hash === location.hash) {
      const row = Array.from(results.querySelectorAll("a.row")).find(
        (a) => a.href === savedPosition.href,
      );
      if (row) {
        const restore = () =>
          window.scrollBy(
            0,
            row.getBoundingClientRect().top - savedPosition.top,
          );
        row.focus({ preventScroll: true });
        restore();
        const top = scrollY;
        void Promise.all([preview, document.fonts.ready]).then(() => {
          if (document.activeElement === row && scrollY === top) restore();
        });
      }
    }
    results.addEventListener("click", (event) => {
      const row = event.target.closest("a.row");
      if (
        row &&
        !event.defaultPrevented &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !event.altKey
      )
        history.replaceState(
          {
            ...history.state,
            result: {
              hash: location.hash,
              href: row.href,
              top: row.getBoundingClientRect().top,
            },
          },
          "",
        );
    });
    for (const item of document.querySelectorAll(".jumpLinks a")) {
      item.addEventListener("click", (event) => {
        const heading = document.getElementById(item.dataset.target);
        if (
          !heading ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        heading.focus({ preventScroll: true });
        heading.scrollIntoView();
      });
    }
    const section = new URLSearchParams(location.hash.slice(1)).get("section");
    if (section && !savedPosition)
      document.getElementById("matches-" + section)?.scrollIntoView();
    const copyKey = document.getElementById("copy-key");
    if (copyKey) {
      copyKey.hidden = false;
      copyKey.addEventListener("click", async () => {
        const token = document.getElementById("token");
        const state = document.getElementById("key-state");
        try {
          await navigator.clipboard.writeText(token.textContent);
          state.textContent = strings.done;
        } catch {
          getSelection()?.selectAllChildren(token);
          state.textContent = strings.manual;
        }
      });
    }
  }
  if (m.historyEnabled) void showPublications(m.commit, locale, strings);
  const menu = document.getElementById("menu");
  const nav = document.getElementById("navigation");
  function expand(open) {
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("collapsed", !open);
  }
  menu.hidden = false;
  expand(false);
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    expand(open);
    if (open) nav.querySelector("a").focus();
  });
  const marker = document.querySelector(".picker .langFlag");
  if (
    marker?.querySelector("use") &&
    CSS.supports("appearance", "base-select")
  ) {
    for (const option of document.querySelectorAll("#lang option")) {
      const icon = marker.cloneNode(true);
      icon
        .querySelector("use")
        .setAttribute(
          "href",
          new URL("language-flags.svg#" + option.value, base).href,
        );
      option.prepend(icon);
    }
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (
      (nav.contains(e.target) || menu.contains(e.target)) &&
      menu.getAttribute("aria-expanded") === "true"
    ) {
      expand(false);
      menu.focus();
    }
  });
  if (page === "term") {
    const alternative = document.querySelector("button.alternative");
    if (alternative) {
      alternative.hidden = false;
      alternative.addEventListener("click", () => {
        const form = document.querySelector("details.feedback");
        form.open = true;
        form.querySelector("summary").focus({ preventScroll: true });
        form.scrollIntoView();
      });
    }
    const field = document.getElementById("comment");
    const copy = document.getElementById("copy-draft");

    const status = document.getElementById("draft-status");
    const manual = document.getElementById("manual");
    const target = document.getElementById("for-language");
    const which = document.getElementById("which");
    const why = document.getElementById("why");
    const chosen = () => target?.value || locale;
    const read = () =>
      suggestion({
        id,
        locale: chosen(),
        commit: m.commit,
        origin: m.origin,
        comment: which
          ? [
              which.selectedOptions[0].text,
              field.value.trim(),
              why.value.trim(),
            ]
              .filter(Boolean)
              .join("\n")
          : field.value,
        term: records[chosen()]?.term ?? names[+id.slice(1) - 1],
      });
    const fallback = () => {
      status.textContent = strings.manual;
      manual.value = read().body;
      manual.hidden = false;
      manual.focus();
      manual.select();
    };
    field.addEventListener("input", () => {
      copy.disabled = !field.value.trim();
      status.textContent = "";
      manual.hidden = true;
    });
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(read().body);
        status.textContent = strings.copiedDraft;
      } catch {
        fallback();
      }
    });
    document.getElementById("editor").hidden = false;
    if (target?.value && crypto.subtle && m.corrections) {
      const consent = document.getElementById("consent"),
        send = document.getElementById("submit-correction"),
        result = document.getElementById("result"),
        statusButton = document.getElementById("check-receipt"),
        original = document.getElementById("original"),
        preview = document.getElementById("preview");
      const inputs = [target, which, why, field, consent];
      let receipt;
      function refresh() {
        const lang = chosen();
        field.lang = lang;
        original.lang = lang;
        preview.lang = lang;
        original.textContent = records[lang][which.value];
        const title = document.createElement("strong");
        title.textContent = [
          records[lang].term,
          m.languages[lang].native,
          which.selectedOptions[0].text,
        ].join(" · ");
        preview.replaceChildren(title);
        for (const [label, value] of [
          ["originalText", original.textContent],
          ["proposal", field.value.trim()],
          ["copyReason", why.value.trim()],
        ]) {
          if (!value) continue;
          const caption = document.createElement("small");
          caption.lang = locale;
          caption.dir = direction(locale);
          caption.textContent = strings[label];
          const text = document.createElement("p");
          text.dir = "auto";
          text.textContent = value;
          preview.append(caption, text);
        }
        document.getElementById("metadata").textContent = [
          id,
          lang,
          which.value,
          m.commit,
        ].join(" · ");
        consent.checked = false;
        send.disabled = true;
        copy.disabled = !field.value.trim();
        manual.hidden = true;
        status.textContent = "";
      }
      async function post(payload) {
        const body = JSON.stringify(payload);
        const digest = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(body),
        );
        const hash = Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        const response = await fetch("/api/corrections", {
          method: "POST",
          body,
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            "x-amz-content-sha256": hash,
          },
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok)
          throw new Error(
            response.status === 409
              ? strings.oldCorrection
              : response.status === 400
                ? strings.invalidCorrection
                : strings.busyCorrection,
          );
        return response.json();
      }
      function showReceipt(message) {
        result.textContent = message + " ";
        const token = document.createElement("bdi");
        token.textContent = receipt;
        result.append(token);
        statusButton.hidden = false;
      }
      statusButton.addEventListener("click", async () => {
        statusButton.disabled = true;
        try {
          const { issue } = await post({ receipt });
          if (Number.isSafeInteger(issue) && issue > 0) {
            const a = document.createElement("a");
            a.href = m.repository + "/issues/" + issue;
            a.textContent = strings.publicIssue + " #" + issue;
            result.replaceChildren(a);
            statusButton.hidden = true;
          } else showReceipt(strings.pendingIssue);
        } catch {
          showReceipt(strings.busyCorrection);
        } finally {
          statusButton.disabled = false;
          (result.querySelector("a") ?? result).focus();
        }
      });
      [target, which, why, field].forEach((el) =>
        el.addEventListener("input", refresh),
      );
      consent.addEventListener("change", () => {
        send.disabled = !consent.checked || !field.value.trim();
      });
      send.addEventListener("click", async () => {
        if (send.disabled || !consent.checked || !field.value.trim()) return;
        const payload = {
          id,
          locale: chosen(),
          field: which.value,
          release: m.commit,
          proposal: field.value.trim(),
          reason: why.value.trim(),
          consent: true,
        };
        for (const el of [...inputs, send]) el.disabled = true;
        result.textContent = strings.sendingPublic;
        try {
          const r = await post(payload);
          if (!/^[a-f0-9]{48}$/.test(r.receipt)) throw new Error();
          receipt = r.receipt;
          showReceipt(strings.receiptLabel);
          send.hidden = true;
        } catch (e) {
          result.textContent = [
            strings.oldCorrection,
            strings.invalidCorrection,
          ].includes(e.message)
            ? e.message
            : strings.busyCorrection;
          for (const el of inputs) el.disabled = false;
          consent.checked = false;
        } finally {
          result.focus();
        }
      });
      refresh();
      document.getElementById("publication").hidden = false;
    }
  }
  const change = (tag, comparison) => {
    const url = new URL(location.href);
    if (page === "language") url.pathname = "/language/" + tag;
    url.searchParams.set("lang", tag);
    if (comparison && comparison !== tag)
      url.searchParams.set("compare", comparison);
    else url.searchParams.delete("compare");
    location.assign(url);
  };
  document.getElementById("lang").addEventListener("change", (e) => {
    const l = e.target.value;
    if (!valid(l)) return;
    try {
      localStorage.setItem("dictionary-language", l);
    } catch {}
    change(l, l === compare ? locale : compare);
  });
  document
    .getElementById("compare")
    ?.addEventListener("change", (e) => change(locale, e.target.value));
  document.getElementById("copy-brief")?.addEventListener("click", async () => {
    const task = document.querySelector(".brief pre");
    const status = document.getElementById("brief-status");
    try {
      await navigator.clipboard.writeText(task.textContent);
      status.textContent = strings.done;
    } catch {
      getSelection()?.selectAllChildren(task);
      status.textContent = strings.copyTask;
    }
  });
  document.getElementById("copy")?.addEventListener("click", async () => {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set("lang", locale);
    if (compare) url.searchParams.set("compare", compare);
    const msg = document.getElementById("message");
    try {
      await navigator.clipboard.writeText(url.href);
      msg.textContent = strings.copied;
    } catch {
      msg.textContent = strings.copyError;
    }
  });
  const input = document.querySelector("input[type=search]");
  // Keep the full accessible label even where a long hint cannot fit.
  const compactHint = () => {
    const style = getComputedStyle(input);
    const canvas = document.createElement("canvas").getContext("2d");
    if (!canvas) return;
    canvas.font = style.fontSize + " " + style.fontFamily;
    input.placeholder =
      canvas.measureText(strings.searchBox).width + 24 < input.clientWidth
        ? strings.searchBox
        : strings.searchButton;
  };
  new ResizeObserver(compactHint).observe(input);
  void document.fonts.ready.then(compactHint);
  const box = document.createElement("div");
  box.className = "matches";
  box.id = "matches";
  box.hidden = true;
  input.closest("form").append(box);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", box.id);
  box.setAttribute("role", "listbox");
  box.setAttribute("aria-label", strings.results);
  let active = -1,
    request = 0;
  const close = () => {
    request++;
    active = -1;
    box.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const choose = (i) => {
    const opt = box.children[i];
    if (opt) location.assign(opt.dataset.href);
  };
  function suggest() {
    close();
    const text = input.value.trim(),
      seq = request;
    if (!text) return;

    const terms = rank(en, names, text, m.products);
    const show = (items) => {
      if (seq !== request || document.activeElement !== input || active >= 0)
        return;
      const choices = items ? findMessages(items, text) : [];
      const seen = new Set();
      const tokens = choices.filter((x) => {
        const key = x.kind + ":" + x.value;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const folded = fold(text);
      const exact = tokens.filter((x) => x.terms.includes(folded)).slice(0, 2);
      const rest = tokens.filter((x) => !exact.includes(x));
      const found = [
        ...terms.slice(0, 1),
        ...exact,
        ...terms.slice(1, 3),
        ...rest,
        ...terms.slice(3),
      ].slice(0, 6);
      if (!found.length) return;
      box.replaceChildren();
      for (const item of found) {
        const term = typeof item === "string";
        const i = term ? +item.slice(1) - 1 : 0;
        const opt = document.createElement("div");
        opt.id = "match-" + (term ? item : "token-" + box.children.length);
        opt.setAttribute("role", "option");
        opt.setAttribute("aria-selected", "false");
        opt.dataset.href =
          (term ? "/term/" + item : "/search") +
          "?lang=" +
          locale +
          (compare ? "&compare=" + compare : "") +
          (term ? "" : "#" + new URLSearchParams({ token: item.token }));
        const word = document.createElement("bdi");
        word.textContent = term ? names[i] : item.value;
        const context = document.createElement("small");
        context.textContent = term
          ? m.protocols["6529"]?.ids.includes(item)
            ? strings.protocolTerms
            : localized
              ? en[i]
              : strings["topic." + m.codes[i]]
          : strings[item.kind] + " · ";
        if (!term) {
          const identifier = document.createElement("span");
          identifier.dir = "ltr";
          identifier.textContent = item.id;
          context.append(identifier);
          opt.title = item.value;
        }
        context.dir = "auto";
        if (localized && term && context.textContent === en[i])
          context.lang = "en";
        opt.append(word, context);
        opt.addEventListener("mousedown", (e) => e.preventDefault());
        opt.addEventListener("click", () => location.assign(opt.dataset.href));
        box.append(opt);
      }
      box.hidden = false;
      // End the menu at a complete option. Keyboard and touch users can
      // reach further options by scrolling the same list.
      box.style.maxHeight = "";
      const lastVisible = [...box.children]
        .filter(
          (item) => item.offsetTop + item.offsetHeight + 6 <= box.clientHeight,
        )
        .at(-1);
      if (lastVisible && lastVisible !== box.lastElementChild)
        box.style.maxHeight =
          lastVisible.offsetTop + lastVisible.offsetHeight + 8 + "px";
      input.setAttribute("aria-expanded", "true");
    };
    show(null);
    if (m.messages) catalog().then(show);
  }
  input.addEventListener("focus", () => {
    if (m.messages) void catalog();
  });
  input.addEventListener("input", suggest);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      if (!box.hidden) event.preventDefault();
      close();
      return;
    }
    if (box.hidden) return;
    if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      choose(active);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const n = box.children.length;
    active =
      active < 0
        ? event.key === "ArrowDown"
          ? 0
          : n - 1
        : (active + n + (event.key === "ArrowDown" ? 1 : -1)) % n;
    for (const [i, opt] of Array.from(box.children).entries())
      opt.setAttribute("aria-selected", String(active === i));
    input.setAttribute("aria-activedescendant", box.children[active].id);
    box.children[active].scrollIntoView({ block: "nearest" });
  });
  input.addEventListener("blur", () =>
    setTimeout(() => {
      if (document.activeElement !== input) close();
    }, 180),
  );
  input.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const target = new URL("/search", location.origin);
    target.searchParams.set("lang", locale);
    if (compare) target.searchParams.set("compare", compare);
    target.hash = new URLSearchParams({ q: input.value.trim() }).toString();
    if (
      location.pathname === target.pathname &&
      location.search === target.search
    ) {
      if (location.hash !== target.hash) location.assign(target);
      else location.reload();
    } else location.assign(target);
  });
}
start().catch(() => {
  const notice = document.createElement("p");
  notice.className = "note bound";
  notice.setAttribute("role", "alert");
  notice.textContent =
    strings?.loadError ||
    "Could not load the dictionary. Check your connection and try again.";
  const retry = document.createElement("button");
  retry.textContent = strings?.retry || "Try again";
  retry.addEventListener("click", () => location.reload());
  notice.append(" ", retry);
  document.getElementById("site").prepend(notice);
});
