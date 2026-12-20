# 6529 Translate

Help people find art, join a Wave and understand what their wallet is asking
them to sign. This repository holds the words people see and hear in 6529
apps, from button labels to screen reader announcements.

**[Choose your language](#choose-your-language)** ·
[Suggest a correction](CONTRIBUTING.md) ·
[Read the translation brief](BRIEF.md) ·
[Check coverage and review status](#coverage-and-review)

## Choose your language

Each link opens a message file. For a first contribution, try **Search**.
The [search notes](catalogs/header-search/context.json) explain where each
kind of message appears. You can suggest a change to a single line on GitHub.

| Language | Locale | Across the app | Search | Share artwork | Share a page |
| --- | --- | --- | --- | --- | --- |
| 🇺🇸 English (US) | `en-US` | [App](catalogs/sitewide/en-US.json) | [Search](catalogs/header-search/en-US.json) | [Artwork](catalogs/artwork-share/en-US.json) | [Page](catalogs/page-share/en-US.json) |
| 🇬🇧 English (UK) | `en-GB` | [App](catalogs/sitewide/en-GB.json) | [Search](catalogs/header-search/en-GB.json) | [Artwork](catalogs/artwork-share/en-GB.json) | [Page](catalogs/page-share/en-GB.json) |
| 🇧🇷 Português (Brasil) | `pt-BR` | [App](catalogs/sitewide/pt-BR.json) | [Search](catalogs/header-search/pt-BR.json) | [Artwork](catalogs/artwork-share/pt-BR.json) | [Page](catalogs/page-share/pt-BR.json) |
| 🇪🇸 Español (España) | `es-ES` | [App](catalogs/sitewide/es-ES.json) | [Search](catalogs/header-search/es-ES.json) | [Artwork](catalogs/artwork-share/es-ES.json) | [Page](catalogs/page-share/es-ES.json) |
| 🇫🇷 Français (France) | `fr-FR` | [App](catalogs/sitewide/fr-FR.json) | [Search](catalogs/header-search/fr-FR.json) | [Artwork](catalogs/artwork-share/fr-FR.json) | [Page](catalogs/page-share/fr-FR.json) |
| 🇩🇪 Deutsch (Deutschland) | `de-DE` | [App](catalogs/sitewide/de-DE.json) | [Search](catalogs/header-search/de-DE.json) | [Artwork](catalogs/artwork-share/de-DE.json) | [Page](catalogs/page-share/de-DE.json) |
| 🇹🇷 Türkçe (Türkiye) | `tr-TR` | [App](catalogs/sitewide/tr-TR.json) | [Search](catalogs/header-search/tr-TR.json) | [Artwork](catalogs/artwork-share/tr-TR.json) | [Page](catalogs/page-share/tr-TR.json) |
| 🇷🇺 Русский (Россия) | `ru-RU` | [App](catalogs/sitewide/ru-RU.json) | [Search](catalogs/header-search/ru-RU.json) | [Artwork](catalogs/artwork-share/ru-RU.json) | [Page](catalogs/page-share/ru-RU.json) |
| 🇯🇵 日本語 | `ja-JP` | [App](catalogs/sitewide/ja-JP.json) | [Search](catalogs/header-search/ja-JP.json) | [Artwork](catalogs/artwork-share/ja-JP.json) | [Page](catalogs/page-share/ja-JP.json) |
| 🇰🇷 한국어 | `ko-KR` | [App](catalogs/sitewide/ko-KR.json) | [Search](catalogs/header-search/ko-KR.json) | [Artwork](catalogs/artwork-share/ko-KR.json) | [Page](catalogs/page-share/ko-KR.json) |
| 🇨🇳 简体中文 | `zh-Hans` | [App](catalogs/sitewide/zh-Hans.json) | [Search](catalogs/header-search/zh-Hans.json) | [Artwork](catalogs/artwork-share/zh-Hans.json) | [Page](catalogs/page-share/zh-Hans.json) |
| 🇹🇼 繁體中文 | `zh-Hant` | [App](catalogs/sitewide/zh-Hant.json) | [Search](catalogs/header-search/zh-Hant.json) | [Artwork](catalogs/artwork-share/zh-Hant.json) | [Page](catalogs/page-share/zh-Hant.json) |

The locale code identifies the file. The Chinese codes distinguish scripts.
US English supplies the source text. UK English can inherit US wording
[according to the catalog](CONTRIBUTING.md#uk-english).

## Find the right message

| Catalog | What belongs here | Context | Review record |
| --- | --- | --- | --- |
| [Sitewide](catalogs/sitewide/) | Navigation, profiles, Waves, wallet actions and other screens | [Screen notes](catalogs/sitewide/context.json) | [Manifest](catalogs/sitewide/manifest.json) |
| [Header search](catalogs/header-search/) | Search controls, result categories and spoken result counts | [Screen notes](catalogs/header-search/context.json) | [Manifest](catalogs/header-search/manifest.json) |
| [Artwork sharing](catalogs/artwork-share/) | Image preparation, captions, credits and saving to a device | [Screen notes](catalogs/artwork-share/context.json) | [Manifest](catalogs/artwork-share/manifest.json) |
| [Page sharing](catalogs/page-share/) | Links, QR codes and private device setup | [Screen notes](catalogs/page-share/context.json) | [Manifest](catalogs/page-share/manifest.json) |

Look up the wording in the US file, then find the same message ID in your
language. Read the sentence with sample values. For example, the Spanish
search announcement for a fictional query changes from `1 resultado para "luna"`
to `2 resultados para "luna"`. The [contributor guide](CONTRIBUTING.md)
walks through the matching entries and how to propose a fix.

## Coverage and review

With Node.js 22 or later, run these commands from the repository root.
There are no dependencies to install.

```sh
node tools/status.mjs
node --test
```

The [status report](tools/status.mjs) validates the catalogs and prints the
number of entries in each language file, the source total, how many entries
inherit US English and the review status. Run `node tools/catalog.mjs` for the
underlying checks. [GitHub Actions](.github/workflows/catalog.yml) runs the
tests and catalog checks on pushes and pull requests.

**Coverage** tells you whether a message has an entry. **Review** tells you
which revision someone checked. The catalogs combine existing app wording,
AI-assisted translations and community contributions. DeepSeek and Codex
helped draft and check copy. A full file can still contain awkward wording.
Use the [review guide](CONTRIBUTING.md#how-review-works) to interpret the
statuses or suggest a correction.

## Use the messages in an app

1. Pin a reviewed commit. Copy the source, context and target files from that
   same revision at build time. The app can then work offline.
2. Resolve messages by stable ID in the catalog that owns them. Load the
   selected locale and apply the declared UK fallback. Preserve explicit UK
   entries even when they match US English.
3. When migrating sitewide copy, compare the app’s English message with the
   source. Import exact matches. Give existing app overrides priority and
   resolve wording differences before removing them.
4. Format values and choose plural forms in the app. Insert values as text,
   preserve protected slots and treat `Safe{Wallet}` as a literal name.
   Test keyboard navigation, accessible names, announcements and wrapping
   in the actual controls.

Submit wording changes here, then update the app’s pin and regenerate its
copy. Each app chooses when to adopt a revision.

## License and attribution

The software and all message catalogs, including translations, use
[Apache-2.0](LICENSE). See [NOTICE](NOTICE) for source credits and adaptations.
The [glossary](glossary/README.md) dedicates eligible original definitions
and editorial guidance under CC0 1.0. Trademarks and third-party rights
remain with their owners.
