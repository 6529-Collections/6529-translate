import assert from "node:assert/strict";
import { text, json } from "./data.mjs";
import { compile, countPhrases, documents } from "./manual.mjs";
import { esc } from "./views.mjs";

const pathFor = (k) => (k === "about" ? "/about" : "/docs/" + k);
const paths = Object.fromEntries(
  Object.entries(documents).map(([k, f]) => ["/" + f, pathFor(k)]),
);
const local = "https://translate.6529.io";
const repo = "https://github.com/6529-Collections/6529-translate";
const licenseFiles = [
  ["apache", "LICENSE"],
  ["notice", "NOTICE"],
  ["cc0", "site/CC0-1.0.txt"],
  ["font", "site/OFL.txt"],
];

// Resolve the repository links before inserting translated text. A translation
// cannot supply a URL, create HTML or change which words link to which source.
function destination(file, href, lang, commit) {
  const guide = href.replace(repo + "/blob/main/", "/");
  const link = new URL(guide, "https://manual.invalid/" + file);
  assert.equal(link.protocol, "https:");
  const langPath = (path) => path + "?lang=" + lang;
  if (link.origin === local) {
    if (link.search || /\.(?:json|txt)$/.test(link.pathname))
      return link.pathname + link.search + link.hash;
    return langPath(link.pathname) + link.hash;
  }
  if (
    link.origin === "https://creativecommons.org" &&
    link.pathname.startsWith("/publicdomain/zero/1.0/")
  )
    return langPath("/license") + "#cc0";
  if (link.origin !== "https://manual.invalid") return link.href;
  const path = link.pathname;
  if (Object.hasOwn(paths, path)) return langPath(paths[path]) + link.hash;
  const license = licenseFiles.find(([, f]) => "/" + f === path);
  if (license) return langPath("/license") + "#" + license[0];
  const entry = path.match(
    /^\/glossary\/reference\/entries\/g(\d{5})\/([\w-]+)\.json$/,
  );
  if (entry && /^#L\d+$/.test(link.hash)) {
    const number = Number(entry[1]) + Number(link.hash.slice(2)) - 2;
    return (
      "/term/g" +
      String(number).padStart(5, "0") +
      "?lang=" +
      (entry[2] === "en-US" ? lang : entry[2])
    );
  }
  return (
    repo +
    (path.endsWith("/") ? "/tree/" : "/blob/") +
    commit +
    path +
    link.hash
  );
}

