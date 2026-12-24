import { normalize } from "./text.ts";

export interface ParsedDate {
  /** Exact excerpt. */
  text: string;
  day: number;
  month: number;
  year: number | null;
  time: string | null;
}

const TIME = String.raw`(?:[\s,]*(?:v|o|do|at|by|godz\.?|hod\.?|-ig)?\s*(\d{1,2}):(\d{2}))?`;
const NUMERIC = new RegExp(String.raw`(?<![\d.])(\d{1,2})\s?[./]\s?(\d{1,2})(?:\s?[./]\s?(\d{4})?)?(?!\d|\.\d)${TIME}`, "u");
const ISO = new RegExp(String.raw`(?<!\d)(\d{4})\s?[-.]\s?(\d{1,2})\s?[-.]\s?(\d{1,2})\.?(?!\d)${TIME}`, "u");
const DAY_NAME = new RegExp(String.raw`(?<![\d.])(\d{1,2})\.?\s+(\p{L}{3,})\.?(?:\s+(\d{4}))?${TIME}`, "u");
const NAME_DAY = new RegExp(String.raw`(\p{L}{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\.?(?:,?\s+(\d{4}))?(?![\d:])${TIME}`, "u");

const valid = (day: number, month: number) => month >= 1 && month <= 12 && day >= 1 && day <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;

function clock(hours?: string, minutes?: string): string | null {
  if (hours === undefined || minutes === undefined || Number(hours) > 23 || Number(minutes) > 59) return null;
  return `${hours.padStart(2, "0")}:${minutes}`;
}

/** Month names are given as the beginning of the word ("prosin"), or as a whole word with "=" ("=pro"). */
function monthNumber(word: string, months: Record<string, number>, standsAlone: boolean): number | null {
  const name = normalize(word);
  let best: { length: number; month: number } | null = null;
  for (const [key, month] of Object.entries(months)) {
    const exact = key.startsWith("=");
    const text = exact ? key.slice(1) : key;
    if (exact ? name !== text || !standsAlone : !name.startsWith(text)) continue;
    if (!best || text.length > best.length) best = { length: text.length, month };
  }
  return best?.month ?? null;
}

/** Finds the first date in the text. */
export function findDate(text: string, months: Record<string, number>): ParsedDate | null {
  const found: (ParsedDate & { index: number })[] = [];
  const add = (match: RegExpExecArray | null, day: number, month: number | null, year: string | undefined, hours?: string, minutes?: string) => {
    if (!match || month === null || !valid(day, month)) return;
    found.push({ index: match.index, text: match[0].trim().replace(/[,\s]+$/, ""), day, month, year: year ? Number(year) : null, time: clock(hours, minutes) });
  };
  const iso = ISO.exec(text);
  if (iso) add(iso, Number(iso[3]), Number(iso[2]), iso[1], iso[4], iso[5]);
  const numeric = NUMERIC.exec(text);
  if (numeric) add(numeric, Number(numeric[1]), Number(numeric[2]), numeric[3], numeric[4], numeric[5]);
  const dayName = DAY_NAME.exec(text);
  if (dayName) {
    const rest = text.slice(dayName.index + dayName[0].length).trim();
    const alone = dayName[4] !== undefined || rest === "" || /^[.,;]/.test(rest);
    add(dayName, Number(dayName[1]), monthNumber(dayName[2]!, months, alone), dayName[3], dayName[4], dayName[5]);
  }
  const nameDay = NAME_DAY.exec(text);
  if (nameDay) add(nameDay, Number(nameDay[2]), monthNumber(nameDay[1]!, months, false), nameDay[3], nameDay[4], nameDay[5]);
  found.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  const first = found[0];
  if (!first) return null;
  const { index: _index, ...date } = first;
  return date;
}

/** Fills in a missing year: a deadline is never before the e-mail itself, so "2. 1." in December means next year. */
export function toIso(date: ParsedDate, receivedAt: Date | null): string | null {
  let year = date.year;
  if (year === null) {
    if (!receivedAt) return null;
    year = receivedAt.getUTCFullYear();
    const dayBefore = receivedAt.getTime() - 86_400_000;
    if (Date.UTC(year, date.month - 1, date.day, 23, 59) < dayBefore) year++;
  }
  const check = new Date(Date.UTC(year, date.month - 1, date.day));
  if (check.getUTCMonth() !== date.month - 1) return null;
  return check.toISOString().slice(0, 10);
}
