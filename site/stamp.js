// Draws a postage stamp from a GitHub name. The same name always gives the same stamp, the number says how many sentences the person added.
"use strict";
(() => {
  const INKS = ["#0b3d91", "#b3131b", "#17603a", "#5a2a82", "#7a4306", "#0f5c6e"];

  function numbers(name) {
    let seed = 2166136261;
    for (const char of name.toLowerCase()) seed = Math.imul(seed ^ char.codePointAt(0), 16777619);
    return (max) => {
      seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
      seed ^= seed >>> 13;
      return (seed >>> 0) % max;
    };
  }

  const PATTERNS = [
    () => Array.from({ length: 12 }, (_, i) => `<path d="M4 ${12 + i * 8}q9-5 18 0t18 0 18 0 18 0"/>`).join(""),
    () => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<path d="M40 50L${(40 + 80 * Math.cos(a)).toFixed(1)} ${(50 + 80 * Math.sin(a)).toFixed(1)}"/>`; }).join(""),
    () => Array.from({ length: 22 }, (_, i) => `<path d="M${-90 + i * 9} 100l100-100"/>`).join(""),
    () => [14, 24, 34, 44, 54].map((r) => `<circle cx="40" cy="50" r="${r}"/>`).join(""),
    () => Array.from({ length: 10 }, (_, i) => `<path d="M${4 + i * 8} 0v100M0 ${10 + i * 8}h80"/>`).join(""),
  ];

  const parcel = (x, y, w, h, across, down, ink) =>
    `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" fill="#fff"/><path d="M${(w * across).toFixed(1)} 0v${h}M0 ${(h * down).toFixed(1)}h${w}" stroke="${ink}" stroke-width="3"/></g>`;

  /** `edge` is the colour behind the stamp, the perforation is drawn with it. */
  globalThis.stamp = (name, count = 1, { edge = "#fff", x = 0, y = 0 } = {}) => {
    const safe = name.replace(/[^a-z\d-]/gi, "").slice(0, 39);
    const next = numbers(safe || "stamp");
    const ink = INKS[next(INKS.length)];
    const pattern = PATTERNS[next(PATTERNS.length)]();
    const w = 30 + next(14), h = 20 + next(12), top = 76 - h;
    const w2 = 14 + next(12), h2 = 12 + next(8);
    const left = 10 + next(60 - w);
    const id = `s${safe.toLowerCase()}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" x="${x}" y="${y}" width="80" height="100" viewBox="0 0 80 100" role="img" aria-label="${safe}">`
      + `<clipPath id="${id}"><rect x="6" y="6" width="68" height="88"/></clipPath><rect width="80" height="100" fill="${ink}"/>`
      + `<g clip-path="url(#${id})" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.4">${pattern}</g>`
      + parcel(left, top, w, h, 0.3 + next(5) / 10, 0.3 + next(4) / 10, ink)
      + `<path d="M${left} ${top}h${w}" stroke="${ink}" stroke-width="2"/>`
      + parcel(left + next(w - w2 + 1), top - h2, w2, h2, 0.5, 0.45, ink)
      + `<rect x="6" y="76" width="68" height="18" fill="${ink}"/>`
      + `<path d="M0 0h80v100H0z" fill="none" stroke="${edge}" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 10"/>`
      + `<text x="11" y="24" fill="#fff" stroke="${ink}" stroke-width="4" paint-order="stroke" font-family="Helvetica Neue,Helvetica,Arial,Liberation Sans,sans-serif" font-size="19" font-weight="800">${Number(count) || 1}</text>`
      + `<text x="40" y="88" fill="#fff" text-anchor="middle" font-family="Helvetica Neue,Helvetica,Arial,Liberation Sans,sans-serif" font-size="${Math.min(9.5, 100 / Math.max(safe.length, 1)).toFixed(1)}" font-weight="700">${safe}</text></svg>`;
  };
})();
