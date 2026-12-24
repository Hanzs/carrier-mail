# carrier-mail

Přečte e-mail od dopravce a řekne, co se se zásilkou stalo: stav, číslo zásilky, kód k vyzvednutí, termín a výdejní místo.

- **Pět jazyků:** čeština, slovenština, polština, maďarština a angličtina.
- **Bez AI a bez internetu.** Stejný e-mail dá vždy stejný výsledek a jeho obsah nikam neodchází.
- **Ke každému údaji vrátí důkaz,** tedy přesný řádek, ze kterého ho vzala.
- **Když si není jistá, řekne to.** Dva různé kódy znamenají žádný kód a upozornění.

Zkouška 24. 12. 2026: ze 149 skutečných e-mailů, které nesloužily k ladění pravidel, určila správně stav u 143 (96 %). Všechny ale byly z jedné schránky.

Použití, seznam stavů a omezení jsou v [anglickém README](../README.md).

**[Vyzkoušej ji v prohlížeči](https://hanzs.github.io/carrier-mail/)**, vložený e-mail zůstane jen v něm.

## Použití v n8n

Z [posledního vydání](https://github.com/Hanzs/carrier-mail/releases/latest) stáhni `n8n-workflow.json`, v n8n ho importuj a spusť. Potom nahraď ukázkové e-maily svým spouštěčem IMAP nebo Gmail.

## Použití v Make.com

1. Spusť `npm install` a `npm run build`.
2. Obsah souboru `dist/carrier-mail.js` vlož do modulu Code.
3. Pod něj přidej:

```js
return CarrierMail.parseShipmentEmail({
  subject: input.subject,
  from: input.from,
  html: input.html,
  text: input.text,
  receivedAt: input.date,
});
```

Soubor nemá dvojité složené závorky, protože Make je vyhodnocuje i uvnitř kódu.

## Chybí věta nebo dopravce?

Stačí doplnit řádek v `rules/cs.json` nebo soubor v `carriers/`. Postup je v [CONTRIBUTING.md](../CONTRIBUTING.md). Hlášení můžeš psát česky.
