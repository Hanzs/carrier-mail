// Runs the same invented e-mails against the built file. Used by "npm run check:bundle".
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { parseShipmentEmail } from "../dist/src/index.js";

const code = readFileSync(new URL("../dist/carrier-mail.js", import.meta.url), "utf8");
assert.ok(!/\{\{|\}\}/.test(code), "double curly brackets");
const bundled = vm.runInNewContext(`${code};CarrierMail`);
let count = 0;
const folder = new URL("../fixtures/", import.meta.url);
for (const file of readdirSync(folder)) {
  for (const { email } of JSON.parse(readFileSync(new URL(file, folder), "utf8"))) {
    assert.equal(JSON.stringify(bundled.parseShipmentEmail(email)), JSON.stringify(parseShipmentEmail(email)));
    count++;
  }
}
console.log(`bundle and package agree on ${count} e-mails`);
