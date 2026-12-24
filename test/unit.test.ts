import assert from "node:assert/strict";
import { test } from "node:test";
import { carriers, languages } from "../src/data.ts";
import { findDate, toIso } from "../src/dates.ts";
import { compile, findAll } from "../src/phrases.ts";
import { parseShipmentEmail, validS10 } from "../src/index.ts";
import { decodeEntities, htmlToText, normalize, sentences, tokenize, unwrap } from "../src/text.ts";

const months = Object.assign({}, ...languages.map((l) => l.months)) as Record<string, number>;
const matches = (phrase: string, text: string) => findAll(tokenize(text), [compile(phrase)]).length > 0;

test("normalize removes case, accents and punctuation", () => {
  assert.equal(normalize("Zásielka – PRIPRAVENÁ!"), "zasielka pripravena");
  assert.equal(normalize("Paczka została doręczona, łódź"), "paczka zostala doreczona lodz");
  assert.equal(normalize("Átvehető küldemény"), "atveheto kuldemeny");
});

test("phrase syntax", () => {
  assert.ok(matches("připraven~ k vyzvednutí", "Balík je PŘIPRAVEN k vyzvednuti."));
  assert.ok(matches("doručen~", "doručeno") && matches("doručen~", "doručené") && !matches("doručen~", "doručení") && !matches("doručen~", "doručených"));
  assert.ok(matches("parcel|package ... delivered", "Your package has now been delivered"));
  assert.ok(!matches("parcel ... delivered", "parcel one two three four five six delivered"));
  assert.throws(() => compile("... delivered"));
  assert.throws(() => compile("don't collect"));
});

test("dates in five languages", () => {
  const cases: [string, number, number, number | null, string | null][] = [
    ["do 2. 1. 18:00", 2, 1, null, "18:00"], ["do 24.12.2026", 24, 12, 2026, null], ["25 pro 10:40", 25, 12, null, "10:40"], ["8. prosince 2026", 8, 12, 2026, null],
    ["15. júla", 15, 7, null, null], ["3. července", 3, 7, null, null], ["3. června", 3, 6, null, null], ["4 listopada, 12:15", 4, 11, null, "12:15"], ["8 października 2026", 8, 10, 2026, null],
    ["2026. 10. 04.", 4, 10, 2026, null], ["december 19-ig", 19, 12, null, null], ["2026-12-24", 24, 12, 2026, null], ["June 8, 2026", 8, 6, 2026, null], ["5 June", 5, 6, null, null],
  ];
  for (const [text, day, month, year, time] of cases) {
    const date = findDate(text, months);
    assert.deepEqual([date?.day, date?.month, date?.year, date?.time], [day, month, year, time], text);
  }
  for (const text of ["bez data", "32. 1.", "10. 13.", "4821", "3 kusy", "1.2.3.4", "25 pro zákazníky"]) assert.equal(findDate(text, months), null, text);
});

test("a missing year is the next possible one", () => {
  const date = findDate("2. 1.", months)!;
  assert.equal(toIso(date, new Date("2026-12-30T10:00:00Z")), "2027-01-02");
  assert.equal(toIso(date, new Date("2026-01-01T10:00:00Z")), "2026-01-02");
  assert.equal(toIso(date, null), null);
  assert.equal(toIso(findDate("29. 2. 2027", months)!, null), null);
});

test("HTML: only what the reader sees", () => {
  assert.equal(htmlToText("<style>a{}</style><p>A&nbsp;&amp;&nbsp;B</p><!-- <p>skryto</p> --><div>C<br>D</div>"), "A & B\nC\nD");
  assert.equal(decodeEntities("&Scaron;&#345;&#x159;&nezname;"), "Šřř&nezname;");
});

test("wrapped lines are joined, sentences keep dates together", () => {
  assert.equal(unwrap("Zásilka je připravena\nk vyzvednutí.\nDěkujeme"), "Zásilka je připravena k vyzvednutí.\nDěkujeme");
  assert.deepEqual(sentences("Čeká do 25. 12. Děkujeme. Zásilka č. Z 123."), ["Čeká do 25. 12.", "Děkujeme.", "Zásilka č. Z 123."]);
});

test("S10 check digit", () => {
  assert.ok(validS10("RR123456785CZ"));
  assert.ok(!validS10("RR123456784CZ"));
});

test("every phrase compiles and every carrier example fits its own pattern", () => {
  for (const language of languages) {
    for (const phrases of [language.words, language.conditional, language.future, ...Object.values(language.events), ...Object.values(language.labels)]) {
      for (const phrase of phrases) assert.doesNotThrow(() => compile(phrase), `${language.language}: ${phrase}`);
      assert.equal(new Set(phrases).size, phrases.length, `${language.language}: duplicate phrase`);
    }
  }
  for (const carrier of carriers) {
    for (const number of carrier.trackingNumbers) {
      assert.match(number.example, new RegExp(`^(?:${number.pattern})$`), carrier.id);
      assert.ok(number.source, `${carrier.id}: say where the format comes from`);
    }
  }
});

test("evidence is copied from the e-mail as it is", () => {
  const text = "Vaše zásilka Z 000 0000 001 na vás čeká.\nKód pro vyzvednutí: 482 913";
  const result = parseShipmentEmail({ text });
  for (const evidence of [...result.evidence.map((e) => e.text), result.pickupCode!.evidence, ...result.trackingNumbers.map((n) => n.evidence)]) assert.ok(text.includes(evidence), evidence);
});

test("a very long e-mail is read quickly", () => {
  const started = performance.now();
  parseShipmentEmail({ subject: "Zásilka je na cestě", html: "<p>zásilka balík čeká na ".repeat(20_000) });
  parseShipmentEmail({ text: "<!--".repeat(50_000) + "Z ".repeat(50_000) });
  assert.ok(performance.now() - started < 5_000, `${Math.round(performance.now() - started)} ms`);
});
