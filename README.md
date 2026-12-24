# carrier-mail

Reads parcel e-mails from Central European carriers and tells you what happened: the status, tracking number, pickup code, deadline and pickup point.

- **Five languages:** Czech, Slovak, Polish, Hungarian and English.
- **No AI and no network.** The same e-mail always gives the same answer, and its content never leaves your computer.
- **Every value comes with evidence,** the exact line it was read from.
- **It says when it is not sure.** Two different pickup codes give no code and a warning, not a guess.

**[Try it in your browser](https://hanzs.github.io/carrier-mail/)**. What you paste stays in the browser tab. · [Česky](docs/README.cs.md)

## Your carrier writes something else?

Then teach it. Open [the same page](https://hanzs.github.io/carrier-mail/#teach), paste the e-mail, mark the words that say what happened and send them. You do not need to program. The page removes numbers and addresses, checks that nothing else breaks and prepares the file for GitHub.

Everyone who adds a sentence gets a stamp with their name:

[![Stamps of the people who added a sentence](https://hanzs.github.io/carrier-mail/stamps.svg)](https://hanzs.github.io/carrier-mail/#teach)

## Example

```js
import { parseShipmentEmail } from "carrier-mail";

const result = parseShipmentEmail({
  from: "Packeta <info@packeta.com>",
  subject: "Zásilka je připravena k vyzvednutí",
  text: `Vaše zásilka Z 123 4567 890 dorazila do Z-BOXu.
Kód pro vyzvednutí: 482 913
Vyzvedněte ji nejpozději do 2. 1. 18:00.
Pokud si ji nevyzvednete, vrátíme ji odesílateli.`,
  receivedAt: "2026-12-24T09:00:00Z",
});

result.event;                     // "pickup_ready"
result.confidence;                // "high"
result.carrier.id;                // "packeta"
result.trackingNumbers[0].value;  // "Z1234567890"
result.pickupCode.value;          // "482 913"
result.pickupDeadline.date;       // "2027-01-02"
result.needsReview;               // false
```

The last sentence says what would happen, not what has happened, so it does not count as a return.

## Install

The package is not on npm yet. From a clone:

```sh
npm install
npm run build
```

### Make.com, n8n and Google Apps Script

`dist/carrier-mail.js` is one plain file for places without npm. Paste it into a Code module and call `CarrierMail.parseShipmentEmail(…)`. You can also download it from the [latest release](https://github.com/Hanzs/carrier-mail/releases/latest).

For n8n there is a [ready workflow](https://hanzs.github.io/carrier-mail/n8n-workflow.json). It watches a mailbox and sends the pickup code, deadline and place to Telegram, and tells you about parcels that go back. Import it, press Execute to try it with invented e-mails, then add your mailbox. A test runs it in a real n8n after every change of the code.

## Your own phrases

A shop with its own wording does not have to wait for anyone:

```js
parseShipmentEmail(email, {
  sentences: [{ language: "en", event: "pickup_ready", phrase: "parcel ... at our counter" }],
});
```

`sentencesOf(email)` returns the sentences of an e-mail, which helps to find the one that is not known.

## Result

| Field | Meaning |
| --- | --- |
| `event` | One of the statuses below, or `unknown` |
| `confidence` | `high`: in the subject or in two places · `medium`: in one sentence · `low`: the e-mail contradicts itself · `none` |
| `trackingNumbers` | Number, carrier and whether it was found by its shape or after a label. Known order and invoice numbers are left out |
| `pickupCode` | `null` when there is none, or more than one |
| `pickupDeadline` | The text as written, plus an ISO date when it is certain. "Today" and "tomorrow" count from `receivedAt` |
| `pickupPoint` | Text after a label such as "Výdejní místo:" |
| `needsReview`, `warnings` | A person should look before anything is sent to a customer |
| `evidence` | Sentences the status was read from |

Statuses: `label_created`, `in_transit`, `redirected`, `delivery_estimate`, `out_for_delivery`, `pickup_ready`, `pickup_reminder`, `delivered`, `picked_up`, `delivery_failed`, `returned`, `damaged_or_lost`, `cancelled`.

## Carriers

| Carrier | Recognised by |
| --- | --- |
| Packeta / Zásilkovna, FOXPOST, One by Allegro | Number, name |
| Česká pošta / Balíkovna | Number, name, sender |
| DPD, PPL, GLS, InPost | Name, sender. Number after a label or in the carrier's own e-mail |
| DHL | Name, sender |

E-mails from other carriers and from shops work too. The carrier is then `null`.

## How well it works

Checked on 24 December 2026 on 149 real e-mails from carriers and Allegro that were not used to write the rules. The status was right in 143 of them (96 %). The missing phrases have been added since.

All of them came from one mailbox, mostly in Czech and Slovak. Expect lower numbers for Polish and Hungarian and for other shops. The e-mails themselves are private and are not in this repository.

## What it does not do

- It does not read messages between people. A reply or a message from a marketplace gives `unknown` with the warning `conversation`, because people quote old statuses there.
- It does not read your mailbox or send anything.
- It does not match the parcel with an order.
- It does not read pictures or PDF attachments.
- Carriers change their wording without notice. An unknown sentence gives `unknown`, so watch for it.

Only the Packeta and the international postal formats are documented. The others come from real e-mails.

## Help wanted

One sentence is one small file, one carrier too. The fastest way is [the page](https://hanzs.github.io/carrier-mail/#teach), everything else is in [CONTRIBUTING.md](CONTRIBUTING.md). These are missing the most:

- Slovenská pošta, Magyar Posta, Poczta Polska and ORLEN Paczka
- Number formats of DHL
- More Polish and Hungarian sentences from DPD, GLS and PPL
- Any sentence from your own carrier that gives `unknown`

## Disclaimer

An independent project, not connected with any of the carriers. Their names only say whose e-mails it reads.

MIT licence
