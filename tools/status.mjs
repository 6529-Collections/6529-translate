import { readdirSync, readFileSync } from "node:fs";
import { checkCatalog } from "./catalog.mjs";

const catalogs = readdirSync(new URL("../catalogs/", import.meta.url), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

// Validate every catalog before printing a report that might be quoted in a PR.
const reports = catalogs.map((catalog) => [catalog, checkCatalog(catalog)]);
const lines = [
  "| Catalog | Locale | File entries | Source IDs | From US fallback | Review | Inherited US text |",
  "| --- | --- | ---: | ---: | ---: | --- | ---: |",
];

for (const [catalog, { counts, messages, reviews }] of reports) {
  const manifest = JSON.parse(
    readFileSync(new URL(`../catalogs/${catalog}/manifest.json`, import.meta.url), "utf8"),
  );
  for (const [locale, count] of Object.entries(counts)) {
    const { inherits, status } = manifest.locales[locale];
    const fallback =
      inherits === "en-US" || status === "inherited" ? messages - count : 0;
    // Full copies in inherited catalogs are still US wording. Validation
    // already requires those copies to match the source exactly. Sparse
    // overrides and draft entries are explicit, even if identical to US.
    const copied = status === "inherited" && catalog !== "header-search" ? count : 0;
    lines.push(
      `| ${catalog} | ${locale} | ${count} | ${messages} | ${fallback} | ${reviews[locale]} | ${fallback + copied} |`,
    );
  }
}

console.log(lines.join("\n"));
