import { carriers as carrierRules, languages, sentences } from "./data.ts";
import { compileRules, type CompiledRules, decide, findEvents, isConversation, sortByLanguage } from "./events.ts";
import { findDeadline, findPickupCodes, findPickupPoint, type Labels } from "./extract.ts";
import { compile } from "./phrases.ts";
import { htmlToText, sentences as split, unwrap } from "./text.ts";
import { compileCarrier, findCarrier, findSender, findTrackingNumbers } from "./tracking.ts";
import type { EmailInput, Options, Sentence, ShipmentEmail, Warning } from "./types.ts";

export type * from "./types.ts";
export { validS10 } from "./tracking.ts";

const rules = languages.map((language) => compileRules(language, sentences));
const carriers = carrierRules.map(compileCarrier);
const trackingLabels = languages.flatMap((l) => l.labels.trackingNumber.map(compile));
const otherLabels = languages.flatMap((l) => l.labels.otherNumber.map(compile));
const labels: Labels = {
  pickupCode: languages.flatMap((l) => l.labels.pickupCode.map(compile)),
  pickupDeadline: languages.flatMap((l) => l.labels.pickupDeadline.map(compile)),
  pickupPoint: languages.flatMap((l) => l.labels.pickupPoint.map(compile)),
  months: Object.assign({}, ...languages.map((l) => l.months)) as Record<string, number>,
  days: Object.assign({}, ...languages.map((l) => l.days)) as Record<string, number>,
};

const compiled = new WeakMap<Sentence[], CompiledRules[]>();
function withOwn(own: Sentence[]): CompiledRules[] {
  const known = compiled.get(own) ?? languages.map((language) => compileRules(language, [...sentences, ...own]));
  compiled.set(own, known);
  return known;
}

function readable(email: EmailInput): { subject: string; lines: string[] } {
  const body = (email.html ? htmlToText(email.html) : "") || unwrap(email.text ?? "");
  return { subject: (email.subject ?? "").replace(/\s+/g, " ").trim(), lines: body.split("\n").filter(Boolean) };
}

/** The subject and the sentences of an e-mail, the way the library reads them. Helps to find the one it does not know. */
export function sentencesOf(email: EmailInput): string[] {
  const { subject, lines } = readable(email);
  return [...(subject ? [subject] : []), ...lines.flatMap(split)];
}

/** Reads one carrier e-mail. Never throws on odd input and never sends anything anywhere. */
export function parseShipmentEmail(email: EmailInput, options: Options = {}): ShipmentEmail {
  const own = options.sentences?.length ? withOwn(options.sentences) : rules;
  const { subject, lines } = readable(email);
  const all = subject ? [subject, ...lines] : lines;
  const received = email.receivedAt ? new Date(email.receivedAt) : null;
  const receivedAt = received && Number.isFinite(received.getTime()) ? received : null;
  const warnings: Warning[] = [];

  const { language, rules: ordered } = sortByLanguage(all, own);
  const conversation = isConversation(subject, ordered);
  const evidence = conversation ? [] : findEvents(subject, lines, ordered);
  const { event, confidence, conflict } = decide(evidence);
  if (conflict) warnings.push("conflicting_events");
  if (conversation) warnings.push("conversation");
  if (!all.length) warnings.push("no_readable_content");
  const sender = findSender(email.from ?? "", carriers);

  const trackingNumbers = findTrackingNumbers(all, trackingLabels, carriers, sender, otherLabels);
  if (new Set(trackingNumbers.map((n) => n.carrier ?? n.value)).size < trackingNumbers.length) warnings.push("multiple_tracking_numbers");

  const codes = findPickupCodes(all, labels, trackingNumbers.map((n) => n.value));
  if (codes.length > 1) warnings.push("multiple_pickup_codes");

  return {
    event,
    confidence,
    language,
    carrier: findCarrier(sender, all, trackingNumbers, carriers),
    trackingNumbers,
    // Two different codes: better no code than the wrong one.
    pickupCode: codes.length === 1 ? codes[0]! : null,
    pickupDeadline: findDeadline(all, labels, receivedAt),
    pickupPoint: findPickupPoint(lines, labels),
    evidence,
    needsReview: event !== "unknown" && warnings.length > 0,
    warnings,
  };
}
