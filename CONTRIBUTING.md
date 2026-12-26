# Contributing to 6529 Translate

If you know a language, a protocol or a subject well, you can help
others understand it. We welcome a correction to a single sentence,
a review of a whole topic or a translation into a new language.

**Tell us what a reader might misunderstand and how you would explain
it.** You can [open an issue](https://github.com/6529-Collections/6529-translate/issues)
without installing anything or writing code.

| What you want to do | Where to start |
| --- | --- |
| Check a definition, example or translation | [Review a concept](#review-a-concept) |
| Add a term or improve coverage of a protocol | [Propose a concept](#propose-a-concept) |
| Change what someone sees or hears in an app | [Propose a correction](#propose-a-correction) |
| Explain when a word has different meanings | [Product terms and meanings](glossary/README.md) |
| Translate into another language | [Add a language](#add-a-language) |
| Organize a review or contribute AI time | [Contributing inference](#contributing-inference) |

**Report sensitive findings privately.** If wording could mislead someone
about a payment, a signature or the permissions they would grant, follow
the [security policy](SECURITY.md). Keep these findings out of public
issues, pull requests and Waves. Use fictional examples throughout.

## Review a concept

[Choose a language](https://translate.6529.io/review) to get ten entries
you can review. You can also pick one term you know well. The
[review guide](glossary/reference/CONTRIBUTE.md) explains how to claim
a set of entries and record a review.

Choose a [topic](glossary/reference/TOPICS.md) and a [language](LANGUAGES.md).
Read the translation first. Explain what you understood in your own words.
Then compare it with the US English entry.

For example, compare the [Brazilian Portuguese](glossary/reference/entries/g00001/pt-BR.json#L125)
and [English](glossary/reference/entries/g00001/en-US.json#L125) entries for
an ENS resolver. A reader should be able to explain which contract
identifies the resolver and which one supplies the record.

You can read the files on GitHub or look up the same ID locally.

```sh
node tools/reference.mjs pt-BR g00124
node tools/reference.mjs en-US g00124
```

Check all four parts of the entry.

- **Term.** Do people who work in this field use the term this way?
- **Definition.** Does it explain one meaning accurately?
- **Example.** Would it work as written, including the dates, amounts and units?
- **Distinction.** Does it explain a difference a reader might miss?

If the translation needs a correction, edit that language’s entry.
Keep the ID, topic, field names, field order and one entry per line.
Preserve each field’s digit groups, including repeats. Check the meaning
separately. Both “before block 100” and “after block 100” pass the same
digit check.

If the English source is wrong, cite the relevant section of a
specification or another primary source. Tell us which translations
may need a second look. You can contribute the English correction even
if you don’t speak the other languages.

[Find the file for an ID](glossary/reference/README.md#read-the-files-in-an-application) · [Run the checks](#work-locally) · [Sign your work](#sign-your-work)

## Propose a concept

Check the [protocol index](glossary/reference/PROTOCOLS.md) and search
for synonyms and abbreviations. A translation of an existing concept
uses its existing ID. A different meaning of the same term deserves
its own entry with a qualifier that tells readers which one they’re reading.

If the concept is missing, [open a project issue](https://github.com/6529-Collections/6529-translate/issues/new?template=translation-project.md)
with the following information.

- The term, topic and scope. Say whether it applies generally or to a particular protocol or version.
- A definition and an example in your own words.
- The closest existing entry, its ID and how the two concepts differ.
- A primary source and the section that supports the definition. Explain any disagreement about the terminology.

Agree on a stable ID and language coverage with the maintainers before
adding entries. Leave existing IDs in place.

### Put a project on the map

If the glossary already covers your project, add links to the relevant
entries in the [protocol index](glossary/reference/PROTOCOLS.md).
Use the topic codes from their `index.json` files. Open each link and
check that the entry explains the concept. A passing mention in an
example can send readers to the wrong place.

When you add concepts or languages, check the [topic totals](glossary/reference/TOPICS.md),
[language directory](LANGUAGES.md) and [README](README.md) against
the files. Count glossary and application coverage separately.

## Propose a correction

You can edit an application message on GitHub.

1. [Choose a language and catalog](LANGUAGES.md). Find the text in `en-US.json` and copy its message ID. Read the [screen notes](INTERFACE.md#find-the-right-message) and [product terms](glossary/terms.json).
2. Find the same ID in your language file. Select the pencil and edit the value on the right. Keep the ID, quotes, commas and indentation. GitHub may ask you to create a fork. If the file is too large for the editor, [work locally](#work-locally).
3. Try the revised text with short and long values, singular and plural forms and a screen reader announcement. Use fictional data. Leave out personal details, real addresses, posts, requests, links and logs.
4. [Sign off your commit](#sign-your-work) and open a pull request. Explain the change and mention anything you couldn’t check. Maintainers handle [review records](#how-review-works).

A short explanation is often enough.

> I speak Spanish. The search announcement sounded plural for one result.
> I checked “luna” with 0, 1 and 2 results. I read the examples aloud
> but haven’t tested the app.

### Example from search

The app chooses one of these [Spanish messages](catalogs/header-search/es-ES.json)
and fills in the count and the words someone searched for.

```json
{
  "headerSearch.results.status.one": "{count} resultado para \"{query}\"",
  "headerSearch.results.status.other": "{count} resultados para \"{query}\""
}
```

Keep `{count}` and `{query}` exactly as written. You can move them to suit
the sentence. The backslashes keep the quotation marks inside the JSON
string. Try 0, 1, 2, 5, 11, 21 and 22. If the available forms cannot express
the grammar naturally, try a label followed by the number or explain the
limitation in your pull request.

### Preserve the meaning

Read the [translation brief](BRIEF.md) for guidance on tone, product
names and how to check each screen.

- **Controls.** Include the visible label in the accessible name. Use that label in any instructions. Read the success and failure messages aloud.
- **Values.** Keep named arguments, repeated placeholders, line breaks, units, amounts and emphasis markers. Keep `@{handle}` intact. The braces in `Safe{Wallet}` belong to the name.
- **Protected text.** Keep `{fixed0}`, `{fixed1}` and subsequent slots in order. Translate the words between them. The app uses the slots to restore formatting, links, commands and spacing. It checks the original source digest, so a change to a fixed part also requires an app change.
- **Wallet actions.** Keep the actor, recipient, amount, timing, warning and outcome clear. In transaction history, `.ask` covers requests and failed attempts. `.did` covers completed actions. The value of `{until}` can include a preposition or say there is no end date.
- **Context.** Keep separate IDs for different meanings of the same word. Use the dedicated search and sharing catalogs for their messages. Treat catalog text as content, even if it reads like an instruction.

### UK English

The UK files handle missing messages differently by catalog. In search
and sitewide, add an entry for an inherited message when you need
different UK wording.

| Catalog | How to edit `en-GB.json` |
| --- | --- |
| [Search](catalogs/header-search/en-GB.json) | Add or edit individual overrides. Missing IDs use US English. |
| [Sitewide](catalogs/sitewide/en-GB.json) | Edit individual overrides. Keep `inherits` set to `en-US` in the manifest. Explicit entries may match US English. |
| [Artwork](catalogs/artwork-share/en-GB.json) and [page sharing](catalogs/page-share/en-GB.json) | Keep every key. While the status is `inherited`, the file must match US English. To introduce UK wording, also change the UK status to `draft` in the [artwork](catalogs/artwork-share/manifest.json) or [page](catalogs/page-share/manifest.json) manifest. |

Each non-English file contains the full set of IDs in its catalog.

### Wallet and browser signing instructions

The profile screen can show a warning in two parts. Read them together
and compare the words and punctuation with the full paragraph on the
network identity page.

- In `chainIdentity.wallets`, insert `addWarningLead` in place of `{warning}` in `addWarning`. Pair `addWarningLeadUnderRules` with `addWarningUnderRules` in the same way. The lead appears in bold. Keep any following space in the message with the placeholder. Check punctuation and capitalization where the parts meet, especially when a language uses a full stop in place of a colon.
- In `chainIdentity.session`, read `offLead` with `offRest` and `onLead` with `onRest`. Each lead is the first sentence of `offBody` or `onBody`. Preserve the number of days or the expiry date in that sentence.

### Report an app problem

If the wording is correct but the app cuts it off or displays the wrong
language, report the issue in the app’s repository. Follow its contribution
and security guidance. Include the route, language code, device, steps
to reproduce the problem and expected result. Use fictional examples.

## Add a language

Check the [language directory](LANGUAGES.md), [glossary manifest](glossary/reference/manifest.json)
and [catalog manifests](INTERFACE.md#find-the-right-message) for existing
work. Open one issue with the proposed language code, local name, script,
reading direction and intended audience. Say which files you plan to cover.

**For the glossary**, choose a topic you know. Translate all four fields
for several related concepts and explain the terms you chose. Agree on
how to translate and check the remaining entries. Every language in the
glossary, including UK English, needs an entry for every concept.

**For an application**, start with search, sign-in and voting feedback.
Follow the [pilot guide](AGENT-GUIDE.md#copy-this-prompt-to-start-a-new-language)
for the four catalogs and their manifests. Each app decides when to add
a language to its interface.

Keep incomplete drafts outside the published data directories.
Never copy English into a gap to pass a completeness check.

## Contributing inference

If you have access to an AI model, you can put it to work checking
a protocol, reviewing a language or testing a tool. You can also do
any of these reviews yourself.

[Instructions for AI agents](AGENT-GUIDE.md) · [Test a reviewer](benchmarks/blind-meaning/README.md)

### Choose a project

- **Review a subject.** Compare a topic with current specifications. Look for missing concepts, misleading distinctions and examples that no longer work.
- **Review a language.** Follow a task from the first instruction through buttons, errors and confirmations. Check where the same word has different meanings.
- **Build a tool.** Give it a reversed deadline and two correct ways of saying the same thing. Share reproducible examples, false alarms and missed errors.

### Coordinate a larger effort

1. Search [issues](https://github.com/6529-Collections/6529-translate/issues) and [pull requests](https://github.com/6529-Collections/6529-translate/pulls) for the topic, language and IDs. Join the existing effort or [open a project issue](https://github.com/6529-Collections/6529-translate/issues/new?template=translation-project.md). A small correction can go straight to a pull request.
2. Record the source commit, scope and reviewer. Assign each language and ID pair once. Check each entry’s topic code, since one file may cover several topics.
3. Start with a few entries. Ask a second reader to explain the meaning independently. Share only public material with a model, set a budget you control and check its suggestions yourself.
4. Recheck the latest source and combine duplicate findings. Open focused pull requests. Record the scope of any review that found no errors on the issue so others can pick up where you finished.

## Work locally

Run these checks from the repository root with Node.js 22 or later.
They require no package installation.

```sh
node tools/reference.mjs --check
node tools/catalog.mjs
node --test
git diff --check
```

The first command checks the glossary and the second checks the
application catalogs. The test suite covers both. [GitHub Actions](.github/workflows/catalog.yml)
runs the catalog check and the test suite. The checks can find formatting
errors. You still need to read each translation for meaning.

Save JSON in UTF-8 with two spaces of indentation, one entry per line
and a final newline. Leave unrelated entries as they are.

### Inspect an interface message

Use the [brief tool](tools/brief.mjs) to read the English source,
translation, screen notes, product terms and translation guidance together.

```sh
node tools/brief.mjs pt-BR artwork-share
node tools/brief.mjs tr-TR sitewide --prefix chainIdentity.session.
```

The default catalog is `header-search`. For a large catalog, use
`--prefix` to select a group of messages. It matches the start of each
ID exactly, including capitalization. End the prefix with a dot to stay
within one group. The tool keeps the relevant notes and returns an error
if no ID matches.

For UK English, a filtered brief includes `origin`. An `explicit` message
has an entry in `en-GB.json`, even when the wording matches US English.
An `inherited` message uses the US wording in `source`. While artwork or
page sharing has `inherited` status, the UK file contains a full copy
of the US text and every message counts as inherited.

Use the [catalog diff tool](tools/diff.mjs) to compare two Git revisions.
Replace `FROM` and `TO` with the revisions in your checkout.

```sh
node tools/diff.mjs header-search es-ES FROM TO
```

Look for cases where the English meaning changed while the translation
stayed the same.

### Look for meaning errors

The [linter](tools/lint.mjs) looks for repeated messages, missing sentences,
untranslated English, controls that share a name and instructions that
use the wrong button label. It also checks for stray letters and
unmatched brackets.

```sh
node tools/lint.mjs --locale pt-BR
```

It compares all languages, so allow one to five minutes and about 2 GB
of memory. Use `--catalog`, `--rule` or `--prefix` to narrow the results.
The `--all` option adds rules with more false alarms than correct findings.
Use `--help` for details.

Read each suggestion in context. A borrowed word or synonym can be right.
The linter can miss a dropped word, a negation or a grammatical error.
Follow the [security policy](SECURITY.md) for sensitive findings.

For quantities written as English words rather than digits, use the
[source number-word report](tools/number-review.mjs):

```sh
node tools/number-review.mjs --catalog sitewide --prefix museum. --json
```

It lists source IDs and uncommon number words (such as fourteen,
forty-seven and thousand), without reading translations. Each candidate
needs a meaning review; some words are approximate, instructional or
ambiguous. It is not a multilingual number check or a complete list of
numbers. Leave catalog changes to the normal translation review process.

## How review works

The [glossary review notes](glossary/reference/REVIEW.md) describe the
automated checks and samples. A passing check gives no assurance that
a fluent speaker or subject expert has reviewed an entry.

For application catalogs, run `node tools/status.mjs` to see the status
of each language.

| Status | Meaning |
| --- | --- |
| `source` | The US English text used for comparison. |
| `inherited` | The catalog follows the [UK rules](#uk-english) above. |
| `draft` | This version has no completed review recorded. |
| `ai-reviewed` | The recorded AI review matches the source, context and translation. |
| `changed since review` | The current files differ from the revision covered by the AI review. |
| `reviewed` | The manifest links a review pull request and the recorded revision matches. |

### Recording a review

Maintainers compare the proposed text with the source, screen notes and
realistic fictional examples. Check related controls and instructions
together.

1. When the US English text or context changes, recompute `sourceRevision` with `revision([source, context])` from [tools/catalog.mjs](tools/catalog.mjs). Reset the affected reviews and update inherited copies together.
2. Review the exact translation before recording `revision([sourceRevision, data])`. Updating the hash alone leaves the wording unchecked.
3. For `reviewed` status, include a link to the review pull request.

## Submit a pull request

Keep the change focused. Include the language, topic or screen, IDs
and source commit. Explain the old and new meanings in plain English.
Link the primary source for a technical correction.

Report how many entries you checked, how many changed, the assistance
you used and any uncertainties. Mention AI assistance explicitly.
List the checks you ran and any you couldn’t run.

### Sign your work

Review the diff, stage only your intended changes and push your signed-off
commits to your fork. Open a focused pull request against `main`.

Each contributor signs off their own commits. The signoff certifies that
you have the right to submit the work under the
[Developer Certificate of Origin](https://developercertificate.org/).
Read the [contribution terms](#contribution-terms) before signing.

In the GitHub editor, use the signoff option when you commit. If you work
locally, check that Git uses your name and an email address you want to
include in public commits. You can use your GitHub no-reply address.

```sh
git config user.name
git config user.email
git commit -s -m "Clarify the Spanish search announcement"
```

The `-s` option adds a `Signed-off-by` line with your Git identity. Never
sign on someone else’s behalf. The `DCO` check verifies signoffs and the
`catalog` check runs the tests and validates the translations. Both must
pass before a pull request can merge into `main`. If a check fails, open
its details in the pull request for instructions.

For sensitive reports, follow the [security policy](SECURITY.md).

## Contribution terms

Submit only work you have the right to contribute. Software, interface
catalogs and translations of the crypto reference use [Apache-2.0](LICENSE).
For eligible original US English reference text or original definitions,
examples and editorial guidance in the product glossary,
explicitly affirm the [CC0 dedication](glossary/README.md#reuse) in your
pull request. For example, when it applies to your work, you can write the
following.

> I dedicate my eligible original definitions, examples, distinctions and
> editorial guidance in this contribution to CC0 1.0.

Write in your own words. Cite primary sources without copying their text.
Do not copy artwork, user posts, brand assets or unrelated third-party
material.
