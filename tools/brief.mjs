import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { catalogRoot } from "./catalog.mjs";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const json = (file) => JSON.parse(read(file));

export function makeBrief(target, catalog = "header-search") {
  const directory = catalogRoot(catalog);
  const catalogJson = (file) => JSON.parse(readFileSync(new URL(file, directory), "utf8"));
  const manifest = catalogJson("manifest.json");
  assert.ok(Object.hasOwn(manifest.locales, target), "Choose a locale in the selected manifest");
  assert.equal(Intl.getCanonicalLocales(target)[0], target);
  return {
    target,
    brief: read("BRIEF.md").trim(),
    glossary: json("glossary/terms.json"),
    context: catalogJson("context.json"),
    source: catalogJson("en-US.json"),
    current: catalogJson(target + ".json"),
    inheritsSource: manifest.locales[target].status === "inherited" ||
      manifest.locales[target].inherits === manifest.source,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(makeBrief(process.argv[2], process.argv[3]), null, 2));
}
