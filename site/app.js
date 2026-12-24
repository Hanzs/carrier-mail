"use strict";
const $ = (id) => document.getElementById(id);

const STATUS = {
  label_created: "Announced", in_transit: "On the way", redirected: "Redirected", delivery_estimate: "Delivery planned", out_for_delivery: "Out for delivery",
  pickup_ready: "Ready for pickup", pickup_reminder: "Still waiting for you", delivered: "Delivered", picked_up: "Picked up", delivery_failed: "Not delivered",
  returned: "Going back", damaged_or_lost: "Damaged or lost", cancelled: "Cancelled", unknown: "Unknown",
};
const CONFIDENCE = { high: "Sure: in the subject or in two places", medium: "Fairly sure: one sentence says so", low: "Not sure: the e-mail contradicts itself", none: "" };
const WARNING = {
  conflicting_events: "The e-mail says two different things. A person should read it.",
  multiple_tracking_numbers: "There is more than one tracking number.",
  multiple_pickup_codes: "There is more than one pickup code, so none is shown.",
  no_readable_content: "There is no text to read.",
  conversation: "This is a message from a person. People quote old statuses, so none is shown.",
};

// Invented e-mails. No real parcel has these numbers.
const SAMPLES = {
  cs: ["Packeta <info@packeta.com>", "Zásilka je připravena k vyzvednutí", "Dobrý den,\nvaše zásilka Z 123 4567 890 dorazila do Z-BOXu.\nKód pro vyzvednutí: 482 913\nVyzvedněte ji nejpozději do 2. 1. 18:00.\nVýdejní místo: Z-BOX Příkladov, Dlouhá 1\nPokud si ji nevyzvednete, vrátíme ji odesílateli."],
  sk: ["DPD <info@dpd.sk>", "Informácia o uložení zásielky", "Vaša zásielka stále čaká na vyzdvihnutie v samoobslužnom boxe.\nČíslo balíka:\n00000000000001\nPIN: 482913\nVašu zásielku si môžete vyzdvihnúť najneskôr zajtra."],
  pl: ["InPost <info@inpost.pl>", "Paczka już na Ciebie czeka", "Odbierz swoją paczkę od sklepu Przykład.\nNumer paczki: 000000000000000000000001\nKod odbioru\n482913\nOdbierz ją najpóźniej jutro do 20:00."],
  hu: ["FOXPOST <info@foxpost.hu>", "Csomagod beérkezett raktárunkba, visszaszállítását megkezdtük", "Tájékoztatunk, hogy CLFOX000000000000001 számú csomagod visszaszállítását megkezdtük.\nA csomagot a címzett nem vette át."],
  en: ["Shop <hello@shop.example>", "Your parcel is on its way", "We have handed your parcel over to the courier.\nTracking number: 00000000000001\nOnce it is ready for pickup, we will send you a code."],
};

let active = null;
let evidence = {};

function markText() {
  const text = $("text").value;
  const ranges = [];
  for (const [field, sentences] of Object.entries(evidence)) {
    for (const line of sentences.flatMap((s) => s.split("\n"))) {
      const words = line.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      if (!words.length) continue;
      const hit = new RegExp(words.join("\\s+")).exec(text);
      if (hit) ranges.push({ from: hit.index, to: hit.index + hit[0].length, on: field === active });
    }
  }
  const marks = $("marks");
  marks.textContent = "";
  const edges = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.from, r.to])])].sort((a, b) => a - b);
  let firstOn = null;
  for (let i = 0; i < edges.length - 1; i++) {
    const part = text.slice(edges[i], edges[i + 1]);
    const covering = ranges.filter((r) => r.from <= edges[i] && r.to >= edges[i + 1]);
    if (!covering.length) { marks.append(part); continue; }
    const mark = document.createElement("mark");
    mark.textContent = part;
    if (covering.some((r) => r.on)) { mark.className = "on"; firstOn ??= mark; }
    marks.append(mark);
  }
  marks.append("\n");
  if (firstOn) $("text").scrollTop = Math.max(0, firstOn.offsetTop - 40);
  marks.scrollTop = $("text").scrollTop;
}

function show(id, value, sentences) {
  const cell = $(id).closest(".cell");
  $(id).textContent = value || "not in the e-mail";
  cell.classList.toggle("none", !value);
  cell.disabled = !sentences.length;
  if (sentences.length) evidence[cell.dataset.field] = sentences;
  cell.setAttribute("aria-pressed", String(cell.dataset.field === active));
}

function read() {
  const from = $("from").value, subject = $("subject").value, text = $("text").value;
  const empty = !(subject + text).trim();
  const result = CarrierMail.parseShipmentEmail({ from, subject, text, receivedAt: new Date() });
  evidence = {};
  const facts = result.evidence.filter((e) => e.event === result.event && !e.hypothetical).map((e) => e.text);
  show("status", empty ? "Paste an e-mail" : STATUS[result.event], facts);
  $("status-code").textContent = empty ? "or choose an example" : result.event;
  $("confidence").textContent = CONFIDENCE[result.confidence];
  show("carrier", result.carrier?.name, result.carrier?.basis === "tracking_number" ? result.trackingNumbers.map((n) => n.evidence) : []);
  show("code", result.pickupCode?.value, result.pickupCode ? [result.pickupCode.evidence] : []);
  show("tracking", result.trackingNumbers.map((n) => n.value).join(", "), result.trackingNumbers.map((n) => n.evidence));
  const deadline = result.pickupDeadline;
  show("deadline", deadline && [deadline.date ?? deadline.text, deadline.time].filter(Boolean).join(" "), deadline ? [deadline.evidence] : []);
  show("point", result.pickupPoint?.value, result.pickupPoint ? [result.pickupPoint.evidence] : []);
  const notes = empty ? [] : result.warnings.map((w) => WARNING[w]).filter(Boolean);
  if (!empty && result.event === "unknown" && !result.warnings.includes("conversation")) notes.push("No sentence here is known yet. You can report it below, without names and numbers.");
  $("note").hidden = !notes.length;
  $("note").textContent = notes.join(" ");
  $("json").textContent = JSON.stringify(result, null, 2);
  if (active && !evidence[active]) active = null;
  markText();
}

function load(name) {
  [$("from").value, $("subject").value, $("text").value] = SAMPLES[name] ?? ["", "", ""];
  active = null;
  for (const button of document.querySelectorAll("[data-sample]")) button.setAttribute("aria-pressed", String(button.dataset.sample === name));
  $("text").scrollTop = 0;
  read();
}

for (const id of ["from", "subject", "text"]) $(id).addEventListener("input", () => {
  for (const button of document.querySelectorAll("[data-sample]")) button.setAttribute("aria-pressed", "false");
  read();
});
$("text").addEventListener("scroll", () => { $("marks").scrollTop = $("text").scrollTop; });
$("clear").addEventListener("click", () => { load(null); $("text").focus(); });
for (const button of document.querySelectorAll("[data-sample]")) button.addEventListener("click", () => load(button.dataset.sample));
for (const cell of document.querySelectorAll(".cell")) cell.addEventListener("click", () => {
  active = active === cell.dataset.field ? null : cell.dataset.field;
  read();
});
load("cs");
