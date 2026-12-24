// Builds one plain JavaScript file that can be pasted into Make.com (Code module), n8n or Google Apps Script.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

const outfile = "dist/carrier-mail.js";
await build({
  // Plain assignments instead of exports: n8n blocks Object.defineProperty, which esbuild uses for exports.
  stdin: { contents: 'import { parseShipmentEmail, sentencesOf, validS10 } from "./src/index.ts";\nCarrierMail.parseShipmentEmail = parseShipmentEmail;\nCarrierMail.sentencesOf = sentencesOf;\nCarrierMail.validS10 = validS10;', resolveDir: ".", loader: "ts" },
  outfile, bundle: true, format: "iife", target: "es2020", charset: "utf8", legalComments: "none",
  banner: { js: "// carrier-mail, MIT licence\nvar CarrierMail = {};" },
});

// Make.com evaluates double curly brackets even inside code, so there must not be any.
let code = readFileSync(outfile, "utf8");
if (code.includes("defineProperty")) throw new Error("The bundle uses Object.defineProperty and would not work in n8n");
while (/\{\{|\}\}/.test(code)) code = code.replace(/\{\{/g, "{ {").replace(/\}\}/g, "} }");
writeFileSync(outfile, code);
console.log(`${outfile}: ${Math.round(Buffer.byteLength(code) / 1024)} kB`);
