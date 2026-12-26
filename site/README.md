# The 6529 Translate dictionary

[Look up a term](https://translate.6529.io/) in English or the language
you choose. Select a second language to read two entries side by side.
Copy the link to share that comparison.

The dictionary uses the [glossary](../glossary/reference/README.md).
A term has one permanent address in every language. For example,
[the ENS resolver entry](https://translate.6529.io/term/g00124) and
[the same entry in Japanese and Arabic](https://translate.6529.io/term/g00124?lang=ja-JP&compare=ar)
both use `g00124`.

## How to help

- [Review a set of entries](https://translate.6529.io/review) or pick a term
  you know. Read the [contribution guide](../glossary/reference/CONTRIBUTE.md)
  before you start. A suggested set does not reserve those entries.
- For an error in a definition or example, edit the entry in
  [the glossary](../glossary/reference/entries/).
- For a button, a heading or a topic name on this site, edit the matching
  file in [strings](strings/). US and UK English share the same controls.

A primary source check covers the English definition.
See [how we check entries](../glossary/reference/REVIEW.md)
and [how we handle changes to the English text](../glossary/reference/INTEGRITY.md).

## Prepare a correction

Open an entry in your language. Describe the problem, suggest better
wording and copy the draft. It includes the term, language, link and
release. Copying a draft keeps it on your device. It does not send
anything. Keep private information out of the draft. For a sensitive
finding, follow the [security policy](../SECURITY.md).

## Read the documentation

[About](https://translate.6529.io/about) shows the project README.
[Documentation](https://translate.6529.io/docs) includes the guides in
all 75 languages. The site uses the English Markdown files and the
translations in [manual](manual/). If a paragraph changes, the site
shows the English original until the translation is updated.
The [license page](https://translate.6529.io/license) preserves the
original English license texts.

Agents can use the [data index](https://translate.6529.io/agents.json)
and the [contribution guide](../AGENT-GUIDE.md#find-a-dictionary-task).

## Build the site

Use Node.js 22 and Git. Run these commands from the repository root.

```sh
node --test
node tools/catalog.mjs
node tools/reference.mjs --check
node tools/reference-integrity.mjs --check
node tools/reviews.mjs --check
node tools/dictionary.mjs --sample
```

The sample in `dist/sample` contains a subset of entries for testing.
Its search index uses English names outside that subset. Never publish it.

For a full build, use a clean checkout of the release commit and run
`node tools/dictionary.mjs`. The output goes in `dist/<commit>`.
The build reads committed data and needs no API keys or paid services.

## Publish a release

Follow the [AWS hosting guide](../hosting/README.md) to run your own copy
with CDK or use a static host with the routing rules below.

Serve the static files over HTTPS. Keep assets under `/assets/<commit>/`
and keep earlier assets available for readers who still have a page open.
Serve `index.html` at the root and map paths such as `/term/g00124` to
the corresponding HTML file. Return `404.html` with status 404 for unknown
paths. Serve JavaScript modules with the JavaScript content type.

Check the release on a preview host before changing the public address.
Verify the commit in `/version.json`, compare languages, use search with a
keyboard and check the correction links. If a release fails, select the
previous complete release and check the public version again.

English entries are available as HTML. Search, other languages and
comparisons need JavaScript. The language preference stays in the browser.
Anyone can read the dictionary without a GitHub account. GitHub handles
proposed edits and issues.

The logo and Montserrat font come from the
[6529.io frontend](https://github.com/6529-Collections/6529seize-frontend/tree/7eae0672d378471b7f05b08f05c6a19081acbf80).
The logo uses a white fill. The [font license](OFL.txt) travels with the site.
Use your own branding for an independent project.
