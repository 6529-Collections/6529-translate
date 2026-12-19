# Help translate 6529

1. Pick a language in [header search](catalogs/header-search/). Read [the context](catalogs/header-search/context.json) and [glossary](glossary/terms.json).
2. Use the pencil in GitHub to edit a JSON value. Keep its key and each named placeholder. Use natural word order. Keep the text short enough to fit and clear when read aloud. Describe what you changed and which language you speak.
3. Open a pull request. Mention the relevant screen and how the translation sounds with a real example. Use fictional examples only. Keep your contribution to one language at a time.
4. If working locally, run `node --test` and `node tools/catalog.mjs` with Node 22 or later. Sign your own commits with `git commit -s` or GitHub's signoff option.

## Review

Machine drafts must be labeled. A fluent reviewer should check the meaning,
grammar, plurals, truncation and spoken form in context. The feature owner
checks behavior in the app. Only maintainers should change a locale from
draft to reviewed after linking the review and verifying that the source
revision is current. Reset review when the wording or context changes.
For money, signing, recovery or irreversible actions, require an additional
review from the feature owner before publication.

Submit only work you have the right to contribute. Code and the search
catalog, including translated text, are submitted under [Apache-2.0](LICENSE).
For glossary contributions, explicitly affirm in your PR that you dedicate
your own eligible definitions to [CC0 1.0](glossary/README.md).
Do not copy artwork, user posts, brand assets or unrelated third-party text.
