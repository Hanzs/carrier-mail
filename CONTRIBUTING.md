# Contributing

The most useful help is a sentence the library does not know yet. You can write in Czech, Slovak, Polish, Hungarian or English.

## Never post a real e-mail

A tracking number or a pickup code leads to a real person. Before you share anything, replace:

- the tracking number with an invented one: `Z0000000001`, `A0EXAMPL12`, `CLFOX000000000000001`, `NR0000000001X` or `00000000000001`,
- names, addresses, phone numbers, order numbers and pickup codes.

Send one short sentence, not the whole e-mail. The complete text belongs to the carrier. A test checks the repository for numbers that do not look invented.

## Add a phrase

1. Open `rules/<language>.json` and find the event.
2. Add the phrase. Case and accents do not matter.
3. Add an invented e-mail to `fixtures/` with the result you expect.
4. Run `npm test`.

| You write | It finds |
| --- | --- |
| `ready for pickup` | These words next to each other |
| `doručen~` | doručen, doručena, doručeno, doručeny, but not the noun doručení |
| `zásilk*` | Any ending |
| `balík\|zásilka` | One of the words |
| `parcel ... delivered` | Up to five words in between |

Prefer longer phrases. "Čeká na vyzvednutí" is safe, "čeká" is not.

Two lists keep false alarms away: `ignore` for sentences that say nothing about the parcel ("this e-mail was sent automatically") and `conversation` for subjects of messages written by people.

## Add a carrier

1. Copy a file in `carriers/`, for example `gls.json`.
2. Fill in the name, countries, aliases and sender domains.
3. Add a number format only when you can say where it comes from, in `source`. Set `distinctive` to `true` only when the shape cannot be mistaken for an order number or a date.
4. Register the file in `src/data.ts`.
5. Add at least two e-mails to `fixtures/`.

## Development

Node.js 22.18 or newer. There are no runtime dependencies, please keep it that way.

```sh
npm install
npm test
npm run typecheck
npm run build && npm run check:bundle
```

If you used AI for a change, say so in the pull request and check the result yourself. The phrases must be ones that carriers really use.
