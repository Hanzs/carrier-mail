// Builds the demo page in five languages into _site/. Run "npm run build" first.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import "../site/stamp.js";

const LANGUAGES = { en: "English", cs: "Čeština", sk: "Slovenčina", pl: "Polski", hu: "Magyar" };
const read = (path) => readFileSync(path, "utf8");
const json = (folder) => (existsSync(folder) ? readdirSync(folder) : []).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(read(`${folder}/${name}`)));
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pathOf = (lang) => (lang === "en" ? "" : `${lang}/`);

rmSync("_site", { recursive: true, force: true });
mkdirSync("_site");

const template = read("site/index.html");
const english = JSON.parse(read("site/lang/en.json"));
for (const lang of Object.keys(LANGUAGES)) {
  // A missing translation falls back to English, so one forgotten line does not break the page.
  const strings = { ...english, ...JSON.parse(read(`site/lang/${lang}.json`)) };
  const base = lang === "en" ? "" : "../";
  const ready = {
    lang, base, path: pathOf(lang),
    alternates: Object.keys(LANGUAGES).map((l) => `<link rel="alternate" hreflang="${l}" href="https://hanzs.github.io/carrier-mail/${pathOf(l)}">`).join("\n"),
    switch: Object.entries(LANGUAGES).map(([l, name]) => (l === lang ? `<b lang="${l}">${name}</b>` : `<a href="${base}${pathOf(l) || (base ? "" : "./")}?lang=${l}" hreflang="${l}" lang="${l}">${name}</a>`)).join(" "),
    strings: JSON.stringify(strings).replace(/</g, "\\u003c"),
  };
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (key in ready) return ready[key];
    if (key in strings) return escape(strings[key]);
    throw new Error(`site/index.html uses {{${key}}}, which is not in site/lang/en.json`);
  });
  mkdirSync(`_site/${pathOf(lang)}`, { recursive: true });
  writeFileSync(`_site/${pathOf(lang)}index.html`, html);
}

for (const file of ["style.css", "app.js", "contribute.js", "stamp.js", "share.png"]) if (existsSync(`site/${file}`)) copyFileSync(`site/${file}`, `_site/${file}`);
copyFileSync("dist/carrier-mail.js", "_site/carrier-mail.js");
copyFileSync("dist/n8n-workflow.json", "_site/n8n-workflow.json");

// Invented e-mails from the tests. The page checks a new sentence against them before it goes to GitHub.
const sentences = Object.keys(LANGUAGES).flatMap((lang) => json(`sentences/${lang}`));
const known = [...json("fixtures").flat().map(({ email }) => email), ...sentences.map(({ example }) => ({ text: example }))];
const people = {};
for (const { by } of [...sentences, ...json("carriers")]) if (by) people[by] = (people[by] ?? 0) + 1;
writeFileSync("_site/known.js", `globalThis.KNOWN = ${JSON.stringify(known)};\nglobalThis.PEOPLE = ${JSON.stringify(people)};\n`);

// The same wall of stamps for the readme.
const names = Object.entries(people).sort((a, b) => b[1] - a[1]);
const columns = 9;
const rows = Math.ceil(names.length / columns);
writeFileSync("_site/stamps.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.min(names.length, columns) * 90}" height="${rows * 110}">${names.map(([name, count], i) => globalThis.stamp(name, count, { x: (i % columns) * 90, y: Math.floor(i / columns) * 110 })).join("")}</svg>`);
console.log(`_site: ${Object.keys(LANGUAGES).length} languages, ${known.length} known e-mails, ${names.length} people`);
