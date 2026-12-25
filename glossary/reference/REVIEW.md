# Review notes

The initial US English entries were drafted and edited with AI assistance. We screened for relevance, duplicate meanings and technical errors. We used DeepSeek Flash and Pro to review translations against English. Disputed meanings went through a correction or justification step and a fresh check. We also compared quantities and roles in a targeted review.

We randomly sampled 40 entries per target locale and mixed in eight controls. We repeated that process separately for replacement batches. The totals include these extra checks and checks on entries later superseded during editing. We reviewed headings separately, including the numbers in each term. For each control we replaced a definition with one from another entry before review. The reviewer was not told which entries were controls. Material flags on real entries were handled before publication. The counts below describe the sample before those last corrections. They count flags, which can include false positives.

| Batch | New concepts | Entries incl. US English | Targeted pairs | Blind pairs | Material flags | Critical subset | Controls detected |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2,500 | 185,000 | 88,622 | 5,840 | 57 | 0 | 1168/1168 |
| 2 | 5,000 | 370,000 | 193,304 | 5,840 | 42 | 0 | 1167/1168 |
| 3 | 7,500 | 555,000 | 257,471 | 2,920 | 11 | 0 | 584/584 |

A swapped definition is easier to detect than a subtle error of usage or protocol behavior. Models can share errors. Sampling does not establish a population accuracy rate. A fluent speaker has not checked every entry.

We also compared sentence vocabulary and spelling patterns with existing site translations to flag text in another language. We screened replacement translations again for meaning and language. Short technical phrases and closely related languages can be difficult to distinguish.

For every target locale we check ID parity, required fields and digit groups. A repeated number matters. These checks alone cannot tell whether a decimal separator, unit, amount or actor is correct. See the [project issue](https://github.com/6529-Collections/6529-translate/issues/752) for release history.

## Additional checks on the combined files

After combining replacements and checking language, we drew a fresh sample of 20 translations per target locale. Each reviewer also saw four additional controls per locale with swapped definitions. We included a separate, targeted check of language outliers and corrected entries where available. Material flags from this round went through further review before release. These samples can overlap with earlier samples.

| Batch | Random pairs | Additional targeted pairs | Material flags across both | Controls detected |
|---|---:|---:|---:|---:|
| 1 | 1,460 | 130 | 5 | 292/292 |
| 2 | 1,460 | 279 | 4 | 292/292 |
| 3 | 1,460 | 293 | 5 | 292/292 |

### Batch 3 review exception

For 1,260 translations of g08961 through g08980 across 63 target locales, the second model was unavailable. These entries received the usual DeepSeek Flash comparison. We also had Flash translate them back into English without seeing the reference, then compare both English versions in a separate pass. We escalated disagreements for review. This comparison can miss errors shared by the same model. The standard heading, language and release checks also apply.

## Numerical and language review

We ran two additional numerical checks on selected English entries. We corrected or clarified seven earlier examples across all locales in batch 2, including annual yield, confirmation depth, transaction fees and amounts. We also screened for stray characters from unrelated writing systems and corrected affected translations. We checked the revised content separately. The historical sample counts above describe each review at the time it ran.

We also revised technical entries after sampling, including references to numbered standards. The replacements received separate checks on meaning, headings, language and quantities.

In the second batch a reviewer missed one intentionally swapped definition in the Norwegian replacement sample. We checked both actual entries, clarified the wording of mutual cancellation, and repeated the full Norwegian sample with a different model. It detected all eight controls. The table retains the original result.

We reviewed two small groups of Galician and Swedish terms separately when the service declined additional heading checks. The first Turkish blind review did not finish, so we drew a fresh random sample with the same number of controls.

We also checked 24 entries containing calendar dates across the three batches. Matching the digits alone can miss a dropped day when a language writes the month as a number. We checked the day and month separately in Chinese, Japanese, Korean and Vietnamese, and reviewed the dates across the other locales with DeepSeek. We corrected 140 translations from the earlier batches and 93 more in this batch after the initial reviews. Date edits received two model checks.

A final terminology review also clarified the [x-only public key convention](https://bips.dev/340/) in g12726. We revised the English source, translated the correction into all target locales and checked the revised definitions, examples, headings and quantities. These targeted checks are separate from the blind samples above.
