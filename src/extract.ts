import { findDate, toIso } from "./dates.ts";
import { findAll, type Phrase } from "./phrases.ts";
import { normalize, sentences, tokenize, type Token } from "./text.ts";
import type { Deadline, Extracted } from "./types.ts";

export interface Labels { pickupCode: Phrase[]; pickupDeadline: Phrase[]; pickupPoint: Phrase[]; months: Record<string, number>; days: Record<string, number> }

const compact = (value: string) => value.replace(/[\s\u00a0-]+/g, "").toUpperCase();

/** "Kód pro vyzvednutí zásilky" and "K vyzvednutí nejpozději dne" with the value on the next line: up to two words may follow the label. */
function endsWithLabel(line: string, tokens: Token[], end: number): boolean {
  return tokens.length - end <= 2 && !/[\d.!]/.test(line.slice(tokens[end - 1]!.end));
}

/** 3 to 10 letters or digits with at least one digit. "123 456" is one code, "4821 25" is not. */
function codeAt(line: string, from: number): string | null {
  const tokens = tokenize(line);
  const mixed = (raw: string) => /^(?=.*\d)(?=.*[a-z])[0-9a-z]{5,8}$/.test(raw);
  for (let i = from; i < Math.min(tokens.length, from + 3); i++) {
    const raw = line.slice(tokens[i]!.start, tokens[i]!.end);
    // "25. 12." or "10:40" right after the label is a date or time, not a code.
    if (/^\s?[.:/]\s?\d/.test(line.slice(tokens[i]!.end)) && /^\d{1,2}$/.test(raw)) return null;
    // "Heslo je KQTRW": capitals only count as a code at the end of an otherwise normal sentence.
    if (from > 0 && /^[A-Z]{4,8}$/.test(raw) && !/[\p{L}\d]/u.test(line.slice(tokens[i]!.end)) && /\p{Ll}/u.test(line)) return raw;
    // "Kód: b9ahh7": small letters only directly after the label.
    if (from > 0 && i === from && mixed(raw) && /:\s*$/.test(line.slice(0, tokens[i]!.start))) return raw;
    if (!/\d/.test(raw) || raw !== raw.toUpperCase()) continue;
    let end = tokens[i]!.end;
    if (/^\d{3}$/.test(raw)) {
      for (let j = i + 1; j < tokens.length && /^[ \u00a0-]$/.test(line.slice(end, tokens[j]!.start)) && /^\d{3}$/.test(line.slice(tokens[j]!.start, tokens[j]!.end)); j++) end = tokens[j]!.end;
    }
    const code = line.slice(tokens[i]!.start, end);
    return /^[0-9A-Z]{3,10}$/.test(compact(code)) ? code : null;
  }
  return null;
}

/** Some e-mails show the code as one character per line. */
function spelledCode(lines: string[]): string | null {
  const end = lines.findIndex((line) => !/^[0-9A-Z]$/.test(line));
  const code = lines.slice(0, end === -1 ? undefined : end).join("");
  return code.length >= 4 && code.length <= 10 && /\d/.test(code) ? code : null;
}

export function findPickupCodes(lines: string[], labels: Labels, notCodes: string[]): Extracted[] {
  const found = new Map<string, Extracted>();
  const banned = notCodes.map(compact);
  lines.forEach((line, index) => {
    const tokens = tokenize(line);
    for (const label of findAll(tokens, labels.pickupCode)) {
      const next = lines[index + 1];
      const inline = codeAt(line, label.end);
      const code = inline ?? (next && endsWithLabel(line, tokens, label.end) ? (spelledCode(lines.slice(index + 1, index + 12)) ?? codeAt(next, 0)) : null);
      if (!code || banned.some((b) => b === compact(code) || b.includes(compact(code)))) continue;
      if (!found.has(compact(code))) found.set(compact(code), { value: code, evidence: inline ? line : `${line}\n${next}` });
    }
  });
  return [...found.values()];
}

const DAY = 86_400_000;

/** "dnes do 23:59", "zítra": the carriers here all use Central European time. */
function relativeDay(text: string, days: Record<string, number>, receivedAt: Date | null): Omit<Deadline, "evidence"> | null {
  for (const token of tokenize(text)) {
    const word = Object.keys(days).find((day) => normalize(day) === token.norm);
    if (word === undefined) continue;
    const time = /^\D{0,12}?(\d{1,2}):(\d{2})/.exec(text.slice(token.end));
    return {
      text: text.slice(token.start, token.end),
      date: receivedAt ? new Date(receivedAt.getTime() + days[word]! * DAY).toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" }) : null,
      time: time ? `${time[1]!.padStart(2, "0")}:${time[2]}` : null,
    };
  }
  return null;
}

const DAYS = /(?<!\d)\d{1,2}\s?(?:pracovn\p{L}+\s|kalend\p{L}+\s)?(?:dn[ůíyi]|dní|dni|napig|nap|days?)(?!\p{L})/iu;

export function findDeadline(lines: string[], labels: Labels, receivedAt: Date | null): Deadline | null {
  let daysOnly: Deadline | null = null;
  for (const [index, line] of lines.entries()) {
    for (const sentence of sentences(line)) {
      const tokens = tokenize(sentence);
      for (const label of findAll(tokens, labels.pickupDeadline)) {
        const from = tokens[label.end - 1]!.end;
        // The date can stand on the next line, sometimes after the name of the day.
        const next = endsWithLabel(sentence, tokens, label.end) ? lines.slice(index + 1, index + 3) : [];
        if (next[0] && (/\d/.test(next[0]) || next[0].length > 20)) next.length = 1;
        const after = next.length ? next.join("\n") : sentence.slice(from, from + 60);
        const evidence = [sentence, ...next].join("\n");
        const date = findDate(after, labels.months);
        if (date) return { text: date.text, date: toIso(date, receivedAt), time: date.time, evidence };
        const relative = relativeDay(sentence.slice(tokens[label.start]!.start, from + 25), labels.days, receivedAt);
        if (relative) return { ...relative, evidence: sentence };
        const days = DAYS.exec(after);
        if (days && !daysOnly) daysOnly = { text: days[0], date: null, time: null, evidence };
      }
    }
  }
  return daysOnly;
}

/** Only a real label counts ("Výdejní místo: …" or a line of its own), never a sentence that mentions a pickup point. */
export function findPickupPoint(lines: string[], labels: Labels): Extracted | null {
  for (const [index, line] of lines.entries()) {
    const tokens = tokenize(line);
    for (const label of findAll(tokens, labels.pickupPoint)) {
      if (label.start > 1) continue;
      const rest = line.slice(tokens[label.end - 1]!.end);
      const inline = /^\s*[:–-]\s*(\S.*)$/u.exec(rest)?.[1]?.trim();
      if (inline) return { value: inline, evidence: line };
      if (!/^\s*:?\s*$/.test(rest)) continue;
      const block: string[] = [];
      for (const next of lines.slice(index + 1, index + 4)) {
        if (/:/.test(next) || next.length > 80 || /[.!?]$/.test(next)) break;
        block.push(next);
      }
      if (block.length && normalize(block[0]!)) return { value: block.join(", "), evidence: [line, ...block].join("\n") };
    }
  }
  return null;
}
