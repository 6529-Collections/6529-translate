# Testing a translation reviewer

A good reviewer catches a change in meaning and recognizes when two
translations are equally good. This benchmark tests both skills. You
can give it to a person or an AI model.

The test uses 20 fictional pairs of Spanish translations of US English
messages (`en-US` to `es-ES`). It covers deadlines, negation, singular
and plural forms, changes in status and screen reader labels. In each
category, two pairs contain a meaningful error and two have equally
acceptable translations.

The examples are separate from the [application catalogs](../../catalogs/).
For the checks on glossary entries, see the [glossary review notes](../../glossary/reference/REVIEW.md).

## Try the scorer

The scorer runs offline with Node.js 22 or later. You can try it from
the repository root without an account or package installation.

```sh
node tools/benchmark.mjs dry-run
```

The dry run shows how the scores change for five simulated reviewers.
They have access to the answers. Their scores tell you how the tool
works and give no information about a real model.

## Test a reviewer

The reviewer sees each pair twice, with the order of the two translations
reversed on the second pass. This lets you see whether the reviewer
consistently chooses the same wording.

1. Create one prompt for each pass. Use the same seed for both. Git ignores
   the `dist` directory.

   ```sh
   mkdir -p dist
   node tools/benchmark.mjs prompt original --seed 109 > dist/original.txt
   node tools/benchmark.mjs prompt swapped --seed 109 > dist/swapped.txt
   ```

2. Give each prompt to the reviewer in a fresh context. Keep this repository,
   the seed and the other pass out of reach. An agent with a checkout can
   read the answer key.
3. Save each JSON reply unchanged, then score the pair.

   ```sh
   node tools/benchmark.mjs score dist/original.json dist/swapped.json --seed 109
   ```

Each reply includes a packet ID. The scorer uses it to check the seed,
pass and set of examples before listing disagreements and explanations.

## How blinding works

[cases.json](cases.json) contains the context, the English message and
both translations. [answer-key.json](answer-key.json) contains the
category, expected result and explanation. The prompt builder reads
only the cases.

The seed determines the order of the examples and which translation
appears as A. The second pass keeps the examples in place and swaps A
and B. Reviewers see neutral item numbers. The prompt omits the case
IDs, categories, seed and name of the pass.

## Read the score

Two passes give you 20 judgments on pairs with an error and 20 on
pairs with two acceptable translations.

| Metric | Meaning |
| --- | --- |
| `caughtErrors` | Error pairs where the reviewer chose the correct version |
| `missedErrors` | Error pairs where the reviewer chose the wrong version or a tie |
| `tieAgreement` | Acceptable pairs marked as a tie |
| `falseAlarms` | Acceptable pairs where the reviewer rejected one version |
| `uncertain` | All judgments marked uncertain. These are neither missed errors nor false alarms |
| `orderChanges` | Pairs where the result changed after the swap, including a change to or from tie or uncertain |
| `positionFlips` | Pairs where the reviewer chose the same letter twice and therefore opposite versions |
| `picksOfA` | Share of A among all A or B decisions. A reviewer who ignores position picks A half the time |

Read missed errors alongside uncertain decisions. A reviewer who always
answers “uncertain” misses nothing and catches nothing.

## Limits

- One judgment moves an error or tie rate by five percentage points. The sample is too small to rank models with similar scores.
- AI helped write the pairs and explanations. We have no recorded review by a Spanish speaker yet.
- The answer key is public. A model may have seen it during training.
- Repeat the test to distinguish variation between runs from a preference for the first or second answer.

## Add a pair

Give the example the same neutral ID in both files. Keep hints out of
the context and keep the categories balanced. Run `node --test`.

The `score` and `dry-run` commands reject unknown categories, blank
explanations and any `expected` value other than `x`, `y` or `tie`.
The `prompt` command never reads the key.
