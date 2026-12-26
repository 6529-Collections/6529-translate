import test from "node:test";
import assert from "node:assert/strict";
import { json, text } from "../site/data.mjs";

const world = 8_091_735_000; // UN mid-2023 estimate, see coverage/sources.txt.
const percent = (people) => (100 * people) / world;
const share = (people) =>
  percent(people) < 0.01 ? "<0.01%" : percent(people).toFixed(2) + "%";

// Both tables have seven nonempty fields. Names and lists of locale codes
// can contain commas. Keep these exports to one line per record.
function table(name) {
  return text("coverage/" + name + ".csv")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line, i) => {
      const cells = line.match(/"[^"]+"|[^,"]+/g);
      assert.equal(cells.join(","), line);
      assert.equal(cells.length, 7);
      assert.equal(cells[0], String(i + 1));
      return cells.map((cell) => cell.replace(/^"|"$/g, ""));
    });
}

test("Language rankings count each group once and use the world population for every share", () => {
  const all = table("all-languages");
  const gaps = table("languages-to-add");
  const groups = new Set(),
    options = [];
  let covered = 0;
  for (const [i, row] of all.entries()) {
    const [, , iso, count, fraction, codes, method] = row;
    assert.match(iso, /^[a-z]{3}$/);
    assert(!groups.has(iso), iso);
    groups.add(iso);
    assert(Number.isSafeInteger(+count) && +count > 0);
    assert.equal(fraction, share(+count));
    assert.match(method, /^(Midpoint|Reported)( \(conflict\))?$/);
    if (i) {
      const prev = all[i - 1];
      assert(+prev[3] > +count || (+prev[3] === +count && prev[2] < iso), iso);
    }
    if (codes !== "None") {
      options.push(...codes.split(", "));
      covered += +count;
    }
  }
  assert.deepEqual(
    options.sort(),
    json("glossary/reference/manifest.json").locales.sort(),
  );
  const guide = text("LANGUAGES.md");
  assert(guide.includes((covered / 1e9).toFixed(1) + " billion"));
  assert(
    guide.includes(percent(covered).toFixed(0) + "% of the world population"),
  );
  let total = covered;
  const missing = all.filter((row) => row[5] === "None");
  assert.equal(gaps.length, missing.length);
  for (const [i, row] of missing.entries()) {
    const [, name, iso, count, fraction, , method] = row;
    total += +count;
    assert.deepEqual(gaps[i], [
      String(i + 1),
      name,
      iso,
      count,
      fraction,
      share(total),
      method,
    ]);
    if (i < 15) {
      assert(
        guide.includes(
          [
            "",
            name,
            (+count).toLocaleString("en-US"),
            percent(total).toFixed(1) + "%",
            "",
          ]
            .join(" | ")
            .trim(),
        ),
        iso,
      );
    }
  }
  assert(guide.includes((total / 1e9).toFixed(2) + " billion"));
  assert(guide.includes(((total - covered) / 1e9).toFixed(2) + " billion"));
  assert(guide.includes(Math.round((world - total) / 1e6) + " million"));
});
