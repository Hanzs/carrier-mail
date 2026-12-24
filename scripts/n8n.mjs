// Builds a workflow that can be imported into n8n. It contains the whole library, so nothing has to be installed.
import { readFileSync, writeFileSync } from "node:fs";

const library = readFileSync("dist/carrier-mail.js", "utf8");
const node = (id, name, type, typeVersion, x, parameters) => ({ id, name, type, typeVersion, position: [x, 300], parameters });

const example = `// Replace this node with your e-mail trigger (IMAP or Gmail). These e-mails are invented.
return [
  { json: { from: "Packeta <info@packeta.com>", subject: "Zásilka je připravena k vyzvednutí", text: "Vaše zásilka Z 123 4567 890 dorazila do Z-BOXu.\\nKód pro vyzvednutí: 482 913\\nVyzvedněte ji nejpozději do 2. 1. 18:00.", date: "2026-12-24T09:00:00Z" } },
  { json: { from: "InPost <info@inpost.pl>", subject: "Upłynął termin odbioru paczki", text: "Paczka nie została odebrana, dlatego wraca do nadawcy.", date: "2026-12-24T09:00:00Z" } },
];`;

const read = `${library}
// Field names of the IMAP trigger, the Gmail trigger and plain JSON.
const textOf = (value) => (value && typeof value === "object" ? value.text : value);
return $input.all().map((item, index) => {
  const mail = item.json;
  const parcel = CarrierMail.parseShipmentEmail({
    from: textOf(mail.from ?? mail.From),
    subject: mail.subject ?? mail.Subject,
    html: mail.textHtml ?? mail.html,
    text: mail.textPlain ?? mail.text,
    receivedAt: mail.date ?? mail.Date,
  });
  return { json: { ...mail, parcel }, pairedItem: index };
});`;

const workflow = {
  id: "carrierMailDemo1",
  name: "Read parcel e-mails (carrier-mail)",
  nodes: [
    node("a1f0c2b4-0000-4000-8000-000000000001", "Start", "n8n-nodes-base.manualTrigger", 1, 0, {}),
    node("a1f0c2b4-0000-4000-8000-000000000002", "Example e-mails", "n8n-nodes-base.code", 2, 220, { jsCode: example }),
    node("a1f0c2b4-0000-4000-8000-000000000003", "Read parcel e-mail", "n8n-nodes-base.code", 2, 440, { jsCode: read }),
  ],
  connections: {
    Start: { main: [[{ node: "Example e-mails", type: "main", index: 0 }]] },
    "Example e-mails": { main: [[{ node: "Read parcel e-mail", type: "main", index: 0 }]] },
  },
  active: false,
  settings: { executionOrder: "v1" },
};
writeFileSync("dist/n8n-workflow.json", JSON.stringify(workflow, null, 2));
console.log("dist/n8n-workflow.json");
