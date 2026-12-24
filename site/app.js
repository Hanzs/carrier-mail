"use strict";
const $ = (id) => document.getElementById(id);
const STRINGS = JSON.parse($("strings").textContent);
const t = (key, values = {}) => STRINGS[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
const LANG = document.documentElement.lang;

// The first visit opens the page in the language of the browser. The links in the switch have ?lang= and are respected.
if (LANG === "en" && !new URLSearchParams(location.search).has("lang")) {
  const wanted = (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2)).find((l) => ["cs", "sk", "pl", "hu", "en"].includes(l));
  if (wanted && wanted !== "en") location.replace(`${wanted}/${location.hash}`);
}

const EVENTS = ["label_created", "in_transit", "redirected", "delivery_estimate", "out_for_delivery", "pickup_ready", "pickup_reminder", "delivered", "picked_up", "delivery_failed", "returned", "damaged_or_lost", "cancelled"];

// Invented e-mails. No real parcel has these numbers.
const SAMPLES = {
  cs: ["Packeta <info@packeta.com>", "Zásilka je připravena k vyzvednutí", "Dobrý den,\nvaše zásilka Z 123 4567 890 dorazila do Z-BOXu.\nKód pro vyzvednutí: 482 913\nVyzvedněte ji nejpozději do 2. 1. 18:00.\nVýdejní místo: Z-BOX Příkladov, Dlouhá 1\nPokud si ji nevyzvednete, vrátíme ji odesílateli."],
  sk: ["DPD <info@dpd.sk>", "Informácia o uložení zásielky", "Vaša zásielka stále čaká na vyzdvihnutie v samoobslužnom boxe.\nČíslo balíka:\n00000000000001\nPIN: 482913\nVašu zásielku si môžete vyzdvihnúť najneskôr zajtra."],
  pl: ["InPost <info@inpost.pl>", "Paczka już na Ciebie czeka", "Odbierz swoją paczkę od sklepu Przykład.\nNumer paczki: 000000000000000000000001\nKod odbioru\n482913\nOdbierz ją najpóźniej jutro do 20:00."],
  hu: ["FOXPOST <info@foxpost.hu>", "Csomagod beérkezett raktárunkba, visszaszállítását megkezdtük", "Tájékoztatunk, hogy CLFOX000000000000001 számú csomagod visszaszállítását megkezdtük.\nA csomagot a címzett nem vette át."],
  en: ["Shop <hello@shop.example>", "Your parcel is on its way", "We have handed your parcel over to the courier.\nTracking number: 00000000000001\nOnce it is ready for pickup, we will send you a code."],
};

/* ---------- The label ---------- */

let active = null;
let evidence = {};
/** The sentence being taught. Null until it is complete enough to try. */
let draft = null;

const email = () => ({ from: $("from").value, subject: $("subject").value, text: $("text").value, receivedAt: new Date() });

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
  $(id).textContent = value || t("missing");
  cell.classList.toggle("none", !value);
  cell.disabled = !sentences.length;
  if (sentences.length) evidence[cell.dataset.field] = sentences;
  cell.setAttribute("aria-pressed", String(cell.dataset.field === active));
}

function read() {
  const mail = email();
  const empty = !(mail.subject + mail.text).trim();
  const result = CarrierMail.parseShipmentEmail(mail, draft ? { sentences: draft } : {});
  evidence = {};
  const facts = result.evidence.filter((e) => e.event === result.event && !e.hypothetical);
  show("status", empty ? t("empty") : t(result.event), facts.map((e) => e.text));
  $("status-code").textContent = empty ? t("empty_hint") : result.event;
  $("confidence").textContent = result.confidence === "none" ? "" : t(result.confidence);
  const by = facts.find((e) => e.addedBy)?.addedBy;
  $("label-stamp").innerHTML = by ? stamp(by, (PEOPLE[by] ?? 0) + (draft ? 1 : 0)) : "";
  $("label-stamp").title = by ? t("added_by", { name: by }) : "";
  show("carrier", result.carrier?.name, result.carrier?.basis === "tracking_number" ? result.trackingNumbers.map((n) => n.evidence) : []);
  show("code", result.pickupCode?.value, result.pickupCode ? [result.pickupCode.evidence] : []);
  show("tracking", result.trackingNumbers.map((n) => n.value).join(", "), result.trackingNumbers.map((n) => n.evidence));
  const deadline = result.pickupDeadline;
  show("deadline", deadline && [deadline.date ?? deadline.text, deadline.time].filter(Boolean).join(" "), deadline ? [deadline.evidence] : []);
  show("point", result.pickupPoint?.value, result.pickupPoint ? [result.pickupPoint.evidence] : []);
  const notes = empty ? [] : result.warnings.map((w) => t(w));
  if (!empty && result.event === "unknown" && !result.warnings.includes("conversation")) notes.push(t("not_known"));
  $("note").hidden = !notes.length;
  $("note").textContent = notes.join(" ");
  $("json").textContent = JSON.stringify(result, null, 2);
  if (active && !evidence[active]) active = null;
  markText();
}

/* ---------- Teaching a sentence ---------- */

let line = null;
let marked = new Set();

function listLines() {
  const found = [...new Set(CarrierMail.sentencesOf(email()).map(Contribute.withoutGreeting))].filter((s) => Contribute.words(s).length >= 2).slice(0, 25);
  $("teach-empty").hidden = found.length > 0;
  $("steps").hidden = !found.length;
  $("send").hidden = !found.length;
  line = null;
  draft = null;
  $("lines").replaceChildren(...found.map((sentence) => {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "line";
    radio.addEventListener("change", () => choose(sentence));
    label.append(radio, sentence);
    return label;
  }));
  for (const id of ["step-words", "step-meaning", "step-private", "step-name"]) $(id).hidden = true;
  check();
}

