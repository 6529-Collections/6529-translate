import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const catalogs = ["header-search", "artwork-share", "page-share"];

export function catalogRoot(catalog) {
  assert.ok(catalogs.includes(catalog), "Unknown catalog " + catalog);
  return new URL("../catalogs/" + catalog + "/", import.meta.url);
}

export function revision(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function tokens(value) {
  return [...value.matchAll(/\{[A-Za-z][A-Za-z0-9_]*\}/g)].map(([v]) => v).sort();
}

export function checkStrings(source, locale, entries, inherit = false, catalog = "header-search") {
  assert.ok(catalogs.includes(catalog), "Unknown catalog " + catalog);
  assert.ok(entries && typeof entries === "object" && !Array.isArray(entries), locale);
  if (inherit && catalog !== "header-search") {
    assert.deepEqual(entries, source,
      `Inherited en-GB ${catalog} messages must match en-US. ` +
      "For UK-specific wording, change the en-GB status to draft in manifest.json.");
  }
  if (!inherit) assert.deepEqual(Object.keys(entries).sort(), Object.keys(source).sort(), locale);
  for (const [id, value] of Object.entries(entries)) {
    const where = locale + " " + id;
    assert.ok(Object.hasOwn(source, id), "Unknown key " + where);
    assert.equal(typeof value, "string", where);
    assert.ok(value.trim() && value.trim() === value, "Empty or padded " + where);
    const caption = catalog === "artwork-share" &&
      ["artworkShare.captionWithArtist", "artworkShare.captionWithoutArtist"].includes(id);
    assert.doesNotMatch(caption ? value.replaceAll("\n", "") : value,
      /[<>\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u, where);
    assert.doesNotMatch(value.replaceAll(/\{[A-Za-z][A-Za-z0-9_]*\}/g, ""), /[{}]/, where);
    assert.deepEqual(tokens(value), tokens(source[id]), "Placeholder mismatch " + where);
  }
  const merged = { ...source, ...entries };
  const lower = (s) => s.normalize("NFC").toLocaleLowerCase(locale);
  if (catalog === "page-share") return checkPageShare(merged, locale, lower);
  if (catalog === "artwork-share") return checkArtwork(merged, locale, lower);
  assert.ok(lower(merged["headerSearch.clear"]).includes(lower(merged["headerSearch.clearShort"])),
    "Visible Clear label missing from accessible name in " + locale);
}

function checkPageShare(merged, locale, lower) {
  const get = (key) => merged["headerShare." + key];
  assert.ok(lower(get("trigger.ariaLabel")).includes(lower(get("trigger.text"))),
    "Missing visible Share label in " + locale);
  assert.equal(lower(get("copy.ariaLabel")), lower(get("copy.default")), locale);
  assert.equal(new Set(["copy.default", "copy.copied", "copy.failed"].map(key => lower(get(key)))).size,
    3, "Ambiguous copy status in " + locale);
  assert.ok(get("connectionNotice.errorMessage").includes(get("connectionRefresh.action")),
    "Missing retry action in " + locale);
  for (const [a, b] of [
    ["shareModal.closeAriaLabel", "shareModal.backdropAriaLabel"],
    ["connectModal.closeAriaLabel", "connectModal.backdropAriaLabel"],
    ["connectModal.only", "connectModal.secure"],
    ["connectModal.as", "connectModal.asSecure"],
    ["menu.desktop", "menu.desktopClassic"],
    ["qr.browserAlt", "qr.secureAlt"],
  ]) {
    assert.notEqual(lower(get(a)), lower(get(b)), "Ambiguous " + a + " in " + locale);
  }
  assert.equal(get("menu.desktopClassic"), "Desktop Classic", locale);
  assert.equal(get("core.alt"), "6529 Desktop Classic", locale);
  assert.match(get("social.x"), /\bX\b/u, locale);
  assert.match(get("social.farcaster"), /\bFarcaster\b/u, locale);
  assert.match(get("connectModal.downloadAppsAriaLabel"), /6529/u, locale);
  for (const key of ["connectModal.mobileTitle", "qr.shareConnectionAlt"]) {
    assert.match(get(key), /6529 Mobile\b/u, locale + " " + key);
  }
  for (const key of ["connectModal.newDesktopTitle", "social.desktop"]) {
    assert.match(get(key), /6529 Desktop\b(?!\s+Classic)/u, locale + " " + key);
  }
  for (const key of ["connectModal.desktopTitle", "connectModal.desktopMinimumVersion", "core.open"]) {
    assert.match(get(key), /6529 Desktop Classic\b/u, locale + " " + key);
  }
  for (const key of ["menu.qrTarget", "qr.browserAlt", "qr.mobileAlt", "qr.shareConnectionAlt", "qr.secureAlt"]) {
    assert.match(get(key), /QR/u, locale + " " + key);
  }
}

function checkArtwork(merged, locale, lower) {
  const get = (key) => merged["artworkShare." + key];
  const names = ["copyCaption", "copyLink"].map((key) => lower(get(key)));
  for (const name of names) {
    assert.ok(name.includes(lower(get("copy"))), "Missing visible Copy label in " + locale);
  }
  assert.notEqual(names[0], names[1], "Ambiguous Copy buttons in " + locale);
  assert.notEqual(lower(get("copy")), lower(get("copied")), locale);
  assert.equal(get("captionWithoutArtist"), "{title}\n{collection}\n{url}", locale);
  const lines = get("captionWithArtist").split("\n");
  assert.equal(lines.length, 3, locale);
  assert.equal(lines[0], "{title}", locale);
  assert.match(lines[1], /^[^\n]*\{artist\}.* · \{collection\}$/u, locale);
  assert.equal(lines[2], "{url}", locale);
  assert.equal(get("imageDetails"), "PNG · {width} × {height}",
    locale + " artworkShare.imageDetails must match the exact PNG dimensions template");
  assert.equal(get("facebook"), "Facebook", locale);
  assert.equal(get("farcaster"), "Farcaster", locale);
  assert.match(get("x"), /\bX\b/u, locale);
  assert.match(get("instagramHelp"), /\bInstagram\b/u, locale);
  const landscape = new Intl.NumberFormat(locale, { numberingSystem: "latn" }).format(1.91) + ":1";
  const ratios = { portrait: "4:5", square: "1:1", story: "9:16", landscape };
  for (const [key, ratio] of Object.entries(ratios)) {
    const format = get("format." + key);
    assert.ok(format.endsWith(" · " + ratio), locale + " " + key + " must end with · " + ratio);
  }
}

export function reviewStatus(entry, sourceRevision, data) {
  if (entry.status !== "ai-reviewed") return entry.status;
  return entry.reviewRevision === revision([sourceRevision, data])
    ? "ai-reviewed"
    : "changed since review";
}

export function checkCatalog(catalog = "header-search") {
  const root = catalogRoot(catalog);
  const read = (file) => readFileSync(new URL(file, root), "utf8").replaceAll("\r\n", "\n");
  const parse = (name) => JSON.parse(read(name));
  const context = parse("context.json");
  const meta = parse("manifest.json");
  const source = parse("en-US.json");
  assert.ok(Object.keys(source).length > 0);
  for (const [key, value] of Object.entries(source)) {
    assert.ok(key.startsWith(context.prefix) || context.additionalKeys?.includes(key), key);
    for (const token of tokens(value)) assert.ok(Object.hasOwn(context.parameters, token.slice(1,-1)), token);
    if (key.endsWith(".one") || key.endsWith(".other")) {
      const base = key.slice(0, key.lastIndexOf("."));
      assert.ok(Object.hasOwn(source, base + ".one") && Object.hasOwn(source, base + ".other"), base);
    }
  }
  for (const key of context.additionalKeys ?? []) assert.ok(Object.hasOwn(source, key), key);
  assert.equal(meta.source, "en-US");
  assert.equal(meta.locales["en-US"].status, "source");
  assert.equal(meta.sourceRevision, revision([source, context]), "Source or context changed. Refresh the translation review.");
  assert.deepEqual(readdirSync(root).sort(), ["context.json", "manifest.json", ...Object.keys(meta.locales).map(loc => loc + ".json")].sort());
  const reviews = {};
  for (const [locale, entry] of Object.entries(meta.locales)) {
    assert.equal(Intl.getCanonicalLocales(locale)[0], locale);
    assert.ok(["source","inherited","draft","ai-reviewed","reviewed"].includes(entry.status), locale);
    if (entry.status === "source") assert.equal(locale, meta.source);
    if (entry.status === "inherited") assert.equal(locale, "en-GB");
    const file = locale + ".json";
    const data = parse(file);
    // Canonical formatting makes duplicate keys and ambiguous escapes visible.
    assert.equal(read(file), JSON.stringify(data, null, 2) + "\n", "Use one entry per line with two spaces and no duplicate keys in " + file);
    checkStrings(source, locale, data, entry.status === "inherited", catalog);
    if (entry.status === "ai-reviewed") {
      assert.match(entry.reviewRevision, /^[a-f0-9]{64}$/u);
    }
    reviews[locale] = reviewStatus(entry, meta.sourceRevision, data);
    if (entry.status === "reviewed") {
      assert.match(entry.review, /^https:\/\/github\.com\/6529-Collections\/6529-translate\/pull\/\d+$/);
      assert.equal(entry.reviewRevision, revision([meta.sourceRevision, data]));
    }
  }
  return { messages: Object.keys(source).length, locales: Object.keys(meta.locales).length, reviews };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const catalog of catalogs) console.log(catalog, checkCatalog(catalog));
}
