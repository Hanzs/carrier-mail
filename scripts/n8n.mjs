// Builds a workflow that can be imported into n8n. It contains the whole library, so nothing has to be installed.
import { readFileSync, writeFileSync } from "node:fs";

const library = readFileSync("dist/carrier-mail.js", "utf8");
let count = 0;
const id = () => `a1f0c2b4-0000-4000-8000-${String(++count).padStart(12, "0")}`;
const node = (name, type, typeVersion, position, parameters, more = {}) => ({ id: id(), name, type: `n8n-nodes-base.${type}`, typeVersion, position, parameters, ...more });
const note = (name, position, width, height, color, content) => node(name, "stickyNote", 1, position, { content, width, height, color });

const example = `// Invented e-mails, so you can see the workflow work before you connect a mailbox.
return [
  { json: { from: "Packeta <info@packeta.com>", subject: "Zásilka je připravena k vyzvednutí", text: "Vaše zásilka Z 123 4567 890 dorazila do Z-BOXu.\\nKód pro vyzvednutí: 482 913\\nVyzvedněte ji nejpozději do 2. 1. 18:00.", date: "2026-12-24T09:00:00Z" } },
  { json: { from: "InPost <info@inpost.pl>", subject: "Upłynął termin odbioru paczki", text: "Paczka nie została odebrana, dlatego wraca do nadawcy.", date: "2026-12-24T09:00:00Z" } },
  { json: { from: "GLS <info@gls-hungary.com>", subject: "Csomagod úton van", text: "A csomagodat átadtuk a futárnak.", date: "2026-12-24T09:00:00Z" } },
  { json: { from: "DPD <info@dpd.cz>", subject: "Novinka o vašem balíku", text: "Váš balík se zahřívá u kamen.", date: "2026-12-24T09:00:00Z" } },
  { json: { from: "Friend <friend@example.com>", subject: "Lunch?", text: "Are you free on Friday?", date: "2026-12-24T09:00:00Z" } },
];`;

const read = `${library}
// Field names of the IMAP trigger, the Gmail trigger and plain JSON.
const textOf = (value) => (value && typeof value === "object" ? value.text : value);
const ROUTES = { pickup_ready: "pickup", pickup_reminder: "pickup", delivery_failed: "problem", returned: "problem", damaged_or_lost: "problem" };

return $input.all().map((item, index) => {
  const mail = item.json;
  const parcel = CarrierMail.parseShipmentEmail({
    from: textOf(mail.from ?? mail.From),
    subject: mail.subject ?? mail.Subject,
    html: mail.textHtml ?? mail.html,
    text: mail.textPlain ?? mail.text,
    receivedAt: mail.date ?? mail.Date,
  });
  let route = parcel.needsReview ? "problem" : ROUTES[parcel.event] ?? "nothing";
  // Other mail in the mailbox is unknown too. Only a known carrier or a tracking number means a parcel e-mail.
  if (parcel.event === "unknown" && !parcel.warnings.includes("conversation") && (parcel.carrier || parcel.trackingNumbers.length)) route = "unknown";
  const missing = "not in the e-mail";
  const deadline = parcel.pickupDeadline;
  return {
    json: {
      route,
      event: parcel.event,
      carrier: parcel.carrier ? parcel.carrier.name : "Parcel",
      number: parcel.trackingNumbers.map((n) => n.value).join(", ") || missing,
      code: parcel.pickupCode ? parcel.pickupCode.value : missing,
      until: deadline ? [deadline.date ?? deadline.text, deadline.time].filter(Boolean).join(" ") : missing,
      place: parcel.pickupPoint ? parcel.pickupPoint.value : missing,
      subject: mail.subject ?? mail.Subject ?? "",
      parcel,
    },
    pairedItem: index,
  };
});`;

const rule = (route, output) => ({
  conditions: {
    options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
    combinator: "and",
    conditions: [{ id: id(), leftValue: "={{ $json.route }}", rightValue: route, operator: { type: "string", operation: "equals" } }],
  },
  renameOutput: true,
  outputKey: output,
});
const message = (text) => ({ assignments: { assignments: [{ id: id(), name: "message", type: "string", value: `=${text}` }] }, options: {} });

