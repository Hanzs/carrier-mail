import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseShipmentEmail, sentencesOf, type Language, type Sentence } from "../src/index.ts";
import { compile, findAll } from "../src/phrases.ts";
import { tokenize } from "../src/text.ts";
import "../site/contribute.js";

const { Contribute } = globalThis as unknown as { Contribute: {
  GITHUB_NAME: RegExp; anonymize(text: string): string; isPrivate(text: string): boolean; possibleNames(text: string): string[]; withoutGreeting(text: string): string;
  phraseFrom(text: string, marked: number[]): string | null; fileFor(s: Sentence): { path: string; content: string }; links(file: object, s: Sentence): Record<"save" | "pull" | "message", string>;
} };

const EVENTS = ["label_created", "in_transit", "redirected", "delivery_estimate", "out_for_delivery", "pickup_ready", "pickup_reminder", "delivered", "picked_up", "delivery_failed", "returned", "damaged_or_lost", "cancelled"];
const KEYS = ["event", "phrase", "example", "carrier", "by"];

for (const language of ["cs", "sk", "pl", "hu", "en"] as Language[]) {
  const folder = new URL(`../sentences/${language}/`, import.meta.url);
  if (!existsSync(folder)) continue;
  for (const name of readdirSync(folder).filter((file) => file.endsWith(".json"))) {
    test(`sentences/${language}/${name}`, () => {
      const sentence = JSON.parse(readFileSync(new URL(name, folder), "utf8")) as Sentence;
      const { event, phrase, example, by } = sentence;
      for (const key of Object.keys(sentence)) assert.ok(KEYS.includes(key), `Unknown key "${key}". Use only: ${KEYS.join(", ")}`);
      assert.ok(EVENTS.includes(event), `"event" must be one of: ${EVENTS.join(", ")}`);
      assert.ok(phrase && example, `"phrase" and "example" are both needed`);
      assert.doesNotMatch(phrase, /\d/, "Leave numbers out of the phrase");
      assert.ok(phrase.split(/\s+/).filter((word) => word !== "...").length >= 2, "One word is not enough. Use at least two, so it does not match other e-mails");
      assert.ok(!Contribute.isPrivate(example), `The example holds a number, link or address that could be real. Write it like this: ${Contribute.anonymize(example)}`);
      assert.ok(!by || Contribute.GITHUB_NAME.test(by), `"by" must be a GitHub name`);
      assert.ok(findAll(tokenize(example), [compile(phrase)]).length > 0, "The example does not contain the phrase. Words must be in the same order, with at most five others at each ...");
      assert.equal(parseShipmentEmail({ text: example }).event, event, "The library reads the example differently. A longer phrase usually helps");
    });
  }
}

test("own phrases work next to the built-in ones and carry a name", () => {
  const email = { text: "Balíček se vyhřívá u kamen a těší se na vás." };
  assert.equal(parseShipmentEmail(email).event, "unknown");
  const sentences: Sentence[] = [{ language: "cs", event: "pickup_ready", phrase: "balíček se vyhřívá", by: "example" }];
  const result = parseShipmentEmail(email, { sentences });
  assert.equal(result.event, "pickup_ready");
  assert.equal(result.evidence[0]!.addedBy, "example");
  assert.equal(parseShipmentEmail(email).event, "unknown");
  assert.ok(!("addedBy" in parseShipmentEmail({ subject: "Your parcel is ready for pickup" }).evidence[0]!));
});

test("sentences of an e-mail", () => {
  assert.deepEqual(sentencesOf({ subject: "Vaše zásilka", html: "<p>Dobrý den. Balík je tady.</p>" }), ["Vaše zásilka", "Dobrý den.", "Balík je tady."]);
});

test("what the page sends holds no numbers, links or addresses", () => {
  assert.equal(Contribute.anonymize("Zásilka Z 123 4567 890, kód 73K2, tel. +420 777 12 34 56, jan@firma.cz, https://x.cz/a?id=1 do 2. 1. 18:00"),
    "Zásilka Z 000 0000 000, kód XXXX, tel. +000 000 00 00 00, info@example.com, https://example.com do 2. 1. 18:00".replace("XXXX", "00X0"));
  assert.ok(!Contribute.isPrivate("Zásilka Z 000 0000 000 čeká do 2. 1. 18:00"));
  assert.ok(Contribute.isPrivate("Kód 482913"));
  assert.deepEqual(Contribute.possibleNames("Dobrý den, Karle Nováku. Balík od Obchodu čeká."), ["Karle", "Nováku", "Obchodu"]);
});

test("a greeting with a name is left out", () => {
  assert.equal(Contribute.withoutGreeting("Dobrý den, paní Nováková, váš balíček je tady."), "váš balíček je tady.");
  assert.equal(Contribute.withoutGreeting("Dobrý deň, Jana, vaša zásielka dorazila."), "vaša zásielka dorazila.");
  assert.equal(Contribute.withoutGreeting("Kedves Kovács Anna! Csomagod megérkezett."), "Csomagod megérkezett.");
  assert.equal(Contribute.withoutGreeting("Dear customer, your parcel is here."), "your parcel is here.");
  assert.equal(Contribute.withoutGreeting("Dobrá zpráva pro vás"), "Dobrá zpráva pro vás");
  assert.equal(Contribute.withoutGreeting("Hermes delivers today, not tomorrow"), "Hermes delivers today, not tomorrow");
});

test("marked words make a phrase and a file", () => {
  const text = "Máte u nás balíček od obchodu Příklad";
  assert.equal(Contribute.phraseFrom(text, [3, 0, 2]), "máte ... nás balíček");
  assert.equal(Contribute.phraseFrom("a b c d e f g h", [0, 7]), null);
  const sentence: Sentence = { language: "cs", event: "pickup_ready", phrase: "máte ... nás balíček", example: text, by: "example" };
  const { path, content } = Contribute.fileFor(sentence);
  assert.equal(path, "sentences/cs/mate-nas-balicek.json");
  assert.deepEqual(Object.keys(JSON.parse(content)), ["event", "phrase", "example", "by"]);
  const links = Contribute.links({ path, content }, sentence);
  assert.equal(new URL(links.save).pathname, "/example/carrier-mail/new/main");
  assert.equal(new URL(links.save).searchParams.get("value"), content);
  assert.match(links.pull, /^https:\/\/github\.com\/Hanzs\/carrier-mail\/compare\/main\.\.\.example:carrier-mail:main\?expand=1&title=/);
  assert.ok(new URL(links.message).searchParams.get("body")!.includes(content));
});
