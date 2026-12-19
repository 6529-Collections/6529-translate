import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const json = (file) => JSON.parse(read(file));
const directory = "catalogs/header-search/";

export function makeBrief(target) {
  const manifest = json(directory + "manifest.json");
  assert.ok(Object.hasOwn(manifest.locales, target), "Choose a locale in the search manifest");
  assert.equal(Intl.getCanonicalLocales(target)[0], target);
  return {
    target,
    brief: read("BRIEF.md").trim(),
    glossary: json("glossary/terms.json"),
    context: json(directory + "context.json"),
    source: json(directory + "en-US.json"),
    current: json(directory + target + ".json"),
    inheritsSource: manifest.locales[target].status === "inherited",
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(makeBrief(process.argv[2]), null, 2));
}