const overview = `### How it works
This workflow watches a mailbox for parcel e-mails and tells you what needs doing. It reads Czech, Slovak, Polish, Hungarian and English e-mails from Packeta, DPD, GLS, PPL, InPost, FOXPOST, Česká pošta, One by Allegro and DHL, and most shops.

1. A new e-mail arrives, or you try the invented examples.
2. A Code node reads the status, pickup code, deadline and place. It uses fixed rules, no AI, so the same e-mail always gives the same result and nothing leaves n8n.
3. Parcels ready for pickup and parcels in trouble go to Telegram. The others stay quiet.

### Setup
- Press **Execute workflow** to try it with the examples.
- **New e-mail arrives:** add your IMAP credential, or swap the node for the Gmail trigger.
- **Send to Telegram:** add your bot credential and chat ID, then enable the node. Any other messenger works too, use the field \`message\`.
- Activate the workflow.

### Customization
- Change the texts in the three message nodes.
- A sentence it does not know goes to the last branch. You can teach it on https://hanzs.github.io/carrier-mail/#teach without programming.

It does not read pictures or PDF attachments. Two different codes in one e-mail give no code, and the e-mail goes to the problem branch.`;

const workflow = {
  id: "carrierMailDemo1",
  name: "Get parcel pickup codes and delivery problems from carrier e-mails in Telegram",
  nodes: [
    note("Overview", [-560, -140], 480, 860, 1, overview),
    note("Section: e-mails", [-40, -140], 460, 560, 7, "## 1. Get the e-mails\nThe examples are invented and only for trying it out."),
    note("Section: reading", [440, -140], 460, 560, 7, "## 2. Read and sort them\nThe whole open-source library [carrier-mail](https://github.com/Hanzs/carrier-mail) is inside the Code node."),
    note("Section: messages", [920, -140], 500, 720, 7, "## 3. Tell me\nOnly what needs doing. A parcel on its way sends nothing."),
    node("Try with examples", "manualTrigger", 1, [0, 40], {}),
    node("Example e-mails", "code", 2, [220, 40], { jsCode: example }),
    node("New e-mail arrives", "emailReadImap", 2, [220, 240], { options: {} }),
    node("Read parcel e-mail", "code", 2, [480, 140], { jsCode: read }),
    node("What needs doing?", "switch", 3.2, [700, 120], {
      rules: { values: [rule("pickup", "Ready for pickup"), rule("problem", "Problem"), rule("unknown", "Unknown sentence")] },
      options: {},
    }),
    node("Write pickup message", "set", 3.4, [960, 0], message("{{ $json.carrier }}: ready for pickup\nCode: {{ $json.code }}\nUntil: {{ $json.until }}\nWhere: {{ $json.place }}\nParcel: {{ $json.number }}")),
    node("Write problem message", "set", 3.4, [960, 180], message("{{ $json.carrier }}: look at this one ({{ $json.event }})\n{{ $json.subject }}\nParcel: {{ $json.number }}")),
    node("Write unknown message", "set", 3.4, [960, 360], message("{{ $json.carrier }}: I do not know this e-mail yet\n{{ $json.subject }}\nTeach me: https://hanzs.github.io/carrier-mail/#teach")),
    node("Send to Telegram", "telegram", 1.2, [1220, 180], { chatId: "YOUR_CHAT_ID", text: "={{ $json.message }}", additionalFields: { appendAttribution: false } }, { disabled: true }),
  ],
  connections: {
    "Try with examples": { main: [[{ node: "Example e-mails", type: "main", index: 0 }]] },
    "Example e-mails": { main: [[{ node: "Read parcel e-mail", type: "main", index: 0 }]] },
    "New e-mail arrives": { main: [[{ node: "Read parcel e-mail", type: "main", index: 0 }]] },
    "Read parcel e-mail": { main: [[{ node: "What needs doing?", type: "main", index: 0 }]] },
    "What needs doing?": { main: ["Write pickup message", "Write problem message", "Write unknown message"].map((name) => [{ node: name, type: "main", index: 0 }]) },
    ...Object.fromEntries(["Write pickup message", "Write problem message", "Write unknown message"].map((name) => [name, { main: [[{ node: "Send to Telegram", type: "main", index: 0 }]] }])),
  },
  active: false,
  settings: { executionOrder: "v1" },
};
const words = overview.split(/\s+/).length;
if (words < 100 || words > 300) throw new Error(`The overview note has ${words} words, n8n wants 100 to 300`);
writeFileSync("dist/n8n-workflow.json", JSON.stringify(workflow, null, 2));
console.log(`dist/n8n-workflow.json: ${workflow.nodes.length} nodes, overview ${words} words`);
