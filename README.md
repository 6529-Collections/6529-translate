# 6529 Translate

One place to translate controls, instructions and screen reader text for 6529.
The [search](catalogs/header-search/), [artwork sharing](catalogs/artwork-share/)
and [page sharing](catalogs/page-share/)
catalogs cover the same 12 locales. Apps can reuse these messages when the
controls have the same meaning.

The [sitewide catalog](catalogs/sitewide/) adds navigation, common actions,
accessibility announcements, Waves, profiles and other app screens. It
pairs [US English](catalogs/sitewide/en-US.json) with complete dictionaries
for the ten non-English locales below. [UK English](catalogs/sitewide/en-GB.json)
provides explicit overrides and inherits all other IDs from US English.
See the [screen notes](catalogs/sitewide/context.json) and
[review manifest](catalogs/sitewide/manifest.json).

## Try a translation

Read the [search notes](catalogs/header-search/context.json),
[artwork sharing notes](catalogs/artwork-share/context.json) or
[page sharing notes](catalogs/page-share/context.json). Compare the US
English source with a language you speak. [Suggest a change](CONTRIBUTING.md)
by editing a JSON value in GitHub. No app checkout is needed.

| Target | Search catalog | Artwork sharing | Page sharing |
| --- | --- | --- | --- |
| English | [US source](catalogs/header-search/en-US.json) and [UK overrides](catalogs/header-search/en-GB.json) | [US source](catalogs/artwork-share/en-US.json) and [UK copy](catalogs/artwork-share/en-GB.json) | [US source](catalogs/page-share/en-US.json) and [UK copy](catalogs/page-share/en-GB.json) |
| Spanish | [Spain](catalogs/header-search/es-ES.json) | [Spain](catalogs/artwork-share/es-ES.json) | [Spain](catalogs/page-share/es-ES.json) |
| Portuguese | [Brazil](catalogs/header-search/pt-BR.json) | [Brazil](catalogs/artwork-share/pt-BR.json) | [Brazil](catalogs/page-share/pt-BR.json) |
| Japanese | [Japan](catalogs/header-search/ja-JP.json) | [Japan](catalogs/artwork-share/ja-JP.json) | [Japan](catalogs/page-share/ja-JP.json) |
| Chinese | [Simplified](catalogs/header-search/zh-Hans.json) and [Traditional](catalogs/header-search/zh-Hant.json) | [Simplified](catalogs/artwork-share/zh-Hans.json) and [Traditional](catalogs/artwork-share/zh-Hant.json) | [Simplified](catalogs/page-share/zh-Hans.json) and [Traditional](catalogs/page-share/zh-Hant.json) |
| Korean | [South Korea](catalogs/header-search/ko-KR.json) | [South Korea](catalogs/artwork-share/ko-KR.json) | [South Korea](catalogs/page-share/ko-KR.json) |
| French | [France](catalogs/header-search/fr-FR.json) | [France](catalogs/artwork-share/fr-FR.json) | [France](catalogs/page-share/fr-FR.json) |
| German | [Germany](catalogs/header-search/de-DE.json) | [Germany](catalogs/artwork-share/de-DE.json) | [Germany](catalogs/page-share/de-DE.json) |
| Turkish | [Türkiye](catalogs/header-search/tr-TR.json) | [Türkiye](catalogs/artwork-share/tr-TR.json) | [Türkiye](catalogs/page-share/tr-TR.json) |
| Russian | [Russia](catalogs/header-search/ru-RU.json) | [Russia](catalogs/artwork-share/ru-RU.json) | [Russia](catalogs/page-share/ru-RU.json) |

Search has 50 messages. Artwork sharing has 35 dialog messages and four
native save notifications. Page sharing has 62 messages for links, QR codes
and device connections. Both sharing catalogs include all UK English entries.
DeepSeek drafted new translations and checked the wording. Codex reviewed
the proposed changes. Community corrections are welcome.

The [search manifest](catalogs/header-search/manifest.json),
[artwork-share manifest](catalogs/artwork-share/manifest.json) and
[page-share manifest](catalogs/page-share/manifest.json) record which
revision each review covered. Each app chooses when to update its copy.
The sitewide dictionaries also include existing app wording. Coverage counts
say which IDs are present. Run the catalog check to see whether each review
still applies to the current text.

## Where to edit messages

Use this repository as the source of truth for shared and product-specific
interface messages, including US English and UK English. Submit wording
changes here. An app can ship a pinned copy so it works offline. Update the
pin and regenerate the copy when adopting corrections. Keep formatting,
language selection and the placement of controls in the app.

## Use the catalog in an app

Pin a reviewed Git commit and copy the required JSON files into the application
at build time. Keep the source, context and translations on the same revision.
No connection to GitHub is needed
when using the app. Keep native menus and accessibility behavior in each app.

- Read strings by stable ID. For search, fall back to US English for missing
  UK entries. Both sharing catalogs supply a full UK file.
- Load only the selected locale. Use each dedicated catalog for its own
  IDs. For other IDs, first compare the sitewide US source with the app text.
  Only use exact matches. When an app still has local overrides, keep their
  priority and omit duplicate entries from the build. Review differences
  before retiring an override. Preserve explicit UK entries, even when their
  text matches US English. Missing UK IDs use US English. Keep interpolation
  values separate and render them as text.
- Preserve the full product name `Safe{Wallet}` as literal text. Its braces do
  not enclose a parameter. Substitute named parameters such as `{nonce}` as text.
  The first catalog uses simple named arguments and paired plural keys. Use
  locale-aware formatting in the app.
- Keep visible labels and accessible names together. Check keyboard use,
  announcements and text wrapping in context.
- New features can have separate catalogs. Keep different meanings separate
  even when the English wording matches. See the [glossary](glossary/terms.json).

## Check your work

With Node.js 22 or later, run `node tools/catalog.mjs` and `node --test`.
For a translation or review, run `node tools/brief.mjs pt-BR artwork-share`.
Use `page-share` for page sharing. For sitewide copy, use `node tools/brief.mjs ja-JP sitewide`. The resulting
JSON includes the entire catalog. Filter it locally to the feature you need.
Replace the language tag with the target locale. Omitting the catalog selects
`header-search`. The command prints the [project brief](BRIEF.md),
glossary, screen context, source messages and current translations as JSON.
It makes no network requests.
There are no dependencies to install. When English or its context changes,
compute the new source revision with `revision([source, context])` from
`tools/catalog.mjs`, reset affected reviews and submit the changes together.

## Reuse

Code and all catalogs use [Apache-2.0](LICENSE).
[NOTICE](NOTICE) records the source and changes. The original
[glossary definitions](glossary/README.md) use CC0 1.0.
