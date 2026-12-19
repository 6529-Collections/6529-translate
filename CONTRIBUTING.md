# Help translate 6529

1. Pick a language in [header search](catalogs/header-search/), [artwork sharing](catalogs/artwork-share/), [page sharing](catalogs/page-share/) or [sitewide](catalogs/sitewide/). Read its `context.json` and [glossary](glossary/terms.json).
2. Use the pencil in GitHub to edit a JSON value. Keep its key and each named placeholder. Use natural word order. Keep the text short enough to fit and clear when read aloud. Describe what you changed and which language you speak.
3. Open a pull request. Mention the relevant screen and how the translation sounds with a real example. Use fictional examples only. Keep your contribution to one language at a time.
4. If working locally, run `node --test` and `node tools/catalog.mjs` with Node 22 or later. Sign your own commits with `git commit -s` or GitHub's signoff option.

## Review

We use [project context](BRIEF.md), DeepSeek and Codex to translate and
review the first version. We check placeholders, accessible names, plurals
and how the copy fits in the app. We can publish after these checks.
Speakers can improve the wording at any time through a pull request.

## Sitewide messages

Find the key in [US English](catalogs/sitewide/en-US.json). The first part
of the key indicates the feature, such as `waves` or `navigation`. Check
nearby controls and related messages. Preserve every action, warning,
amount, unit, line break, emphasis marker and named argument. A message
like `@{handle}` contains a name supplied by the app. Leave it intact.
Never paste personal details, addresses, requests, links or logs in examples.

Leave numbered placeholders such as `{fixed0}` and `{fixed1}` in order.
They mark fixed characters from the app, including formatting, links,
commands and spacing. Translate the words between them. The app checks
the original source against the recorded digest before restoring these
characters. A change to a fixed part requires a matching app change.

Read a transaction history entry as a complete sentence. The app uses
`.ask` for a request or a failed attempt and `.did` for a completed action.
Check each action with all three states. The `{until}` value can already
include a date phrase or say that there is no end date. Avoid repeating
the preposition. In instructions, quote the label people see on the
control so they can find it.

Each non-English sitewide file must contain every US source key. For UK
English, keep explicit overrides in `en-GB.json` and let missing keys inherit
US English as declared by `inherits` in the manifest. An explicit UK entry
can match US wording and still identify the language of a label. Use the
dedicated search and sharing catalogs for messages they own. Check the
wording against the English source and read aloud any announcement that
describes the result of a button press.

## Dedicated catalogs

For most corrections, edit just the language file. UK English search entries
override individual US messages. For both sharing catalogs, keep every key in
`en-GB.json`. While its status is `inherited`, all messages must match US
English. To introduce UK-specific wording, also change the `en-GB` status to
`draft` in the relevant
[artwork sharing](catalogs/artwork-share/manifest.json) or
[page sharing](catalogs/page-share/manifest.json) manifest.

The catalog check reports
when a change falls outside the last AI review. Maintainers record a new
review revision after checking the updated text. Keep the source, names
and meaning intact, especially for money, signing and recovery.

Submit only work you have the right to contribute. Code and all
catalogs, including translated text, are submitted under [Apache-2.0](LICENSE).
For glossary contributions, explicitly affirm in your PR that you dedicate
your own eligible definitions to [CC0 1.0](glossary/README.md).
Do not copy artwork, user posts, brand assets or unrelated third-party text.
