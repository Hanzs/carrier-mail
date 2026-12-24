import { compile, findAll, type Match, type Phrase } from "./phrases.ts";
import { sentences, tokenize } from "./text.ts";
import type { EventEvidence, Language, LanguageRules, Sentence, ShipmentEmail, ShipmentEvent } from "./types.ts";

type KnownEvent = Exclude<ShipmentEvent, "unknown">;

/** Later stages win: a "delivered" e-mail often repeats the whole journey. */
const STAGE: Record<KnownEvent, number> = {
  label_created: 1, in_transit: 2, redirected: 3, delivery_estimate: 4, out_for_delivery: 5, pickup_ready: 6, pickup_reminder: 7,
  delivered: 8, picked_up: 9, delivery_failed: 10, returned: 11, damaged_or_lost: 12, cancelled: 13,
};

const PROBLEMS = new Set<KnownEvent>(["delivery_failed", "returned", "damaged_or_lost", "cancelled"]);

/** The subject is general, the body says more. This is a detail, not a contradiction. */
const REFINES: Partial<Record<KnownEvent, KnownEvent[]>> = {
  label_created: ["in_transit", "delivery_estimate"],
  in_transit: ["redirected", "delivery_estimate", "out_for_delivery"],
  redirected: ["delivery_estimate", "out_for_delivery", "pickup_ready"],
  delivery_estimate: ["out_for_delivery"],
  pickup_ready: ["pickup_reminder"],
  delivered: ["picked_up"],
  // The courier did not find anyone and left the parcel at a pickup point.
  delivery_failed: ["returned", "pickup_ready"],
};

export interface CompiledRules {
  language: Language;
  words: Phrase[];
  conditional: Phrase[];
  future: Phrase[];
  ignore: Phrase[];
  conversation: Phrase[];
  events: { event: KnownEvent; phrases: Phrase[] }[];
}

export function compileRules(rules: LanguageRules, sentences: Sentence[] = []): CompiledRules {
  const added = sentences.filter((s) => s.language === rules.language);
  const events = Object.keys(STAGE) as KnownEvent[];
  return {
    language: rules.language,
    words: rules.words.map(compile),
    conditional: rules.conditional.map(compile),
    future: rules.future.map(compile),
    ignore: rules.ignore.map(compile),
    conversation: rules.conversation.map(compile),
    events: events.map((event) => ({
      event,
      phrases: [
        ...(rules.events[event] ?? []).map(compile),
        ...added.filter((s) => s.event === event).map((s) => ({ ...compile(s.phrase), ...(s.by && { by: s.by }) })),
      ],
    })),
  };
}

function inSentence(text: string, source: "subject" | "body", rules: CompiledRules[]): EventEvidence[] {
  const tokens = tokenize(text);
  if (rules.some((rule) => findAll(tokens, rule.ignore).length)) return [];
  const found = rules.flatMap((rule) => {
    // "If you do not collect it, …" or "will be …" before a phrase: it has not happened yet.
    const conditions = findAll(tokens, rule.conditional).map((m) => m.start);
    const future = findAll(tokens, rule.future).map((m) => m.start);
    return rule.events.flatMap(({ event, phrases }) =>
      findAll(tokens, phrases).map((m) => ({
        event, start: m.start, end: m.end, language: rule.language, by: m.phrase.by,
        hypothetical: conditions.some((at) => at < m.start || inGap(m, at)) || future.some((at) => (at < m.start && m.start - at <= 6) || inGap(m, at)),
      })),
    );
  });
  // "delivered to the pickup point" must not count as "delivered": the longer phrase wins,
  // unless the shorter one is a detail of it ("still ready for pickup" is a reminder).
  const kept = found.filter((a) => !found.some((b) => b.event !== a.event && b.start <= a.start && b.end >= a.end && b.end - b.start > a.end - a.start && !REFINES[b.event]?.includes(a.event)));
  const unique = new Map<string, EventEvidence>();
  for (const hit of kept) {
    const key = hit.event;
    const before = unique.get(key);
    if (before && (!before.hypothetical || hit.hypothetical)) continue;
    unique.set(key, { event: hit.event, text, source, language: hit.language, hypothetical: hit.hypothetical, ...(hit.by && { addedBy: hit.by }) });
  }
  return [...unique.values()];
}

/** "csomagja még nem lesz átvehető": the word for the future stands inside the phrase and is not a part of it. */
const inGap = (match: Match, at: number) => at > match.start && at < match.end && !match.words.includes(at);

/** "RE: …", "New message from the seller": people quote each other there. */
export function isConversation(subject: string, rules: CompiledRules[]): boolean {
  const tokens = tokenize(subject);
  return /^\s*(?:re|odp|vá|sv)\s*:/i.test(subject) || rules.some((rule) => findAll(tokens, rule.conversation).length > 0);
}

export function findEvents(subject: string, lines: string[], rules: CompiledRules[]): EventEvidence[] {
  return [
    ...(subject ? inSentence(subject, "subject", rules) : []),
    ...lines.flatMap(sentences).flatMap((sentence) => inSentence(sentence, "body", rules)),
  ];
}

const latest = (events: KnownEvent[]) => events.reduce<KnownEvent | null>((a, b) => (a === null || STAGE[b] > STAGE[a] ? b : a), null);

export function decide(evidence: EventEvidence[]): Pick<ShipmentEmail, "event" | "confidence"> & { conflict: boolean } {
  const real = evidence.filter((e) => !e.hypothetical);
  const subject = latest(real.filter((e) => e.source === "subject").map((e) => e.event));
  const bodyEvents = real.filter((e) => e.source === "body").map((e) => e.event);
  const body = latest(bodyEvents);
  if (!subject && !body) return { event: "unknown", confidence: "none", conflict: false };

  let event: KnownEvent;
  let conflict = false;
  if (subject && body && STAGE[body] > STAGE[subject]) {
    const refines = refinedBy(subject, body);
    // "Ready for pickup", because the courier did not find you: the body only explains the subject.
    const explains = PROBLEMS.has(body) && refinedBy(body, subject);
    conflict = !refines && !explains;
    event = refines || (PROBLEMS.has(body) && !explains) ? body : subject;
  } else {
    event = (subject ?? body)!;
    // Without a clear subject, a problem next to a normal status needs a person.
    if (!subject && PROBLEMS.has(event)) conflict = bodyEvents.some((e) => !PROBLEMS.has(e) && STAGE[e] >= STAGE.pickup_ready);
  }
  if (conflict) return { event, confidence: "low", conflict };
  const support = new Set(real.filter((e) => e.event === event).map((e) => e.text)).size;
  const inSubject = real.some((e) => e.source === "subject" && e.event === event);
  return { event, confidence: inSubject || support > 1 ? "high" : "medium", conflict };
}

function refinedBy(from: KnownEvent, to: KnownEvent, seen = new Set<KnownEvent>()): boolean {
  if (seen.has(from)) return false;
  seen.add(from);
  return (REFINES[from] ?? []).some((next) => next === to || refinedBy(next, to, seen));
}

/** The language with the most typical words comes first. Czech and Slovak share many phrases, so a phrase alone does not tell. */
export function sortByLanguage(lines: string[], rules: CompiledRules[]): { language: Language | null; rules: CompiledRules[] } {
  const tokens = lines.slice(0, 200).flatMap(tokenize);
  const scored = rules.map((rule) => ({ rule, score: findAll(tokens, rule.words).length })).sort((a, b) => b.score - a.score);
  return { language: scored[0] && scored[0].score > 0 ? scored[0].rule.language : null, rules: scored.map((s) => s.rule) };
}
