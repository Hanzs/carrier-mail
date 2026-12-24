import { normalize, type Token } from "./text.ts";

/**
 * Phrase syntax used in rules/*.json:
 *   "ready for pickup"      these words next to each other (case and accents do not matter)
 *   "pripraven* k"          * at the end of a word = any ending
 *   "doručen~ na"           ~ = the word itself or with one ending a, e, o, y: doručen, doručena, doručeno, doručeny.
 *                           Not "doručení". Use it for things that have happened, not for nouns.
 *   "parcel|package"        one of the words
 *   "parcel ... delivered"  up to MAX_GAP other words in between
 */
const MAX_GAP = 5;

interface Word {
  text: string;
  ending: "none" | "any" | "participle";
}

type Part = { gap: true } | { gap: false; options: Word[] };

export interface Phrase {
  source: string;
  /** Who added it. */
  by?: string;
  parts: Part[];
}

export function compile(source: string): Phrase {
  const parts = source.trim().split(/\s+/).map((word): Part => {
    if (word === "..." || word === "…") return { gap: true };
    const options = word.split("|").map((option): Word => {
      const ending = option.endsWith("*") ? "any" : option.endsWith("~") ? "participle" : "none";
      const text = normalize(ending === "none" ? option : option.slice(0, -1));
      if (!text || text.includes(" ")) throw new Error(`Invalid word "${option}" in phrase "${source}"`);
      return { text, ending };
    });
    return { gap: false, options };
  });
  if (parts.length === 0 || parts[0]!.gap || parts.at(-1)!.gap) throw new Error(`Phrase "${source}" must start and end with a word`);
  return { source, parts };
}

function fits(word: string, { text, ending }: Word): boolean {
  if (ending === "any") return word.startsWith(text);
  return word === text || (ending === "participle" && word.length === text.length + 1 && word.startsWith(text) && "aeoy".includes(word.at(-1)!));
}

/** Returns the positions of the words of the phrase, or null. */
function matchAt(tokens: Token[], position: number, parts: Part[], index: number): number[] | null {
  if (index === parts.length) return [];
  const part = parts[index]!;
  if (part.gap) {
    for (let skip = 0; skip <= MAX_GAP; skip++) {
      const words = matchAt(tokens, position + skip, parts, index + 1);
      if (words) return words;
    }
    return null;
  }
  const token = tokens[position];
  if (!token || !part.options.some((option) => fits(token.norm, option))) return null;
  const rest = matchAt(tokens, position + 1, parts, index + 1);
  return rest && [position, ...rest];
}

export interface Match {
  phrase: Phrase;
  start: number;
  end: number;
  /** Positions of the words themselves, without the words in a gap. */
  words: number[];
}

export function findAll(tokens: Token[], phrases: Phrase[]): Match[] {
  const matches: Match[] = [];
  for (const phrase of phrases) {
    for (let start = 0; start < tokens.length; start++) {
      const words = matchAt(tokens, start, phrase.parts, 0);
      if (words) matches.push({ phrase, start, end: words.at(-1)! + 1, words });
    }
  }
  return matches;
}