export function manualBuilder(commit, manual = compile(), read = json) {
  const { pages, phrases } = manual;
  const licenseNames = {
    apache: "Apache License 2.0",
    notice: "NOTICE",
    cc0: "CC0 1.0 Universal",
    font: "SIL Open Font License 1.1",
  };
  const jumpLinks = licenseFiles
    .map(([id]) => '<a href="#' + id + '">' + licenseNames[id] + "</a>")
    .join("");
  const licenses = licenseFiles
    .map(
      ([id, f]) =>
        '<h2 id="' +
        id +
        '">' +
        licenseNames[id] +
        "</h2><pre>" +
        esc(text(f)) +
        "</pre>",
    )
    .join("");
  return function buildManual(lang, strings) {
    const english = lang.startsWith("en-");
    const translation = english ? {} : read("site/manual/" + lang + ".json");
    const countIds = new Map(
      countPhrases(manual, lang).map(({ original, id }) => [original, id]),
    );
    const html = {},
      titles = {};
    let missing = 0;
    for (const [key, blocks] of Object.entries(pages)) {
      function inline({ id, body, slots, fixed }) {
        if (body === "") return "";
        const convert = !english && !fixed && Object.hasOwn(phrases, id);
        id = countIds.get(id) ?? id;
        const missingText = convert && !Object.hasOwn(translation, id);
        if (missingText) missing++;
        const value = convert && !missingText ? translation[id] : body;
        assert(
          typeof value === "string" &&
            value.trim() &&
            !/[\u0000-\u001f\u202a-\u202e]/.test(value),
          lang + " " + id,
        );
        const tokens = (s) => s.match(/\{\d+\}|[{}]/g) ?? [];
        const shape = (s) =>
          tokens(s).filter(
            (m) =>
              !["literal", "code", "strong", "number"].includes(
                slots[Number(m.slice(1, -1)) - 1]?.[0],
              ),
          );
        assert.deepEqual(
          tokens(value).sort(),
          tokens(body).sort(),
          lang + " " + id,
        );
        assert.deepEqual(shape(value), shape(body), lang + " " + id);
        let strong = false;
        const result = esc(value).replace(/\{(\d+)\}/g, (_, n) => {
          const [kind, v] = slots[n - 1];
          if (kind === "strong")
            return (strong = !strong) ? "<strong>" : "</strong>";
          if (kind === "number") return esc(v.toLocaleString(lang));
          if (kind === "code") return '<code dir="ltr">' + esc(v) + "</code>";
          if (kind === "literal") return '<bdi dir="ltr">' + esc(v) + "</bdi>";
          if (kind === "link")
            return (
              '<a href="' +
              esc(destination(documents[key], v, lang, commit)) +
              '">'
            );
          return "</a>";
        });
        return missingText
          ? '<span lang="en" dir="ltr">' + result + "</span>"
          : result;
      }
      titles[key] =
        translation[blocks[0].parts[0].id] ?? blocks[0].parts[0].body;
      let section = "";
      for (const [i, b] of blocks.entries()) {
        const kind = b.kind,
          prev = blocks[i - 1]?.kind,
          next = blocks[i + 1]?.kind;
        if (key === "estimates" && kind === "pre") {
          const sources = {
            "https://aclanthology.org/2022.lrec-1.538/":
              "ACL · Writing System and Speaker Metadata",
            "https://aclanthology.org/2024.lrec-main.921/": "ACL · LinguaMeta",
            "https://creativecommons.org/licenses/by/4.0/":
              "Creative Commons BY 4.0",
            "https://desapublications.un.org/file/21005/download#page=7":
              "United Nations · World Population Prospects",
          };
          section +=
            '<div lang="en" dir="ltr" class="method">' +
            b.text
              .split(/\n\n+/)
              .map((block) => {
                const lines = block.split("\n");
                const prose = lines
                  .filter((line) => !line.startsWith("https://"))
                  .join(" ");
                const links = lines
                  .filter((line) => line.startsWith("https://"))
                  .map((href) => {
                    const name =
                      sources[href] ??
                      (href.startsWith(
                        "https://github.com/google-research/url-nlp/",
                      )
                        ? "Google Research · " + href.split("/").pop()
                        : href);
                    return (
                      '<a rel="noreferrer" href="' +
                      esc(href) +
                      '">' +
                      esc(name) +
                      "</a>"
                    );
                  });
                return (
                  "<p>" +
                  esc(prose) +
                  "</p>" +
                  (links.length
                    ? '<div class="actions">' + links.join("") + "</div>"
                    : "")
                );
              })
              .join("") +
            "</div>";
          continue;
        }
        if (kind === "pre") {
          section +=
            '<pre dir="ltr"' +
            (documents[key].endsWith(".txt") ? ' lang="en"' : "") +
            ">" +
            esc(b.text) +
            "</pre>";
          continue;
        }
        const parts = b.parts.map(inline);
        if (
          key === "languages" &&
          parts.length === 8 &&
          ["th", "td"].includes(kind)
        ) {
          if (kind === "th") section += '<div class="fileList">';
          else {
            section +=
              "<details><summary><bdi>" +
              parts[1] +
              "</bdi> · " +
              parts[0] +
              " " +
              parts[2] +
              " <span>" +
              esc(strings.files) +
              '</span></summary><div class="actions">' +
              parts.slice(3).join("") +
              "</div></details>";
          }
          if (next !== "td") section += "</div>";
          continue;
        }
        if (key === "languages" && kind === "td" && parts.length === 3) {
          const [, count, share] = parts;
          if (/^\d{1,3}(,\d{3})+$/.test(count) && /^\d+\.\d%$/.test(share)) {
            parts[1] = esc(
              Number(count.replaceAll(",", "")).toLocaleString(lang),
            );
            parts[2] = esc(
              new Intl.NumberFormat(lang, {
                style: "percent",
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }).format(Number(share.slice(0, -1)) / 100),
            );
          }
        }
        if (kind === "quote") {
          if (prev !== kind) section += "<blockquote>";
          section += "<p>" + parts[0] + "</p>";
          if (next !== kind) section += "</blockquote>";
        } else if (kind === "th" || kind === "td") {
          if (kind === "th")
            section +=
              '<div class="tabular" tabindex="0" role="region" aria-label="' +
              esc(titles[key]) +
              '"><table>';
          section +=
            "<tr>" +
            parts
              .map((s) =>
                kind === "th"
                  ? '<th scope="col">' + s + "</th>"
                  : "<td>" + s + "</td>",
              )
              .join("") +
            "</tr>";
          if (next !== "td") section += "</table></div>";
        } else if (kind === "ol" || kind === "ul") {
          if (prev !== kind) section += "<" + kind + ">";
          section += "<li>" + parts[0] + "</li>";
          if (next !== kind) section += "</" + kind + ">";
        } else {
          const tag = kind === "sample" ? "pre" : kind;
          section +=
            "<" +
            tag +
            (b.anchor ? ' id="' + esc(b.anchor) + '"' : "") +
            ">" +
            parts.join("\n\n") +
            "</" +
            tag +
            ">";
        }
      }
      html[key] = section;
    }
    assert(html.about.includes('<h2 id="license-and-attribution"'));
    html.license =
      "<h1>" +
      esc(strings.licence) +
      "</h1>" +
      '<div class="actions licenseLinks" lang="en" dir="ltr">' +
      jumpLinks +
      "</div>" +
      html.about.slice(html.about.indexOf('<h2 id="license-and-attribution"')) +
      "<p>" +
      esc(strings.legalText) +
      '</p><div lang="en" dir="ltr">' +
      licenses +
      "</div>";
    return { html, titles, missing };
  };
}
