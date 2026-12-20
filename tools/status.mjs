import { readdirSync } from "node:fs";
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
  "| Catalog | Locale | File entries | Source IDs | From US fallback | Review |",
  "| --- | --- | ---: | ---: | ---: | --- |",
];

for (const [catalog, { counts, messages, reviews }] of reports) {
  for (const [locale, count] of Object.entries(counts)) {
    // Only missing UK entries fall back. Full UK copies can be marked
    // inherited while still containing every message explicitly.
    const fallback = locale === "en-GB" ? messages - count : 0;
    lines.push(
      `| ${catalog} | ${locale} | ${count} | ${messages} | ${fallback} | ${reviews[locale]} |`,
    );
  }
}

console.log(lines.join("\n"));
