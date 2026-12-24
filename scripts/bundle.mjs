// Builds one plain JavaScript file that can be pasted into Make.com (Code module), n8n or Google Apps Script.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

const outfile = "dist/carrier-mail.js";
await build({
  entryPoints: ["src/index.ts"], outfile, bundle: true, format: "iife", globalName: "CarrierMail", target: "es2020", charset: "utf8",
  banner: { js: "// carrier-mail, MIT licence" }, legalComments: "none",
});

// Make.com evaluates double curly brackets even inside code, so there must not be any.
let code = readFileSync(outfile, "utf8");
while (/\{\{|\}\}/.test(code)) code = code.replace(/\{\{/g, "{ {").replace(/\}\}/g, "} }");
writeFileSync(outfile, code);
console.log(`${outfile}: ${Math.round(Buffer.byteLength(code) / 1024)} kB`);
