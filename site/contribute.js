// Turns a sentence from an e-mail into one file for the repository. Used by the page and by the tests.
"use strict";
(() => {
  const MAX_GAP = 5; // The same as in src/phrases.ts
  const GITHUB_NAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
  const EMAIL = /[\p{L}\d.+_-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu;
  const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;

  const words = (text) => [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));

  /** Replaces links, addresses, long numbers and codes. Names cannot be found this way, a person has to look. */
  const anonymize = (text) => text
    .replace(LINK, "https://example.com")
    .replace(EMAIL, "info@example.com")
    .replace(/\d(?:[ /-]?\d){4,}/g, (number) => number.replace(/\d/g, "0"))
    .replace(/[\p{L}\p{N}]+/gu, (word) => {
      if (!/\d/.test(word) || word.length < 3) return word;
      return word.replace(/\d/g, "0").replace(/\p{L}/gu, "X");
    });

  /** True when the text still holds something that anonymize() would replace. */
  const isPrivate = (text) => anonymize(text) !== text;

  const GREETING = /^(?:dobrý de[nň]|ahoj|vážen\p{L}+|mil[ýáé]|dzień dobry|cześć|szanown\p{L}+|szia|helló|kedves|tisztelt|hello|hi|hey|dear|good (?:morning|afternoon|day))(?!\p{L})[^,!]{0,40}[,!]\s*/iu;
  const NAME_AFTER = /^(?:\p{Ll}+\s)?\p{Lu}\p{L}+(?:\s\p{Lu}\p{L}+)?[,!]\s*/u;

  /** "Dobrý den, paní Nováková, vaše zásilka…" becomes "vaše zásilka…". A greeting is where the name usually stands. */
  function withoutGreeting(sentence) {
    const rest = sentence.replace(GREETING, "");
    if (rest === sentence) return sentence;
    const body = rest.replace(NAME_AFTER, "");
    return body || sentence;
  }

  /** Words written with a capital letter inside a sentence: names, shops and places. */
  const possibleNames = (text) => words(text).filter((word, index) =>
    index > 0 && /^\p{Lu}\p{Ll}/u.test(word.text) && !/[.!?:]\s*$/.test(text.slice(0, word.start))).map((word) => word.text);

  /** Joins the marked words. Null when there are more than five other words between two of them. */
  function phraseFrom(text, marked) {
    const all = words(text);
    const chosen = [...marked].sort((a, b) => a - b);
    let phrase = "";
    for (const [i, position] of chosen.entries()) {
      const gap = i ? position - chosen[i - 1] - 1 : 0;
      if (gap > MAX_GAP) return null;
      phrase += (i ? (gap ? " ... " : " ") : "") + all[position].text.toLowerCase();
    }
    return phrase;
  }

  const slug = (phrase) => phrase.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z\d]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "") || "sentence";

  /** The folder gives the language, so it is not repeated inside. */
  const fileFor = ({ language, event, phrase, example, by }) => ({
    path: `sentences/${language}/${slug(phrase)}.json`,
    content: `${JSON.stringify({ event, phrase, example, ...(by && { by }) }, null, 2)}\n`,
  });

  /**
   * Three links that work for a stranger. The usual ".../new/main" on the project itself does not:
   * since autumn 2026 its button "Fork this repository" answers with an error 422.
   */
  function links({ path, content }, { phrase, event, by }) {
    const q = encodeURIComponent;
    const title = `Add a sentence: ${phrase}`;
    const text = `**${phrase}** means \`${event}\`.\n\nMade on https://hanzs.github.io/carrier-mail/. Checked there: all known e-mails still read the same, and the example names nobody.`;
    return {
      save: `https://github.com/${by}/carrier-mail/new/main?filename=${q(path)}&value=${q(content)}`,
      pull: `https://github.com/Hanzs/carrier-mail/compare/main...${by}:carrier-mail:main?expand=1&title=${q(title)}&body=${q(text)}`,
      message: `https://github.com/Hanzs/carrier-mail/issues/new?title=${q(title)}&body=${q(`${text}\n\n\`${path}\`\n\n\`\`\`json\n${content}\`\`\`\n`)}`,
    };
  }

  globalThis.Contribute = { GITHUB_NAME, words, withoutGreeting, anonymize, isPrivate, possibleNames, phraseFrom, fileFor, links };
})();
