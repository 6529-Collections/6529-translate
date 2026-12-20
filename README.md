# 6529 Translate

6529 Translate is the shared source of interface text for [6529.io](https://6529.io)
and future 6529 apps. Help someone find an artist, join a Wave or understand
what their wallet is asking them to sign.

**[Choose your language](#choose-your-language)** ·
[Make your first edit](#make-your-first-edit) ·
[Translation brief](BRIEF.md) ·
[Glossary](glossary/terms.json) ·
[Review status](#coverage-and-review) ·
[Use the catalogs](#use-the-messages-in-an-app)

## Choose your language

To check a translation on [6529.io](https://6529.io), open **Language** at
the top of the left sidebar. On a phone, open the menu in the website header
first. Choose a language by its native name. The browser usually remembers
your choice. Select **Automatic (browser language)** to follow your browser
preferences again.

Select a language for sitewide messages or go straight to search or sharing.
**Search** is a small file you can edit on GitHub.

| Sitewide | Search | Share artwork | Share a page |
| --- | --- | --- | --- |
| [English (US)](catalogs/sitewide/en-US.json) `en-US` | [Search](catalogs/header-search/en-US.json) | [Artwork](catalogs/artwork-share/en-US.json) | [Page](catalogs/page-share/en-US.json) |
| [English (UK)](catalogs/sitewide/en-GB.json) `en-GB` | [Search](catalogs/header-search/en-GB.json) | [Artwork](catalogs/artwork-share/en-GB.json) | [Page](catalogs/page-share/en-GB.json) |
| [Português (Brasil)](catalogs/sitewide/pt-BR.json) `pt-BR` | [Search](catalogs/header-search/pt-BR.json) | [Artwork](catalogs/artwork-share/pt-BR.json) | [Page](catalogs/page-share/pt-BR.json) |
| [Español (España)](catalogs/sitewide/es-ES.json) `es-ES` | [Search](catalogs/header-search/es-ES.json) | [Artwork](catalogs/artwork-share/es-ES.json) | [Page](catalogs/page-share/es-ES.json) |
| [Français (France)](catalogs/sitewide/fr-FR.json) `fr-FR` | [Search](catalogs/header-search/fr-FR.json) | [Artwork](catalogs/artwork-share/fr-FR.json) | [Page](catalogs/page-share/fr-FR.json) |
| [Deutsch (Deutschland)](catalogs/sitewide/de-DE.json) `de-DE` | [Search](catalogs/header-search/de-DE.json) | [Artwork](catalogs/artwork-share/de-DE.json) | [Page](catalogs/page-share/de-DE.json) |
| [Türkçe (Türkiye)](catalogs/sitewide/tr-TR.json) `tr-TR` | [Search](catalogs/header-search/tr-TR.json) | [Artwork](catalogs/artwork-share/tr-TR.json) | [Page](catalogs/page-share/tr-TR.json) |
| [Русский (Россия)](catalogs/sitewide/ru-RU.json) `ru-RU` | [Search](catalogs/header-search/ru-RU.json) | [Artwork](catalogs/artwork-share/ru-RU.json) | [Page](catalogs/page-share/ru-RU.json) |
| [日本語](catalogs/sitewide/ja-JP.json) `ja-JP` | [Search](catalogs/header-search/ja-JP.json) | [Artwork](catalogs/artwork-share/ja-JP.json) | [Page](catalogs/page-share/ja-JP.json) |
| [한국어](catalogs/sitewide/ko-KR.json) `ko-KR` | [Search](catalogs/header-search/ko-KR.json) | [Artwork](catalogs/artwork-share/ko-KR.json) | [Page](catalogs/page-share/ko-KR.json) |
| [简体中文](catalogs/sitewide/zh-Hans.json) `zh-Hans` | [Search](catalogs/header-search/zh-Hans.json) | [Artwork](catalogs/artwork-share/zh-Hans.json) | [Page](catalogs/page-share/zh-Hans.json) |
| [繁體中文](catalogs/sitewide/zh-Hant.json) `zh-Hant` | [Search](catalogs/header-search/zh-Hant.json) | [Artwork](catalogs/artwork-share/zh-Hant.json) | [Page](catalogs/page-share/zh-Hant.json) |

US English (`en-US`) supplies the source text. [UK English](CONTRIBUTING.md#uk-english)
can inherit US wording. `zh-Hans` and `zh-Hant` identify Simplified and
Traditional Chinese.

## Make your first edit

One clearer line is enough for a [pull request](CONTRIBUTING.md). Read these
[Spanish search announcements](catalogs/header-search/es-ES.json) aloud.

| Message ID | What a screen reader announces |
| --- | --- |
| `headerSearch.results.status.one` | 1 resultado para "luna" |
| `headerSearch.results.status.other` | 2 resultados para "luna" |

1. Find the ID in [US English](catalogs/header-search/en-US.json) and
   [check the context](catalogs/header-search/context.json).
2. Edit that ID’s value in your language. Keep `{count}` and `{query}`
   intact. Try a fictional query with zero, one and several results.
3. Sign off your own commit and open a pull request. Name the language and
   screen, explain the change and say what you checked.

For a button or link, check that its spoken name includes the words people
see on screen. For a count, try the sentence with actual numbers. Add the
message ID to your pull request so another contributor can find the line.

[See the JSON](CONTRIBUTING.md#example-from-search) ·
[Edit on GitHub](CONTRIBUTING.md#propose-a-correction) ·
[Work locally](CONTRIBUTING.md#work-locally)

## Find the right message

| Catalog | What to look for | Context | Review record |
| --- | --- | --- | --- |
| [Sitewide](catalogs/sitewide/) | Navigation, profiles, Waves, wallet actions and other screens | [Screen notes](catalogs/sitewide/context.json) | [Manifest](catalogs/sitewide/manifest.json) |
| [Header search](catalogs/header-search/) | Search controls, result categories and spoken result counts | [Screen notes](catalogs/header-search/context.json) | [Manifest](catalogs/header-search/manifest.json) |
| [Artwork sharing](catalogs/artwork-share/) | Image preparation, captions, credits and saving to a device | [Screen notes](catalogs/artwork-share/context.json) | [Manifest](catalogs/artwork-share/manifest.json) |
| [Page sharing](catalogs/page-share/) | Links, QR codes and private device setup | [Screen notes](catalogs/page-share/context.json) | [Manifest](catalogs/page-share/manifest.json) |

## Coverage and review

- **Coverage** counts entries against the catalog’s US English source.
- **Review** records which revision was checked and how.
- **Release** happens separately. Each app chooses which revision to ship.
  The live website can show older wording or its own overrides.

The catalogs combine existing app text, AI-assisted translations and
community contributions. DeepSeek and Codex helped draft and check copy.
Corrections are welcome even for [reviewed messages](CONTRIBUTING.md#how-review-works).

With Node.js 22 or later, run these commands from the repository root.
There are no dependencies to install.

```sh
node tools/status.mjs
node --test
```

The [report](tools/status.mjs) validates all catalogs and shows entry counts,
US fallback counts and review status. [CI](.github/workflows/catalog.yml)
runs the tests and `node tools/catalog.mjs` on pushes and pull requests.

## Use the messages in an app

1. Pin a reviewed commit. Bundle the source, context and translations from
   that revision at build time for offline use.
2. Look up each ID in its own catalog. Apply the declared UK fallback and
   keep explicit UK entries even when they match US English.
3. Import sitewide messages where the English source matches the app.
   Keep app overrides until you resolve wording differences.
4. Format values and choose plural forms in the app. Insert values as text,
   preserve protected slots and treat `Safe{Wallet}` as a literal name.
   Test keyboard navigation, accessible names, announcements and wrapping.

Submit wording changes here, then update the app’s pin and regenerate its copy.

## License and attribution

The software and all message catalogs, including translations, use
[Apache-2.0](LICENSE). See [NOTICE](NOTICE) for source credits and adaptations.
The [glossary](glossary/README.md) dedicates eligible original definitions
and editorial guidance under CC0 1.0. Trademarks and third-party rights
remain with their owners.
