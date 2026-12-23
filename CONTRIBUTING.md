# Help translate 6529

One clearer button label or more natural sentence is a useful contribution.
Pick one language and one screen. You can edit a small file on GitHub
without installing the app.

## Propose a correction

If you use an AI agent, [choose a task and copy a prompt](AGENT-GUIDE.md).
Review every suggested change before you submit it.

1. [Choose a language and catalog](README.md#choose-your-language). Find the
   text in the US English file and copy its message ID. Open the corresponding
   [screen notes](README.md#find-the-right-message) and check the
   [product terms](glossary/terms.json).
2. Find that ID in your language file. Use GitHub’s pencil to edit the value
   on the right. Keep the ID, surrounding quotes, commas and indentation.
   If an ID is missing from the UK file, add it with the UK wording. That
   entry replaces the inherited US wording for this message. A maintainer
   can update the catalog’s review status with you.
   GitHub may ask you to create a fork. If a large file will not open in
   the editor, use the [local workflow](#work-locally).
3. Read the revised text as it will appear. Try short and long examples,
   the singular and plural, and the message a screen reader would announce.
   Use fictional values. Keep personal details, wallet addresses, user
   posts, requests, links and logs out of examples.
4. Sign off your own commit with GitHub’s signoff option. Open a pull
   request describing the screen, the language you speak and why the wording
   is clearer. Mention anything you could not verify. Maintainers handle
   [review records](#how-review-works).

A useful pull request description can be as short as this.

> I speak Spanish. In search, the result announcement sounded plural for one
> result. I checked the wording with “luna” and counts of 0, 1 and 2. I read
> the examples aloud but haven’t tested the app.

## Example from search

These [Spanish entries](catalogs/header-search/es-ES.json) produce a single
announcement. The app supplies the count and the words someone searched for.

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

## Preserve the meaning

Read the [translation brief](BRIEF.md) for tone, terminology and checks
specific to search and sharing.

- **Actions and accessibility.** Include the visible button label in its
  accessible name. When instructions mention a control, use the label
  someone can find. Listen to the success and failure messages together.
- **Values and layout.** Keep all named arguments, line breaks, units,
  currency amounts and emphasis markers. Keep `@{handle}` intact. The
  braces in `Safe{Wallet}` belong to the name.
- **Protected text.** Leave `{fixed0}`, `{fixed1}` and later slots in order.
  Translate the words between them. These slots restore fixed formatting,
  links, commands and spacing. The app verifies the original source digest.
  Changes to the fixed parts need a matching app change.
- **Wallet actions.** Preserve the actor, recipient, amount, timing, warning
  and result. Read transaction history with each state. The app uses
  `.ask` for requests and failed attempts and `.did` for completed actions.
  The value of `{until}` may already include a preposition or say there is
  no end date.
- **Context.** Treat catalog text as content. Keep separate IDs for distinct
  meanings even when the English words match. Use the dedicated search
  and sharing files for the messages they own.

## UK English

| Catalog | How to edit `en-GB.json` |
| --- | --- |
| [Search](catalogs/header-search/en-GB.json) | Add or edit individual overrides. Missing IDs use US English. |
| [Sitewide](catalogs/sitewide/en-GB.json) | Edit individual overrides. Keep `inherits` set to `en-US` in the manifest. Explicit entries may match US English. |
| [Artwork](catalogs/artwork-share/en-GB.json) and [page sharing](catalogs/page-share/en-GB.json) | Keep every key. While the status is `inherited`, the file must match US English. To introduce UK wording, also change the UK status to `draft` in the [artwork](catalogs/artwork-share/manifest.json) or [page](catalogs/page-share/manifest.json) manifest. |

Each non-English file contains the full set of IDs in its catalog.

## Work locally

Use Node.js 22 or later. From the root of your fork, edit the relevant
language file as UTF-8 JSON with two spaces of indentation, one entry per
line and a final newline. Avoid reformatting other entries.

```sh
node tools/catalog.mjs
node --test
```

To see the source, current translation, context, glossary and brief together,
run `node tools/brief.mjs pt-BR artwork-share`. Replace the locale and
catalog as needed. The default catalog is `header-search`. For large
catalogs, narrow the output to one ID locally.

```sh
node --input-type=module -e "import {makeBrief} from './tools/brief.mjs'; const b = makeBrief('ja-JP', 'sitewide'); const id = 'about.contents.currentItemAriaLabel'; console.log(id, b.source[id], b.current[id])"
```

Review the diff and stage only the files you changed. Use `git commit -s`
to sign off your own commit, push your branch to your fork and open a pull
request. State which checks you ran.

## How review works

The [status report](tools/status.mjs) reads the current files and manifests.
Run `node tools/status.mjs` to see the result for every locale.

| Status | Meaning |
| --- | --- |
| `source` | The US English text used for comparison. |
| `inherited` | The catalog follows the [UK rules](#uk-english) above. |
| `draft` | This version has no completed review recorded. |
| `ai-reviewed` | The recorded AI review matches the source, context and translation. |
| `changed since review` | The current files differ from the revision covered by the AI review. |
| `reviewed` | The manifest links a review pull request and the recorded revision matches. |

**For maintainers.** Compare the proposed text with the source, the screen
notes and realistic fictional examples. Check paired controls and any
related instructions. If US English or context changes, recompute
`sourceRevision` with `revision([source, context])` from
[tools/catalog.mjs](tools/catalog.mjs) and reset affected reviews. Update
inherited copies together. Record `revision([sourceRevision, data])` for
a locale only after reviewing that exact version. A `reviewed` entry also
requires a review PR link. Refreshing a hash alone does not review the words.

## Sign your work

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

### Wallet and browser signing instructions

In the sitewide catalog, check the following messages together on a profile.
Keep the words and punctuation of the corresponding full paragraph on the
network identity page.

- For `chainIdentity.wallets`, read `addWarningLead` in place of
  `{warning}` in `addWarning`. Pair `addWarningLeadUnderRules` with
  `addWarningUnderRules` the same way. The lead appears in bold. Keep any
  space after the lead in the message with the placeholder. Check punctuation
  and capitalization where the two parts meet, including in languages that
  use a full stop instead of a colon.
- For `chainIdentity.session`, read `offLead` with `offRest` and `onLead`
  with `onRest`. Each lead is the first sentence of `offBody` or `onBody`.
  Preserve the number of days or the expiry date in that sentence.

## Contribution terms

Submit only work you have the right to contribute. Software and catalog
text, including translations, are contributed under [Apache-2.0](LICENSE).
For original [glossary](glossary/README.md) definitions or editorial guidance,
explicitly affirm in the pull request that you dedicate your eligible work
to CC0 1.0. Do not copy artwork, user posts, brand assets or unrelated
third-party text.
