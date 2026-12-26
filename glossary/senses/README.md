# Meanings in context

On 6529.io, “drop” can mean a post in a Wave, the release of an NFT
or the action of dropping a file into an upload area. It can also be
part of a name, as in Drop Forge.

This [Brazilian Portuguese pilot](pt-BR.json) records each meaning
separately. It explains which word fits each use and gives the IDs of
messages where that meaning appears.

For product names, see [6529 product terms](../terms.json). For a
definition you can compare across languages, see the [crypto glossary](../reference/README.md).
The pilot uses application message IDs. It leaves the product terms,
catalogs and existing tools in place.

## Look up a word

From the repository root, use Node.js 22 or later.

```sh
node tools/glossary-senses.mjs
node tools/glossary-senses.mjs pt-BR drop
node tools/glossary-senses.mjs pt-BR waves.submissionButtonLabel.defaultDrop
```

The first command shows all entries. You can narrow the results by word,
meaning ID or message ID. Each run checks the file and reads the current
message text from the catalogs.

A single message can use more than one term. For example,
`waves.mobile.profileFeed.subtitle` reads “Featured drops from profile
waves”. Looking up that ID returns both Wave and Wave Drop in file order.

## What a first-time reader sees

These are estimates of how a new reader might interpret the words.
We drafted them with AI and compared them with the catalog messages
and available screen notes. We haven’t tested them with readers or in
the app. A Brazilian Portuguese speaker should review them before use.

| Sense | In pt-BR | Likely first reading | What it is | Verdict |
| --- | --- | --- | --- | --- |
| Wave | Wave | A sea wave, sound or trend | A community space | Keep the name and explain it once |
| Wave Drop | postagem, postar | Sharing a post | Sharing a post in a Wave | Translation is clearer |
| Dropping a file | soltar | Letting go of a file here | Adding a file to an upload area | Translation is clearer |
| NFT release | Drop | A launch, for those who know the word | A card or collection release | Keep, with a card or date nearby |
| Drop Forge | Drop Forge | A named place, purpose unknown | The tool for preparing and launching cards | Keep the full name |
| To mint | emitir, emissão | Issuing something, perhaps a document | Issuing a token on-chain | Translation is clearer. Name the token nearby |

The `firstTimeReader` field gives the full comparison for each control.

## Format

Each language has one `<locale>.json` file. Each entry describes one
meaning and the messages that use it.

| Field | Purpose |
| --- | --- |
| `id`, `label`, `meaning` | Name and define one sense. Each must be unique in the file. |
| `glossaryTerm` | The related key in `terms.json`, or `null`. |
| `sourceForms`, `targetForms` | Words to look up in English and in the target language. |
| `decision` | `keep` for English forms or `translate` for local ones. |
| `guidance`, `contrastWith` | How to write it, and the senses it is confused with. |
| `catalogIds` | Representative messages, written as `catalog/message.id`. Senses may share a message, but each sense lists it once, either here or in one exception. |
| `example` | An original fictional sentence in both languages. |
| `exceptions` | Rules for messages that look like this sense but need other wording or care. |
| `firstTimeReader` | A `control`, its likely `reading`, its `actual` effect and a `recommendation`. |

## Add a language

Use the same structure and make the wording decisions for that language.
For instance, the choice of *postagem* applies to Brazilian Portuguese.
Run the lookup tool with the new language code, then run `node --test`.

The tool checks the file structure and looks up each message ID in both
languages. If a message changes its ID or disappears, update the reference.
A reviewer still needs to check that the message uses the intended meaning.

### UK English

The tool reads `inherits` or the `inherited` status from each catalog’s
`manifest.json`. Only UK English uses this fallback today.

For example, `navigation.waves.discover` has no UK entry. The tool
shows *Discover Waves (inherited from en-US)*. In code, `lookupMessage`
returns `en-US` in `inheritedFrom` for that message and `null` when
a language supplies its own wording. A missing ID without a valid
fallback produces an error.

Matching entries in full-copy inherited catalogs are marked as inherited;
sparse overrides stay explicit even when they match US English.

## License

The original definitions, examples and editorial guidance in this directory
are dedicated under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
This dedication only covers contributions whose authors can grant it.
Trademarks and third-party rights remain with their owners.
The software and all message catalogs, including catalog text printed by the
tool, use [Apache-2.0](../../LICENSE).
