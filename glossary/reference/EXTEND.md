# Append concepts to the glossary

[Agree on the scope and IDs](../../CONTRIBUTING.md#propose-a-concept)
before preparing a batch. Check synonyms, existing definitions and primary
sources. Use this tool for new concepts. For a correction, [keep the
existing ID](INTEGRITY.md).

## Prepare the input

Use a UTF-8 JSON file outside the published data directories. Set `base`
to the current [manifest](manifest.json) count. Put the new concepts in
`entries` in the agreed order. For example, a batch with `base` equal to
`15000` starts at `g15001`. The tool assigns IDs and rejects a stale count.

Each object in `entries` has the following fields.

| Field | What to supply |
| --- | --- |
| `topic` | One primary code from [topics.json](topics.json). |
| `locales` | One object for every manifest locale, including `en-US` and `en-GB`. Each object contains exactly `term`, `definition`, `example` and `distinction`. |
| `source` | Evidence that supports the English definition. Supply all five fields described below. |
| `product` (optional) | The exact `term` of an unlinked [6529 product entry](../../site/product-terms.json). This also adds the ID to the [6529 protocol links](../../site/protocol-links.json). |
| `productAliases` (optional) | Other existing product labels that refer to this same concept. Supply a list of exact names along with `product`. |
| `nft` (optional) | One existing key from the [NFT index](../../site/nft-topics.json). This adds another way to find the same concept. |

Combine these fields when appropriate. A product can use its familiar
short name while the English glossary term includes a qualifier.
Keep every digit group in its original field, including repetitions.
Use the decimal digits customary in each language. Supply complete
translations for all 75 locales.

### Source evidence

Only include concepts after you have compared their English definitions
with the cited passages. For each `source`, supply a public HTTPS `url`
without credentials, the document `title`, a precise `section`, the check
`date` in `YYYY-MM-DD` format and a `digest`. For the digest, compute
SHA-256 over the exact UTF-8 text of the evidence you checked. Use 64
lowercase hexadecimal digits without a prefix. Keep the passage available
for review.

The tool writes a `support` record in [sources.json](sources.json) and
calculates its `revision` from the compact JSON of the English entry in
the field order above. It checks the citation format offline. You remain
responsible for the [source comparison](REVIEW.md#what-a-source-link-means).

## Preview and apply

Use Node.js 22 or later from the repository root in a clean checkout.
Run the preview first. Compare the reported ID range, new count,
locale count and number of affected files with your plan.

```sh
node tools/extend-reference.mjs ../batch.json
node tools/extend-reference.mjs ../batch.json --write
node tools/reference-counts.mjs --write
```

Only `--write` changes files. Each new ID gets one line in the topic index
and one line per language. The tool fills the last directory to 250
concepts before opening another. It validates the batch before writing
and replaces the manifest last. Keep other writers out of the checkout
during the import. An interruption can leave a partial set of files.
Inspect the diff and any new directories before resuming.

## Check the guide translations

Run `node tools/reference-counts.mjs --pending` to list paragraphs that
need a translation for the new total. You can preview a proposed count
before importing, for example with `--pending 15003`.

The four glossary summaries use the reader’s number format. When the
total changes plural category in a language, the site needs a separate
translation. For example, Russian uses a different noun form for 15,003
than for 15,000. Until the new translation is ready, readers see that
paragraph in English.

For each result, read the English `body` with the actual `count`. Check
the wording and agreement in the target language. In the matching
[manual file](../../site/manual/), replace the previous paragraph and
its key with the revised translation under `id`. Keep the numbered
placeholders, including the one for the total. Use `previous` to locate
the old key when present. Otherwise look for `original`, the key used for
15,000.

## Check the result

```sh
node tools/reference.mjs --check
node tools/reference-counts.mjs --check
node --test test/manual.test.mjs
node tools/reference-integrity.mjs --check
node tools/reference-integrity.mjs --plan
node --test test/extend-reference.test.mjs test/reference.test.mjs test/reference-integrity.test.mjs
git status --short
git diff --check
```

Inspect new files as well as tracked changes. Compare the English entry,
product links, NFT group and translations for each new ID. New entries
automatically enter the [translation review queue](INTEGRITY.md#use-the-pending-list).
The import leaves review records and the integrity ledger untouched.
Follow the [contribution guide](CONTRIBUTE.md) to record actual checks.
