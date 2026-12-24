export interface Token {
  /** Lower case, without diacritics. */
  norm: string;
  start: number;
  end: number;
}

const MAX_LENGTH = 200_000;

const SPECIAL: Record<string, string> = { ł: "l", đ: "d", ø: "o", ß: "ss", æ: "ae", œ: "oe" };

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[łđøßæœ]/g, (c) => SPECIAL[c] ?? c)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function tokenize(value: string): Token[] {
  const tokens: Token[] = [];
  for (const match of value.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
    const norm = normalize(match[0]).replace(/ /g, "");
    if (norm) tokens.push({ norm, start: match.index, end: match.index + match[0].length });
  }
  return tokens;
}

const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", ndash: "–", mdash: "—", hellip: "…",
  bdquo: "„", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", yacute: "ý",
  auml: "ä", euml: "ë", ouml: "ö", uuml: "ü", ocirc: "ô", scaron: "š", oslash: "ø", szlig: "ß",
};

function codePoint(value: number, fallback: string): string {
  return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : fallback;
}

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, body: string) => {
    if (/^#x/i.test(body)) return codePoint(parseInt(body.slice(2), 16), all);
    if (body.startsWith("#")) return codePoint(Number(body.slice(1)), all);
    const known = ENTITIES[body.toLowerCase()];
    if (known === undefined) return all;
    return /^[A-Z]/.test(body) && /\p{L}/u.test(known) ? known.toUpperCase() : known;
  });
}

/** Removes everything the reader cannot see: comments, scripts, styles and tags. */
export function htmlToText(html: string): string {
  const visible = html
    .slice(0, MAX_LENGTH)
    .replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
    .replace(/<(script|style|head|title|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/<\/?(?:p|div|br|tr|td|th|table|li|ul|ol|h[1-6]|section|article|header|footer)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return tidy(decodeEntities(visible));
}

/** Plain text e-mails are often wrapped at a fixed width. Joins a line with the next one when a sentence goes on. */
export function unwrap(text: string): string {
  return tidy(text.slice(0, MAX_LENGTH).replace(/\r\n?/g, "\n").replace(/([^\s.:!?])[ \t]*\n[ \t]*(?=\p{Ll})/gu, "$1 "));
}

function tidy(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/[\u00ad\u034f\u200b-\u200f\u2060\ufeff]+/g, "").replace(/[\s\u00a0]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Splits a line into sentences. "25. 12." and "č. Z 123" stay together. */
export function sentences(line: string): string[] {
  return line
    .split(/(?<=[\p{L}\p{N})][.!?…]|[!?…])\s+(?=\p{Lu}\p{Ll})/gu)
    .map((part) => part.trim())
    .filter(Boolean);
}
