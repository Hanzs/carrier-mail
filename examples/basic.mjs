// Run "npm run build" first, then: node examples/basic.mjs
import { parseShipmentEmail } from "../dist/src/index.js";

console.log(parseShipmentEmail({
  from: "FOXPOST <info@foxpost.hu>",
  subject: "Csomagod megérkezett!",
  text: "Csomagszám: CLFOX000000000000001\nAjtónyitó kód: 55120\nÁtveheted december 19-ig.",
  receivedAt: "2026-12-16T12:00:00Z",
}));
