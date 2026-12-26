# Crypto glossary

The glossary explains 15,000 concepts in 75 languages and regional
variants. Start with a [topic](TOPICS.md) to explore a subject or use
the [protocol index](PROTOCOLS.md) to find entries about a particular
network, project or standard.

**This is an early beta.** AI helped draft and review the entries.
Errors remain, and protocols change. Check the current documentation
for the protocol before relying on an explanation. The examples
illustrate how a concept works. They carry no recommendation to transact.

## Inside an entry

Each entry gives a definition, an example and a short explanation of
how the concept differs from a related one. Here is the entry for an
Ethereum Name Service resolver.

### [resolver (ENS)](entries/g00001/en-US.json#L125)

**Definition**

A contract that answers requests for records associated with an ENS name,
such as a cryptocurrency address or a text record.

**Example**

A wallet asks the resolver for the Ethereum address associated with alice.eth.

**How it differs from the registry**

The registry records which resolver to consult for a name. The resolver
supplies the requested data.

The ID for this concept is `g00124` in every language. Compare the
entry in [Arabic](entries/g00001/ar.json#L125),
[German](entries/g00001/de-DE.json#L125),
[Japanese](entries/g00001/ja-JP.json#L125) or
[Brazilian Portuguese](entries/g00001/pt-BR.json#L125).

## Find a term

Choose a code from the [language directory](../../LANGUAGES.md).
From the repository root, run the search tool with Node.js 22 or later.
You can use it offline without installing packages or setting up an account.

```sh
node tools/reference.mjs --locales
node tools/reference.mjs de-DE wallet
node tools/reference.mjs ja-JP g00124
node tools/reference.mjs pt-BR wallets
```

The first command lists the available languages. The next three search
for a word in German or English, open the Japanese entry for `g00124`
and look up the `wallets` topic in Brazilian Portuguese.

The tool prints one JSON object per line. It matches a complete ID,
a topic code or part of a term in English or the chosen language.
An unsupported language code returns an error.

For a complete topic review, use the exact-topic selector rather than
generic search, which can also find matching words from other topics.

```sh
node tools/reference-topic.mjs pt-BR wallets
node tools/reference-topic.mjs pt-BR wallets --count
```

The first command prints only records assigned to that topic. The second
prints the selected locale, topic and count as JSON; compare the count
with the [topic directory](TOPICS.md).

## Read the files in an application

The files are organized by concept ID. The 60 directories in
[entries](entries/) each hold 250 concepts. A directory contains one
file per language and an index that assigns each concept to one topic.
Entries about the same network can appear in many directories.

Pin a revision so the entries and their indexes stay together.
The [manifest](manifest.json) lists the format version, source language,
supported languages, concept count and number of entries per directory.

1. Find the directory for the concept ID. Each directory takes its name from the first ID it contains. For example, `g00124` belongs to `entries/g00001/`.
2. Read the topic code for that ID from [index.json](entries/g00001/index.json). Look up the code in [topics.json](topics.json).
3. Read the same ID from the language file in that directory, for example [de-DE.json](entries/g00001/de-DE.json).
4. Display `term`, `definition`, `example` and `distinction` as plain text. Set the language and reading direction for the text and isolate embedded identifiers.

To calculate the directory name, take the numeric part of the ID as
`n` and read `partSize` from the manifest. The first number in the
directory is `1 + Math.floor((n - 1) / partSize) * partSize`. Pad it to
five digits and add `g` at the beginning.

For wording that fits a particular sentence or button, consult the
[application translations](../../INTERFACE.md).

## Review and improve an entry

Read the [review notes](REVIEW.md) for the checks we ran and the errors
they can miss. To [review a concept](../../CONTRIBUTING.md#review-a-concept),
compare the definition with a primary source. Check who signs, pays or
controls the asset in the example. If the English meaning changes,
identify the translations that need another look.

Keep each entry on one line with the same ID, field names and field order.
Preserve the digit groups in each field, including repeated numbers.
You can use the decimal digits customary in the target language.

```sh
node tools/reference.mjs --check
node --test test/reference.test.mjs
```

Include the ID, language code, reason for the change and any relevant
public source in your pull request. Follow the [signoff](../../CONTRIBUTING.md#sign-your-work)
and [contribution terms](../../CONTRIBUTING.md#contribution-terms).
[Report sensitive findings privately](../../SECURITY.md) and leave out
private wallet and account data.

You can also [propose a concept](../../CONTRIBUTING.md#propose-a-concept)
or [add a language](../../CONTRIBUTING.md#add-a-language).

## Reuse

Eligible original US English definitions, examples, distinctions and
editorial guidance are dedicated under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Translations and software use [Apache-2.0](../../LICENSE). Trademarks and
third-party rights remain with their owners.