function choose(sentence) {
  line = sentence;
  $("example").value = Contribute.anonymize(sentence);
  $("confirm").checked = false;
  $("language").value = CarrierMail.parseShipmentEmail(email()).language ?? LANG;
  marked = new Set();
  drawWords();
  for (const id of ["step-words", "step-meaning", "step-private", "step-name"]) $(id).hidden = false;
  check();
}

function drawWords() {
  const text = $("example").value;
  const parts = [];
  let at = 0;
  for (const [index, word] of Contribute.words(text).entries()) {
    parts.push(text.slice(at, word.start));
    at = word.end;
    if (/\d/.test(word.text)) { parts.push(word.text); continue; }
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = word.text;
    button.setAttribute("aria-pressed", String(marked.has(index)));
    button.addEventListener("click", () => {
      if (!marked.delete(index)) marked.add(index);
      button.setAttribute("aria-pressed", String(marked.has(index)));
      check();
    });
    parts.push(button);
  }
  parts.push(text.slice(at));
  $("words").replaceChildren(...parts);
}

/** What still has to be done, or the finished sentence. */
function judge() {
  const example = $("example").value.replace(/\s+/g, " ").trim();
  const event = $("meaning").value;
  const by = $("name").value.trim().replace(/^@/, "");
  if (!line) return { todo: t("need_line") };
  if (marked.size < 2) return { todo: t("need_words") };
  const phrase = Contribute.phraseFrom($("example").value, marked);
  if (!phrase) return { todo: t("need_near") };
  if (!event) return { todo: t("need_meaning") };
  const sentence = { language: $("language").value, event, phrase, example, ...(Contribute.GITHUB_NAME.test(by) && { by }) };
  const sentences = [sentence];
  const reads = CarrierMail.parseShipmentEmail({ text: example }, { sentences }).event;
  if (reads !== event) return { sentences, todo: t("need_other", { status: t(reads) }) };
  for (const mail of KNOWN) {
    const before = CarrierMail.parseShipmentEmail(mail).event;
    if (CarrierMail.parseShipmentEmail(mail, { sentences }).event !== before) return { sentences, todo: t("need_clear", { status: t(before) }) };
  }
  if (Contribute.isPrivate(example)) return { sentences, todo: t("need_private") };
  if (!$("confirm").checked) return { sentences, todo: t("need_confirm") };
  if (!sentence.by) return { sentences, todo: t("need_name") };
  const file = Contribute.fileFor(sentence);
  return { sentences, file, links: Contribute.links(file, sentence), done: t("works", { status: t(event), count: KNOWN.length }) };
}

function check() {
  const { sentences, todo, file, links, done } = judge();
  draft = sentences ?? null;
  $("verdict").textContent = done ?? todo;
  $("verdict").classList.toggle("good", Boolean(done));
  $("ready").hidden = !file;
  if (file) {
    $("file-path").textContent = file.path;
    $("file").textContent = file.content;
    for (const id of ["save", "pull", "message"]) $(id).href = links[id];
  }
  const names = line ? Contribute.possibleNames($("example").value) : [];
  $("names").hidden = !names.length;
  $("names").textContent = names.length ? t("possible_names", { words: [...new Set(names)].join(", ") }) : "";
  const by = $("name").value.trim().replace(/^@/, "");
  $("your-stamp").innerHTML = Contribute.GITHUB_NAME.test(by) ? stamp(by, (PEOPLE[by] ?? 0) + 1, { edge: "#c9d6df" }) : "";
  read();
}

/* ---------- Start ---------- */

function load(name) {
  [$("from").value, $("subject").value, $("text").value] = SAMPLES[name] ?? ["", "", ""];
  active = null;
  for (const button of document.querySelectorAll("[data-sample]")) button.setAttribute("aria-pressed", String(button.dataset.sample === name));
  $("text").scrollTop = 0;
  listLines();
}

for (const id of ["from", "subject", "text"]) $(id).addEventListener("input", () => {
  for (const button of document.querySelectorAll("[data-sample]")) button.setAttribute("aria-pressed", "false");
  listLines();
});
$("text").addEventListener("scroll", () => { $("marks").scrollTop = $("text").scrollTop; });
$("clear").addEventListener("click", () => { load(null); $("text").focus(); });
for (const button of document.querySelectorAll("[data-sample]")) button.addEventListener("click", () => load(button.dataset.sample));
for (const cell of document.querySelectorAll(".cell")) cell.addEventListener("click", () => {
  active = active === cell.dataset.field ? null : cell.dataset.field;
  read();
});

$("meaning").append(new Option(t("choose"), ""), ...EVENTS.map((event) => new Option(t(event), event)));
$("example").addEventListener("input", () => {
  // Keep the marks while the same number of words stays, for example when a name is rewritten.
  if (Contribute.words($("example").value).length !== $("words").querySelectorAll("button").length + (Contribute.words($("example").value).filter((w) => /\d/.test(w.text)).length)) marked = new Set();
  $("confirm").checked = false;
  drawWords();
  check();
});
for (const id of ["meaning", "language", "confirm"]) $(id).addEventListener("change", check);
$("name").addEventListener("input", check);

const people = Object.entries(PEOPLE).sort((a, b) => b[1] - a[1]);
const free = document.createElement("a");
free.href = "#teach";
free.className = "free";
free.textContent = t("your_stamp");
$("people").innerHTML = people.map(([name, count]) => stamp(name, count, { edge: "#c9d6df" })).join("");
$("people").append(free);

load(LANG);
