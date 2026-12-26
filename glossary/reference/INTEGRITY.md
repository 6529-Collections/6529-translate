# Checking English edits and translations

A change to “before” can reverse a deadline without changing any numbers.
After an English edit, check each translation against the new entry. You
can propose an English correction even if you only read English.

## Make an English correction

Keep the concept ID and follow the [contribution guide](../../CONTRIBUTING.md#review-a-concept).
From the repository root with Node.js 22 or later, run the following commands.

```sh
node tools/reference-integrity.mjs --track
node tools/reference-integrity.mjs --plan
node tools/reference.mjs --check
node --test test/reference-integrity.test.mjs
```

Only the first command writes a file. Include the change to
[integrity.json](integrity.json) alongside the English correction.
If the ID occurs in [sources.json](sources.json), recheck the new wording
against that source or remove the outdated citation. Keep a hold in place
until someone has resolved the underlying question. To update a record,
set its revision to the SHA-256 digest of the UTF-8 bytes of the English
entry as returned by JavaScript’s `JSON.stringify(entry)` without indentation.
The command needs the original English edition in local Git history.
It reads commit `6215a627f236fdd71fc41cb964f97e21f035945e` offline.
If you edit on GitHub or have a shallow checkout without that commit,
ask a maintainer to run `--track` on your branch.

You can leave translations pending. A maintainer can coordinate changes
to quantities across languages before merging. The [file checks](README.md#review-and-improve-an-entry)
still require matching digit groups in every field. Never insert filler or
English text into a translated field to pass them.

## Use the pending list

`node tools/reference-integrity.mjs --check` checks the metadata and prints a
summary. A missing record for a changed English field fails the check and
the test suite. A recorded change with pending translations passes this
check. It stays in the queue until the translations have been checked.

`--plan` prints the JSON returned by `reviewPlan()` in
[reference-integrity.mjs](../../tools/reference-integrity.mjs).
In this example, two translations of an edited concept still need review.

```json
{
  "version": 1,
  "source": "en-US",
  "tracked": 1,
  "pairs": 2,
  "pending": [
    { "id": "g00001", "fields": ["example"], "locales": ["de-DE", "en-GB"] }
  ]
}
```

- `tracked` counts concepts with an English edit or addition since the baseline, including those with no pending reviews.
- `pairs` counts pending ID and locale combinations. The list includes UK English on the same terms as other translations.
- `fields` lists the English fields touched since the baseline. It includes earlier edits and reversions. Check all four fields together because one change can affect another part of the explanation.
- `locales` lists every language still awaiting a check for this ID. For each pending pair, display the complete US English entry with its language identified. Keep the pending translation out of published search results and examples. Keep it available to reviewers.

The baseline covers the 15,000 original IDs. The `original` table stores
the SHA-256 revision of each affected field in that edition. The check
combines these hashes with those of untouched fields and verifies the
original fingerprint. Keep records after reverting an English change,
since someone may have revised a translation in the meantime. New IDs
enter the queue automatically with all fields marked for review.
An empty queue says nothing about the quality of the original edition.

## Check only the pending translations

`node tools/reference-integrity.mjs --queue` prints one JSON object per
line, in ID and manifest locale order. It makes no network calls. Each
row contains `id`, `locale`, `fields`, `topic`, the complete English
`source`, translated `target` and `revision`. The revision covers the ID,
locale, topic and both complete entries. Compare the final text after
any corrections. Changing either entry or its topic invalidates the check.

For a human review, use the [community review process](CONTRIBUTE.md).
A current record for the same ID and language clears that pair.

For an AI check, use only public text and follow the [agent guide](../../AGENT-GUIDE.md).
Keep [sensitive reports](../../SECURITY.md) private. Use the
[review procedure](REVIEW.md) for meaning, headings, role changes,
quantities and language. Resolve every material concern and review the
final wording again. Skip unresolved pairs and leave them pending.

Maintainers can record one AI check per ID and language in the `checks`
array of `integrity.json`. Replace an outdated check only after a fresh
review. Each record requires all five fields.

| Field | What to record |
| --- | --- |
| `id`, `locale` | One exact ID and locale from the queue |
| `revision` | The 64-character revision from the row that was checked |
| `method` | `dual-model` for two model reviews, or `back-translation` for the documented exception with a separate blind back-translation |
| `pr` | The full GitHub pull request URL in `6529-Collections/6529-translate` that documents the checks |

If the checks are part of the same pull request, open it before adding
records. List the reviewed revisions, models, languages and IDs, exceptions,
issues resolved and remaining uncertainties. Before merging, a maintainer
must compare the evidence and final diff with each recorded result.
The tool checks the format and current revision. It cannot verify that
a review took place. AI checks do not confer a human review credit.

## Check for duplicate concepts

Run `node tools/reference-integrity.mjs --duplicates` for a JSON report
of English ID pairs. Each pair appears once with its terms and reasons.

1. `sameName` ignores case, punctuation and spaces. `sameDefinition` compares normalized word sequences.
2. `similarDefinition` considers definitions with at least eight distinct adjacent word pairs each. The Dice score is twice the number of shared pairs divided by the sum of the two set sizes. A score of 0.70 or higher produces a lead.
3. `wordOrder` finds names with the same words in another order.

Read both examples and distinctions before drawing conclusions. Reversing
a direction can change the meaning. Different protocols can share an
explanation, and a synonym can escape all three tests. The report never
combines IDs or changes entries.
