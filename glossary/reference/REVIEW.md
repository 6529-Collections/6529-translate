# How we reviewed the glossary

**The glossary is in early beta.** We used AI to draft and edit the
US English entries and to review translations. Errors remain, and
different models can make the same mistake. We have no record of a
fluent speaker checking every entry in each language.

If you spot an error, [tell us which entry you read](../../CONTRIBUTING.md#review-a-concept)
and what you would change. Please [report sensitive errors privately](../../SECURITY.md).

## What a source link means

On [the dictionary site](https://translate.6529.io/), an entry with a
source link has an English definition that we compared with a passage
from a standard or a project’s own documentation. DeepSeek helped us
find and check passages. A match supports the central meaning. It does
not certify every detail of the example, the comparison or a translation.

If we could not confirm the match, the page says the check is pending.
We withhold explanations while we investigate material conflicts.
[Source records](sources.json) identify the English revision, the source,
the date and a digest of the evidence. A change to the English entry
requires a new check.

We count [human reviews](CONTRIBUTE.md) separately. You can see which
language a reviewer checked and follow the link to their work.
[Translation checks](INTEGRITY.md) track which translations still need
attention after an English correction.

## What we checked

We reviewed the English entries for relevance, duplicate meanings and
technical errors. DeepSeek Flash and Pro compared translations with the
English text. When a reviewer questioned the meaning, we checked the
wording again after correcting it or explaining why it should stand.

We checked the terms separately from the explanations. We also compared
quantities and the roles of people in the examples. To find passages in
the wrong language, we compared their vocabulary and spelling with the
application translations. We checked replacements again for language
and meaning.

The file checks compare IDs, required fields and digit groups in each
field, including repeated numbers. They can catch a missing digit and
still miss an incorrect unit, a misplaced decimal separator or a payment
going to the wrong person. Short technical phrases and closely related
languages can also be hard to tell apart.

## Check parallel translation proposals

Compare committed, translation-only reference proposals against a shared
current revision before integrating them. Use each proposal's own
construction base; they do not have to start from the same commit.

```sh
node tools/reference-overlap.mjs CURRENT BASE_A HEAD_A BASE_B HEAD_B
```

The JSON report identifies changed concept fields, identical and conflicting
overlaps, and source, topic or target drift without printing their text.
When the values can be composed, it lists the expected Git blob hash of
each resulting file. Compare those hashes with the integrated files using
`git hash-object`. The planner does not modify the checkout, index or
branches, and refuses proposals containing changes outside the target
reference language files. Fetch the named commits and their base history
before running it.

An exit code of 1 means the report found incompatible values or drift;
2 means the input could not be checked. A compatible report checks only
field composition, not translation meaning or the full reference format.
Run the full reference and catalog validators and tests on the eventual
integrated revision.

## How the blind samples worked

For each batch we drew 40 random translations per target language.
We mixed in eight entries where we had replaced the definition with
one from a different entry. These are the controls. The reviewer had
no indication of which entries we had changed. We kept the controls
out of the glossary.

A swapped definition is easier to detect than a subtle change in usage
or protocol behavior. The results show what the reviewers flagged in
these samples. They cannot tell us how accurate the whole glossary is.

## Original edition

The first edition covered 74 languages and regional variants, including
US English. The tables record the results at the time of each review.
The [project issue](https://github.com/6529-Collections/6529-translate/issues/752)
has the release history.

### First review

The totals include separate samples for replacement batches and entries
we later replaced. A pair is one English entry
and its translation. A material flag means the reviewer suspected a change
in meaning. The critical column counts the most serious of those flags.

We investigated material flags before publication. The counts include
false alarms and precede the final corrections.

| Batch | New concepts | Entries including US English | Targeted pairs | Blind pairs | Material flags | Critical subset | Controls detected |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2,500 | 185,000 | 88,622 | 5,840 | 57 | 0 | 1168/1168 |
| 2 | 5,000 | 370,000 | 193,304 | 5,840 | 42 | 0 | 1167/1168 |
| 3 | 7,500 | 555,000 | 257,471 | 2,920 | 11 | 0 | 584/584 |

### Additional checks on the combined files

After incorporating replacements and checking the language, we drew
20 random translations per target language and added four controls.
We also selected corrected entries and passages that looked like they
might be in the wrong language. Some of these entries may appear in
the earlier samples. We reviewed material flags again before release.

| Batch | Random pairs | Additional targeted pairs | Material flags across both | Controls detected |
|---|---:|---:|---:|---:|
| 1 | 1,460 | 130 | 5 | 292/292 |
| 2 | 1,460 | 279 | 4 | 292/292 |
| 3 | 1,460 | 293 | 5 | 292/292 |

### Review exceptions

- **Norwegian.** In the second batch a reviewer missed one swapped definition in the replacement sample. We checked both actual entries and clarified the wording of mutual cancellation. A different model detected all eight controls when we repeated the full sample. The first table keeps the original result.
- **Galician and Swedish.** We reviewed two small groups of terms separately when the service declined additional heading checks.
- **Turkish.** The first blind review did not finish. We drew a fresh sample with the same number of controls.

### Batch 3 review exception

The second model was unavailable for 1,260 translations of `g08961`
through `g08980` across 63 target languages. DeepSeek Flash made the
usual comparison with English.

In a separate pass, Flash translated those entries back into English
without seeing the original. We then compared the two English versions
and investigated disagreements. This method can miss an error the same
model makes twice. We also ran the usual heading, language and release
checks.

### Numerical and language review

We ran two more numerical checks on selected English entries. In batch
2 we corrected or clarified seven earlier examples across all languages.
They covered annual yield, confirmation depth, transaction fees and amounts.
We also corrected stray characters from unrelated writing systems and
checked the revisions separately.

We examined 24 entries with calendar dates across all three batches.
When a translation uses a number for a month, a simple digit check can
overlook an omitted day. We checked the day and month separately in Chinese,
Japanese, Korean and Vietnamese. DeepSeek reviewed the dates in the
other languages.

After the initial reviews, we corrected 140 translations from the earlier
batches and another 93 from batch 3. Two models checked the date edits.

We also revised technical entries, including references to numbered
standards. For `g12726` we clarified the [x-only public key convention](https://bips.dev/340/)
in English and translated the correction into every target language.
We checked the meaning, headings, language and quantities of the revised
entries separately from the blind samples.

## Lithuanian

Lithuanian brought the glossary to 75 languages and regional variants.
The application catalogs already included Lithuanian.

DeepSeek translated all 15,000 entries from US English. Flash and Pro
reviewed the translations. We also checked the headings, quantities,
roles and language across the glossary and reviewed the 24 entries
with calendar dates separately.

Pro was unavailable for the second review of `g08961` through `g08980`.
We used the [back-translation method](#batch-3-review-exception)
on the group of 40 entries containing those 20. The random samples
below exclude the 20 entries that missed the second model review.

### Blind checks

We sampled the three original groups of concepts separately. The first
round included 40 random translations and eight controls from each group.
The second used 20 new random translations and four new controls per
group, plus 25 entries per group selected for another look.

| Round | Random entries | Additional entries | Material flags | Minor flags | Controls detected |
| --- | ---: | ---: | ---: | ---: | ---: |
| First | 120 | 0 | 1 | 3 | 24/24 |
| Second | 60 | 75 | 1 | 0 | 12/12 |

We revised all five flagged translations and checked the revisions with
both models. One review found wording that confused staking with betting.
We checked other uses of the same word across the glossary, keeping
the betting terminology where the example concerned an actual wager.

### Terminology review

After sampling, we reviewed 1,015 entries for terminology and grammar.
We checked whether the Lithuanian wording distinguished tokens used for
staking from bets and company shares. We also checked the terms for
liquidity pools, smart contracts and the difference between a price peg
and a bonding curve.

The samples describe this review of Lithuanian. They leave room for
errors that a speaker or a protocol specialist could catch.
