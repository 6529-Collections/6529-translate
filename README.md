# 6529 Translate

One place to translate controls, instructions and screen reader text for 6529.
We are starting with [search on 6529.io](catalogs/header-search/). Other apps
can reuse these messages when the controls have the same meaning.

## Try a translation

Open the [US English source](catalogs/header-search/en-US.json) and the
[notes for translators](catalogs/header-search/context.json). Compare them
with a language you speak. [Suggest a change](CONTRIBUTING.md) by editing
a JSON value in GitHub. No app checkout is needed.

| Target | Initial search catalog |
| --- | --- |
| English | [US source](catalogs/header-search/en-US.json) and [UK overrides](catalogs/header-search/en-GB.json) |
| Spanish | [Spain](catalogs/header-search/es-ES.json) |
| Portuguese | [Brazil](catalogs/header-search/pt-BR.json) |
| Japanese | [Japan](catalogs/header-search/ja-JP.json) |
| Chinese | [Simplified](catalogs/header-search/zh-Hans.json) and [Traditional](catalogs/header-search/zh-Hant.json) |
| Korean | [South Korea](catalogs/header-search/ko-KR.json) |
| French | [France](catalogs/header-search/fr-FR.json) |
| German | [Germany](catalogs/header-search/de-DE.json) |
| Turkish | [Türkiye](catalogs/header-search/tr-TR.json) |
| Russian | [Russia](catalogs/header-search/ru-RU.json) |

**Scope.** This first catalog has 48 source messages. New translations are
machine-assisted drafts for review. The [manifest](catalogs/header-search/manifest.json)
records the status of each locale. A file here does not establish language
support for an app. Some languages need additional plural forms before use.

## Use the catalog in an app

Pin a reviewed Git commit and copy the required JSON files into the application
at build time. Keep the source, context and translations on the same revision.
Use drafts only for a deliberate preview. No connection to GitHub is needed
when using the app. Keep native menus and accessibility behavior in each app.

- Read strings by stable ID. Fall back to US English for missing UK entries.
- Substitute named parameters as text. The first catalog uses simple named
  arguments and paired plural keys. Use locale-aware formatting in the app.
- Keep visible labels and accessible names together. Check keyboard use,
  announcements and text wrapping in context.
- New features can have separate catalogs. Keep different meanings separate
  even when the English wording matches. See the [glossary](glossary/terms.json).

## Check your work

With Node.js 22 or later, run `node tools/catalog.mjs` and `node --test`.
There are no dependencies to install. When English or its context changes,
compute the new source revision with `revision([source, context])` from
`tools/catalog.mjs`, reset affected reviews and submit the changes together.

## Reuse

Code and the header search catalog use [Apache-2.0](LICENSE).
[NOTICE](NOTICE) records the source and changes. The original
[glossary definitions](glossary/README.md) use CC0 1.0.
