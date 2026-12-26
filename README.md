# 6529 Translate

**6529 Translate is both the shared translation resource for the 6529
ecosystem and an open-source multilingual reference for the wider crypto
community.**

[6529.io](https://6529.io) uses it today. We plan to use it in every
application across the 6529 ecosystem.

If you’re adding a language to your app or writing a guide for your
community, you can start with work we’ve already done. The reference
covers 15,000 concepts in 75 languages and regional variants. You can
reuse a single explanation, compare terminology across languages or
adapt the interface translations for your own app.

- **General crypto concepts** such as wallets, transaction fees and digital signatures.
- **Protocol-specific concepts** such as Lightning payment channels, Ethereum gas fees and ENS resolvers.
- **Common interface language** such as “Save”, “Upload” and “Try again”, along with warnings, confirmations and screen reader announcements.
- **6529 application language** such as instructions for creating a Wave, submitting a Drop or voting on submissions to The Memes.

Curious how a term from your protocol reads in another language?
[Find your protocol](glossary/reference/PROTOCOLS.md) and
[choose a language](LANGUAGES.md). If you have a clearer way to explain
it, [share your wording](CONTRIBUTING.md#review-a-concept) so others can
use it too.

> **6529 Translate is still in early beta.** We use AI to translate at scale,
> and community members contribute translations and corrections.
>
> There are errors in the definitions and translations. Please double-check
> important details against the original sources, especially before signing
> a message, granting permissions or sending funds.
>
> Even in the best of circumstances, many crypto concepts are hard to
> translate. The same word can mean different things depending on the context.
>
> Take the word “pool.” In a mining pool, miners combine their computing
> power and share the rewards. In a liquidity pool, people supply tokens
> that others can trade.
>
> 6529 Translate is a work in progress. We believe it’s already a useful
> tool for the field.
>
> Over the next year or two, we expect increasingly capable swarms of AI
> agents and community contributions to improve the accuracy and reach
> of these translations.
>
> **All are welcome to contribute and adapt this work to their own needs.**

## Crypto glossary

[Search the dictionary](https://translate.6529.io/) in English or in your
own language. You can [compare two translations](https://translate.6529.io/term/g00124?lang=es-ES&compare=en-US)
and copy a suggested correction from the same page. You can also
[read the documentation in your language](https://translate.6529.io/docs).

[Run a copy of the site](hosting/README.md) or
[choose a review task for an agent](AGENT-GUIDE.md#find-a-dictionary-task).

The [glossary](glossary/reference/README.md) covers 15,000 concepts in
75 languages and regional variants. Each entry defines a term, gives an
example of its use and explains how it differs from a related concept.

You can browse the glossary by [topic](glossary/reference/TOPICS.md) or
[protocol](glossary/reference/PROTOCOLS.md). The 55 topics range from
wallets and payments to digital art and governance. The protocol index
groups entries by network, project or standard.

Each concept has the same ID in every language. You can use that ID to
compare translations or to display a definition in the language a reader
chooses. The [reference guide](glossary/reference/README.md#find-a-term)
explains how to search the glossary and read the files in your application.

## Application translations

The [translation catalogs](INTERFACE.md) contain the text people see and
hear on 6529.io. They include menu items, button labels, instructions,
warnings and screen reader announcements.

The [language directory](LANGUAGES.md) links to all four catalogs in
75 languages and regional variants.

To reuse a message in your application, check the
[screen notes](INTERFACE.md#find-the-right-message) to see how 6529.io
uses it. Then look up the same message ID in the files for the languages
you support.

## Contributing

We welcome corrections to individual words as well as contributions
covering a whole language or protocol. If you spot an error, tell us
which entry you read, what you understood it to mean and how you would
phrase it.

The [contribution guide](CONTRIBUTING.md) explains how to suggest a
correction, propose a new concept or add a language. For larger projects,
check the [open issues](https://github.com/6529-Collections/6529-translate/issues)
to see who else is working on the subject. The [agent guide](AGENT-GUIDE.md)
includes instructions you can give an AI agent to review translations.

## Compare parallel translation proposals

Compare parallel translation-only pull requests by message ID before attempting
a merge. Fetch the common base and the proposal commits locally, then run:

```sh
node tools/overlap.mjs sitewide BASE HEAD_A HEAD_B --json
```

The [overlap report](tools/overlap.mjs) separates identical edits from
conflicting edits to the same locale and ID, without printing message text.
It refuses changes to the selected catalog's source, context or manifest.
It does not merge, check text-level Git conflicts, validate translations, or
compare other files. Run the catalog checks on the combined result separately.

## License and attribution

The [Apache 2.0 license](LICENSE) covers the software, application
translations and translations of the glossary. See [NOTICE](NOTICE)
for credits.

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) applies
to eligible original US English definitions, examples, distinctions and
editorial guidance in the glossary. The [glossary guide](glossary/README.md#reuse)
lists the terms for other materials. Trademarks and third-party rights
remain with their owners.
