# Application translations

The four catalogs contain the text people see and hear on 6529.io.
You can reuse a single message, adapt a group of instructions or use
the catalogs as a starting point for your own application.

## Find the right message

Choose the screen where the message appears. The screen notes explain
what the reader is doing and what each message means.

| Catalog | What to look for | Context | Review record |
| --- | --- | --- | --- |
| [Sitewide](catalogs/sitewide/) | Navigation, profiles, Waves, wallet actions and other screens | [Screen notes](catalogs/sitewide/context.json) | [Manifest](catalogs/sitewide/manifest.json) |
| [Header search](catalogs/header-search/) | Search controls, result categories and spoken result counts | [Screen notes](catalogs/header-search/context.json) | [Manifest](catalogs/header-search/manifest.json) |
| [Artwork sharing](catalogs/artwork-share/) | Image preparation, captions, credits and saving to a device | [Screen notes](catalogs/artwork-share/context.json) | [Manifest](catalogs/artwork-share/manifest.json) |
| [Page sharing](catalogs/page-share/) | Links, QR codes and private device setup | [Screen notes](catalogs/page-share/context.json) | [Manifest](catalogs/page-share/manifest.json) |

Each catalog has a US English source file and a file for each translation.
Use the message ID in the screen notes (`context.json`) to find the
same message in the [languages you need](LANGUAGES.md). The manifest
records the review status for each language.

Check the [product terms](glossary/terms.json) for names such as Wave
and Drop. To [correct a message](CONTRIBUTING.md#propose-a-correction),
edit the translation in the catalog where the app uses it.

## Example from search

A screen reader announces the result count and the words someone
searched for. The app supplies both values. Translators decide where
they belong in the sentence.

| Language | Message for one result |
| --- | --- |
| [US English](catalogs/header-search/en-US.json) | `{count} result for "{query}"` |
| [Japanese](catalogs/header-search/ja-JP.json) | `「{query}」の結果{count}件` |

The [Spanish example](CONTRIBUTING.md#example-from-search) shows how
to translate both the singular and plural forms.

## Use the messages in an app

1. Pin a reviewed commit. Bundle the source, screen notes and translations from that revision at build time so they work offline.
2. Look up each ID within its catalog. Follow the [UK English fallback rules](CONTRIBUTING.md#uk-english) and keep explicit UK entries even when they match US English.
3. Import a sitewide message where its English source matches the app. Keep any local wording until you resolve differences.
4. Choose the plural form and format the values in the app. Insert values as text. Preserve protected placeholders and treat `Safe{Wallet}` as a literal name.
5. Check keyboard navigation, accessible names, screen reader announcements and line wrapping in the app.

When you change a translation, submit the correction here first. Then
update the revision your app uses and regenerate its copy.

## Coverage and review

Community contributors, DeepSeek and Codex helped draft and check the
messages. To see message counts, US English fallback and [review status](CONTRIBUTING.md#how-review-works)
by language, run the [status tool](tools/status.mjs) from the repository
root with Node.js 22 or later.

```sh
node tools/status.mjs
```

Each application chooses which revision and languages to release.
A correction here may take time to appear on screen.
