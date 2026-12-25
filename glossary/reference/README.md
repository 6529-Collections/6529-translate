# Crypto reference

**AI-assisted beta** · 15,000 concepts · 74 locales · [Browse by topic](TOPICS.md) · [Language codes](manifest.json) · [Product terminology](../terms.json)

Look up a term in English or another language. Each entry explains a concept,
gives an illustrative example and distinguishes it from a related idea.
One ID follows the same meaning across languages. For example, compare
`g00001` in [English](entries/g00001/en-US.json) and
[Japanese](entries/g00001/ja-JP.json).

## Find a term

From the repository root, use Node.js 22 or later. No package installation,
account or API key is needed.

```sh
node tools/reference.mjs --locales
node tools/reference.mjs de-DE wallet
node tools/reference.mjs ja-JP g00001
node tools/reference.mjs --id ja-JP g00001
node tools/reference.mjs pt-BR wallets
```

Search returns one JSON object per line. A query matches a complete ID, a
topic code or part of the English or localized term. Unknown locales fail
explicitly. There is no fallback to another language.
Use `--id` when the exact stable ID is already known: it reads only that
concept's part and returns the same JSON entry without a text search. A
well-formed ID outside the declared range returns no entry (exit 1); an
invalid ID, locale or argument count exits 2. Existing text searches are
unchanged. The module also exports `lookup(locale, id)`.

## Read the files in an application

1. Read [manifest.json](manifest.json) for the format version, source,
   supported locale codes, concept count and number of entries per directory.
2. Use a stable concept ID, such as `g00001`. The directory is named for the
   first ID of its group. For the numeric part `n`, the first number is
   `1 + Math.floor((n - 1) / partSize) * partSize`. Pad to five digits and
   prefix with `g`.
3. Load `entries/<first ID>/index.json` for the topic and
   `entries/<first ID>/<locale>.json` for the text. Read the same ID in
   both objects. Look up the topic code in [topics.json](topics.json).
4. Each translation has four plain text fields, `term`, `definition`,
   `example` and `distinction`. Render them as text. Set the language and
   direction for the intended locale and isolate embedded identifiers.

Pin a revision when integrating. Entries in this reference are separate
from application message IDs, translation keys and the product glossary.
A concept ID describes meaning. It does not prescribe the exact form of a
word in a sentence.

## Review and improve an entry

The initial edition uses machine-generated drafts and model reviews.
Checks cover completeness, script, figures, actors, permissions and
meaning. Each release adds a blind sample with deliberately mismatched
definitions as controls. Controls stay outside the published files.
[Review notes](REVIEW.md) explain the results and limitations.

Errors can remain, including plausible mistakes shared by multiple models.
Protocol behavior and legal requirements can change. Consult the current
primary source before relying on a definition for a consequential decision.
Examples illustrate concepts and carry no recommendation to transact.

Pick one topic and one locale, or start with a single phrase. Check the
original meaning against a primary reference, read the example aloud and
check who pays, signs or controls the asset. Open a focused pull request
with the ID, locale, reason and a public source where relevant. Keep each
entry on one line with the same ID, field names and order. Retain numeric
digit groups within each sentence. Use the locale’s own decimal digits if
appropriate. If the English meaning needs correction, flag the affected
translations as well.

```sh
node tools/reference.mjs --check
node --test test/reference.test.mjs
```

Follow the [contribution guide](../../CONTRIBUTING.md), including the
commit signoff. Use [private reporting](../../SECURITY.md) for sensitive
issues. Never include private wallet or account data.

## Reuse

Eligible original US English definitions, examples, distinctions and
editorial guidance are dedicated under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Translations and software use [Apache-2.0](../../LICENSE). Trademarks and
third-party rights remain with their owners.
