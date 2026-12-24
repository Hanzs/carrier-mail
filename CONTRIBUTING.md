# Contributing

The most useful help is a sentence the library does not know yet. You can write in Czech, Slovak, Polish, Hungarian or English.

**The fastest way is [the page](https://hanzs.github.io/carrier-mail/#teach).** Paste the e-mail, mark the words, say what they mean. The page removes numbers and addresses, checks the sentence against all known e-mails and opens GitHub with the finished file. No installation, no programming.

## Never post a real e-mail

A tracking number or a pickup code leads to a real person. Before you share anything, replace:

- the tracking number with an invented one: `Z0000000001`, `A0EXAMPL12`, `CLFOX000000000000001`, `NR0000000001X` or `00000000000001`,
- names, addresses, phone numbers, order numbers and pickup codes.

Send one short sentence, not the whole e-mail. The complete text belongs to the carrier. A test checks the repository for numbers that do not look invented.

## Working on GitHub without installing anything

Make your own copy first: **Fork**, then **Create fork**. Add or edit files in your copy, commit them, and then **Contribute**, **Open pull request**. The button "Fork this repository", which GitHub shows when you edit a file here directly, has been failing since autumn 2026.

## Add a sentence by hand

One sentence is one new file in `sentences/<language>/`. The name of the file is up to you:

```json
{
  "event": "pickup_ready",
  "phrase": "prodloužili dobu uložení",
  "example": "Prodloužili dobu uložení vašeho balíku na výdejním místě.",
  "by": "your-github-name"
}
```

- `event` is one of the [statuses](README.md#result).
- `phrase` is what the library looks for. Case and accents do not matter.
- `example` is an invented sentence with the phrase. It is the test at the same time.
- `by` puts your name on [the page](https://hanzs.github.io/carrier-mail/). You can leave it out. `carrier` is an optional note about who writes it.

`npm test` checks it, and GitHub does the same in your pull request.

| You write | It finds |
| --- | --- |
| `ready for pickup` | These words next to each other |
| `doručen~` | doručen, doručena, doručeno, doručeny, but not the noun doručení |
| `zásilk*` | Any ending |
| `balík\|zásilka` | One of the words |
| `parcel ... delivered` | Up to five words in between |

Prefer longer phrases. "Čeká na vyzvednutí" is safe, "čeká" is not.

The original phrases are in `rules/<language>.json`. Two lists there keep false alarms away: `ignore` for sentences that say nothing about the parcel ("this e-mail was sent automatically") and `conversation` for subjects of messages written by people.

## Add a carrier

1. Copy a file in `carriers/`, for example `gls.json`.
2. Fill in the name, countries, aliases and sender domains.
3. Add a number format only when you can say where it comes from, in `source`. Set `distinctive` to `true` only when the shape cannot be mistaken for an order number or a date.
4. Add `by` with your GitHub name if you want a stamp for it.
5. Add two invented e-mails to a file in `fixtures/`. If you do not know how, send the carrier alone and we will add them together.

## Correct a translation

The texts of the page are in `site/lang/<language>.json`. The Slovak, Polish and Hungarian ones were written with AI and no native speaker has read them yet, so corrections are very welcome. Writing them into an issue is enough.

## What happens next

A pull request with one sentence is perfect. It is read by a person, usually within a few days, and the sentence is on the page a minute after it is merged.

## Development

Node.js 22.18 or newer. There are no runtime dependencies, please keep it that way.

```sh
npm install
npm test
npm run typecheck
npm run build && npm run check:bundle
npm run site   # the page, in _site/
```

If you used AI for a change, say so in the pull request and check the result yourself. The phrases must be ones that carriers really use.
