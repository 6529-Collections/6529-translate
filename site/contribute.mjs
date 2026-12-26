const repo = "https://github.com/6529-Collections/6529-translate";
const privateReport = repo + "/security/advisories/new";
const guide = repo + "/blob/main/glossary/reference/CONTRIBUTE.md";

// Carry only public identifiers into GitHub, never a search term or reader input.
export function contributionLinks({ id, locale, commit, partSize = 250 }) {
  if (
    typeof id !== "string" ||
    !/^g\d{5}$/.test(id) ||
    id === "g00000" ||
    typeof locale !== "string" ||
    !/^[a-z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(locale) ||
    typeof commit !== "string" ||
    !/^[0-9a-f]{40}$/.test(commit) ||
    !Number.isSafeInteger(partSize) ||
    partSize < 1
  ) {
    throw new Error(
      "Expected a concept ID, locale, source commit and part size",
    );
  }
  const index = Number(id.slice(1)) - 1;
  const first = "g" + String(index - (index % partSize) + 1).padStart(5, "0");
  const path = `glossary/reference/entries/${first}/${locale}.json#L${(index % partSize) + 2}`;
  const source = `${repo}/blob/${commit}/${path}`;
  const edit = `${repo}/edit/main/${path}`;
  const query = encodeURIComponent('"' + id + '"');
  const search = `${repo}/issues?q=${query}`;
  const issue = new URL(repo + "/issues/new");
  issue.searchParams.set("title", `Glossary correction · ${id} · ${locale}`);
  issue.searchParams.set(
    "body",
    [
      `**Public issue.** For risks involving payments, signatures or permissions, stop and [report privately](${privateReport}).`,
      `Check [issues](${search}) and [pull requests](${repo}/pulls?q=${query}) before posting. Use fictional examples only.`,
      "",
      `[${id} · ${locale}](${source})`,
      "",
      "What could a reader misunderstand?",
      "",
      "What wording would you suggest?",
      "",
      "For a technical change, link the primary source and name the relevant section.",
    ].join("\n"),
  );
  return { issue: issue.href, edit, source, search, privateReport, guide };
}

// Construct locally, only when a reader asks to copy or email a correction.
export function suggestion({
  id,
  locale,
  commit,
  comment,
  term,
  origin = "https://translate.6529.io",
}) {
  const subject = ["6529 Translate", id, locale].join(" · ");
  const body = [
    subject,
    term,
    origin + "/term/" + id + "?lang=" + locale,
    commit,
    "",
    comment.trim(),
  ]
    .join("\n")
    .replace(/\r?\n/g, "\r\n");
  return {
    body,
    href:
      "mailto:support@6529.io?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body.toWellFormed()),
  };
}
