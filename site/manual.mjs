// Compile only the repository's own Markdown. Translations supply plain
// text. All links, code and formatting come from the English source.
import { hash, text } from "./data.mjs";
// Only the live summaries in the two READMEs and TOPICS change with the
// manifest. The review samples and integrity baseline describe fixed editions.
export const glossaryTotal = /\d{1,3}(?:,\d{3})+(?= (?:concepts|entries) in\s)/g;
export const documents = {
  about: "README.md",
  dictionary: "site/README.md",
  contributing: "CONTRIBUTING.md",
  glossary: "glossary/reference/README.md",
  methodology: "glossary/reference/REVIEW.md",
  corrections: "glossary/reference/CONTRIBUTE.md",
  integrity: "glossary/reference/INTEGRITY.md",
  topics: "glossary/reference/TOPICS.md",
  protocols: "glossary/reference/PROTOCOLS.md",
  languages: "LANGUAGES.md",
  interface: "INTERFACE.md",
  brief: "BRIEF.md",
  terminology: "glossary/README.md",
  senses: "glossary/senses/README.md",
  benchmark: "benchmarks/blind-meaning/README.md",
  security: "SECURITY.md",
  agents: "AGENT-GUIDE.md",
  instructions: "AGENTS.md",
  hosting: "hosting/README.md",
  deployment: "hosting/complete.txt",
  publishing: "hosting/automation.txt",
  feedback: "hosting/feedback.txt",
  alarms: "hosting/notifications.txt",
  estimates: "coverage/sources.txt",
  project: ".github/ISSUE_TEMPLATE/translation-project.md",
};
export const countVariant = (original, category) =>
  hash([original, category]).slice(0, 16);

// The original translations agree with 15,000. Reuse them for that cardinal
// form only. A different form needs an independently translated paragraph.
export function countPhrases({ counts, phrases }, locale, previewCount) {
  const rules = new Intl.PluralRules(locale);
  const originalForm = rules.select(15000);
  return Array.from(counts, ([original, current]) => {
    const count = previewCount ?? current;
    const category = rules.select(count);
    const id =
      category === originalForm ? original : countVariant(original, category);
    return { locale, count, category, original, id, body: phrases[original] };
  });
}

export function compile(read = text) {
  const phrases = {},
    pages = {};
  const counts = new Map();
  for (const [key, file] of Object.entries(documents)) {
    const blocks = (pages[key] = []);
    let raw = read(file).replaceAll("\r", "").trim();
    if (file.endsWith(".txt")) {
      const [title, ...lines] = raw.split("\n");
      blocks.push(
        { kind: "h1", parts: [phrase(title)] },
        { kind: "pre", text: lines.join("\n").replace(/^=+/, "").trim() },
      );
      continue;
    }
    if (key === "project")
      raw = raw.replace(/^---\nname: (.+)\nabout: (.+)\n---/, "# $1\n\n$2");
    const helper = raw.match(/^\[merge-helper\]: (.+)$/m);
    if (helper)
      raw = raw
        .replace(helper[0], "")
        .replace("][merge-helper]", "](" + helper[1] + ")");
    raw = raw.replace(/<!--[\s\S]*?-->/g, "");
    function phrase(source, fixed = false) {
      const slots = [];
      const slot = (kind, value = "") => "{" + slots.push([kind, value]) + "}";
      const number = (value) => slot("number", Number(value.replaceAll(",", "")));
      let body = fixed
        ? source
        : source.replace(
            /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|(\*\*)|(https?:\/\/[^\s]+|[\w./-]+\.(?:md|json|mjs|yml)\b|6529-Collections\/6529-translate|[a-z]{2}-[A-Z]{2}\b|chainIdentity\.session\.|competitions\.vote|[0-9a-f]{40,})/g,
            (_, code, label, url, strong, constant) =>
              code
                ? slot("code", code)
                : label
                  ? slot("link", url) + label + slot("end")
                  : strong
                    ? slot("strong")
                    : slot("literal", constant),
          );
      if (
        key === "languages" &&
        source.includes("](coverage/all-languages.csv)")
      ) {
        body = body.replace(/\d{1,3}(?:,\d{3})+/g, number);
      }
      let count;
      if (["about", "glossary", "topics"].includes(key)) {
        body = body.replace(glossaryTotal, (value) => {
          count = Number(value.replaceAll(",", ""));
          return slot("number", count);
        });
        source = source.replace(glossaryTotal, "{count}");
        if (key === "topics" && /^\d[\d,]*$/.test(source.replaceAll("**", "")))
          body = body.replace(/(?<!\{)[\d,]+(?!\})/, number);
      }
      const id = hash(source).slice(0, 16);
      if (count !== undefined) counts.set(id, count);
      if (!fixed && /[a-zA-Z]/.test(body)) phrases[id] = body;
      return { id, body, slots, fixed };
    }
    const rows = raw.split("\n");
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i].trim();
      if (!row || row === ">") continue;
      if (row.startsWith("```")) {
        const lines = [];
        while (++i < rows.length && !rows[i].startsWith("```"))
          lines.push(rows[i]);
        if (row === "```text" && key !== "hosting")
          blocks.push({
            kind: "sample",
            parts: lines
              .join("\n")
              .split(/\n\n+/)
              .map((v) => phrase(v.replace(/\n/g, " "))),
          });
        else blocks.push({ kind: "pre", text: lines.join("\n") });
        continue;
      }
      if (row.startsWith("|")) {
        const cells = row
          .split("|")
          .slice(1, -1)
          .map((v) => v.trim());
        if (cells.every((v) => /^:?-+:?$/.test(v))) continue;
        const head =
          rows[i + 1]?.startsWith("|") && /^\|\s*:?-+/.test(rows[i + 1]);
        blocks.push({
          kind: head ? "th" : "td",
          parts: cells.map((v, j) =>
            phrase(
              v,
              !head &&
                ((key === "languages" && j < 2) ||
                  (key === "protocols" && j === 0)),
            ),
          ),
        });
        continue;
      }
      const prefix = row.match(/^(#{1,6} |[-*] |\d+\. |> )/);
      const mark = prefix?.[0] ?? "";
      const kind = mark.startsWith("#")
        ? "h" + (mark.length - 1)
        : mark === "> "
          ? "quote"
          : /^\d/.test(mark)
            ? "ol"
            : mark
              ? "ul"
              : "p";
      let body = row.slice(mark.length);
      if (!kind.startsWith("h"))
        while (
          rows[i + 1]?.trim() &&
          !/^(#{1,6} |[-*] |\d+\. |\||```)/.test(rows[i + 1].trim()) &&
          rows[i + 1].trim().startsWith("> ") === (kind === "quote")
        )
          body += " " + rows[++i].trim().replace(/^> /, "");
      if (body)
        blocks.push({
          kind,
          parts: [phrase(body)],
          ...(kind.startsWith("h")
            ? {
                anchor: body
                  .toLowerCase()
                  .replace(/[^\p{L}\d_ -]/gu, "")
                  .replaceAll(" ", "-"),
              }
            : {}),
        });
    }
  }
  return { pages, phrases, counts };
}
