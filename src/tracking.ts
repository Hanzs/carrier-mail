import { compile, findAll, type Phrase } from "./phrases.ts";
import { normalize, tokenize } from "./text.ts";
import type { CarrierMatch, CarrierRules, TrackingNumber } from "./types.ts";

interface Format { carrier: string; regex: RegExp; distinctive: boolean; checksum?: "s10" }

export interface CompiledCarrier { id: string; name: string; aliases: Phrase[]; domains: string[]; formats: Format[] }

export function compileCarrier(rules: CarrierRules): CompiledCarrier {
  return {
    id: rules.id, name: rules.name, domains: rules.domains.map((d) => d.toLowerCase()), aliases: rules.aliases.map((a) => compile(normalize(a))),
    formats: rules.trackingNumbers.map((t) => ({ carrier: rules.id, regex: new RegExp(`^(?:${t.pattern})$`), distinctive: t.distinctive, ...(t.checksum ? { checksum: t.checksum } : {}) })),
  };
}

/** Check digit of the UPU S10 standard, used by postal operators (RR 123 456 785 CZ). */
export function validS10(value: string): boolean {
  const digits = /^[A-Z]{2}(\d{8})(\d)[A-Z]{2}$/.exec(value);
  if (!digits) return false;
  const sum = [8, 6, 4, 2, 3, 5, 9, 7].reduce((total, weight, i) => total + weight * Number(digits[1]![i]), 0);
  const check = 11 - (sum % 11);
  return Number(digits[2]) === (check === 10 ? 0 : check === 11 ? 5 : check);
}

const fits = (value: string, format: Format) => format.regex.test(value) && (format.checksum !== "s10" || validS10(value));

const MAX_GROUPS = 7;

/** Joins groups separated by one space ("Z 123 4567 890") starting at the given token. */
function* groups(line: string, tokens: { start: number; end: number }[], from: number): Generator<{ value: string; raw: string; to: number }> {
  for (let to = from; to < Math.min(tokens.length, from + MAX_GROUPS); to++) {
    if (to > from && !/^[ \u00a0-]$/.test(line.slice(tokens[to - 1]!.end, tokens[to]!.start))) return;
    const raw = line.slice(tokens[from]!.start, tokens[to]!.end);
    if (raw !== raw.toUpperCase()) return;
    yield { value: raw.replace(/[\s\u00a0-]+/g, ""), raw, to };
  }
}

export function findTrackingNumbers(lines: string[], labels: Phrase[], carriers: CompiledCarrier[], sender?: CompiledCarrier, otherLabels: Phrase[] = []): TrackingNumber[] {
  const formats = carriers.flatMap((c) => c.formats);
  // Fourteen digits can be anything, but in an e-mail from DPD they are a parcel number.
  const certain = formats.filter((f) => f.distinctive || f.carrier === sender?.id);
  const found = new Map<string, TrackingNumber>();
  const add = (number: TrackingNumber) => { if (!found.has(number.value)) found.set(number.value, number); };

  lines.forEach((line, index) => {
    const tokens = tokenize(line);
    const others = findAll(tokens, otherLabels).map((m) => m.end);
    for (let from = 0; from < tokens.length; from++) {
      const isOther = others.some((end) => from >= end && from - end <= 2);
      for (const { value } of groups(line, tokens, from)) {
        const format = certain.find((f) => (f.distinctive || !isOther) && fits(value, f));
        if (format) add({ value, carrier: format.carrier, basis: "format", evidence: line });
      }
    }
    for (const label of findAll(tokens, labels)) {
      const inline = labelled(line, label.end);
      const next = lines[index + 1];
      const hit = inline ?? (label.end === tokens.length && next ? labelled(next, 0) : null);
      if (!hit || [...found.keys()].some((known) => known.includes(hit) || hit.includes(known))) continue;
      // Several carriers may use the same shape. Then only the sender can tell which one it is.
      const possible = new Set(formats.filter((f) => fits(hit, f)).map((f) => f.carrier));
      const carrier = sender && possible.has(sender.id) ? sender.id : possible.size === 1 ? [...possible][0]! : null;
      add({ value: hit, carrier, basis: "label", evidence: inline ? line : `${line}\n${next}` });
    }
  });
  return [...found.values()];
}

/** The number right after a label. At most two short words ("je", "vaší zásilky") may stand in between. */
function labelled(line: string, from: number): string | null {
  const tokens = tokenize(line);
  for (let start = from; start < Math.min(tokens.length, from + 3); start++) {
    let best: string | null = null;
    for (const { value, raw } of groups(line, tokens, start)) {
      const digits = value.replace(/\D/g, "").length;
      // A group of plain digits after a complete number is probably something else (a date, a price).
      if (/\s/.test(raw) && best && best.length >= 10) break;
      if (value.length >= 8 && value.length <= 30 && digits >= 6) best = value;
    }
    if (best) return best;
  }
  return null;
}

export function senderDomain(from: string): string {
  return /@([a-z0-9.-]+\.[a-z]{2,})/i.exec(from)?.[1]?.toLowerCase() ?? "";
}

/** By the address, or by the name when a marketplace forwards the e-mail: "FOXPOST (via Allegro) <…@allegromail.com>". */
export function findSender(from: string, carriers: CompiledCarrier[]): CompiledCarrier | undefined {
  const domain = senderDomain(from);
  const name = tokenize(from.replace(/<[^>]*>|\S+@\S+/g, " "));
  return carriers.find((c) => c.domains.some((d) => domain === d || domain.endsWith(`.${d}`))) ?? carriers.find((c) => findAll(name, c.aliases).length);
}

export function findCarrier(bySender: CompiledCarrier | undefined, lines: string[], numbers: TrackingNumber[], carriers: CompiledCarrier[]): CarrierMatch | null {
  const pick = (carrier: CompiledCarrier | undefined, basis: CarrierMatch["basis"]) => (carrier ? { id: carrier.id, name: carrier.name, basis } : null);
  const byNumber = new Set(numbers.filter((n) => n.basis === "format").map((n) => n.carrier));
  // Two carriers in one e-mail (hand-over abroad): the sender decides, otherwise the first number.
  if (bySender && (byNumber.size !== 1 || byNumber.has(bySender.id))) return pick(bySender, "sender");
  if (byNumber.size) return pick(carriers.find((c) => c.id === [...byNumber][0]), "tracking_number");
  const mentioned = new Set<CompiledCarrier>();
  for (const line of lines) {
    const tokens = tokenize(line);
    for (const carrier of carriers) if (findAll(tokens, carrier.aliases).length) mentioned.add(carrier);
  }
  return mentioned.size === 1 ? pick([...mentioned][0], "text") : null;
}
