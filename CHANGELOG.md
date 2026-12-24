# Changelog

## Unreleased

- The page speaks five languages and lets anyone teach it a sentence, without programming
- One sentence is one file in `sentences/`, a new carrier is one file in `carriers/`
- People who add a sentence get a stamp on the page
- `parseShipmentEmail(email, { sentences })` for your own phrases, `sentencesOf(email)` to find the unknown ones
- The n8n workflow watches a mailbox and sends pickup codes and problems to Telegram
- Fix: a number that fits several carriers no longer gets the first one of them, only the sender decides

## 0.1.0 (24 December 2026)

- 13 statuses in Czech, Slovak, Polish, Hungarian and English
- Tracking numbers, pickup code, deadline and pickup point, each with evidence
- Carriers: Packeta, FOXPOST, One by Allegro, DPD, Česká pošta, PPL, GLS, InPost and DHL
- Messages between people and automatic notes ("this e-mail was sent automatically") are not taken for a shipment
- One-file build for Make.com, n8n and Google Apps Script, tested in a real n8n
- Ready workflow for n8n
- Demo page that works without sending anything
