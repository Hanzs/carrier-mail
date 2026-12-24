// Collects carriers/*.json and sentences/<language>/*.json into one module, so a new carrier or sentence is just one new file.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const LANGUAGES = ["cs", "sk", "pl", "hu", "en"];
const json = (folder) => (existsSync(folder) ? readdirSync(folder) : []).filter((name) => name.endsWith(".json")).sort().map((name) => {
  const path = `${folder}/${name}`;
  try {
    return { path, data: JSON.parse(readFileSync(path, "utf8")) };
  } catch (error) {
    console.error(`${path} is not valid JSON: ${error.message}\nCompare it with the other files in ${folder}/. A missing or extra comma is the usual reason.`);
    process.exit(1);
  }
});

const carriers = json("carriers").map(({ data }) => data);
const sentences = LANGUAGES.flatMap((language) => json(`sentences/${language}`).map(({ data }) => ({ language, ...data })));

writeFileSync("src/data.generated.ts", `// Made by scripts/data.mjs. Do not edit, it is not in the repository.
import type { CarrierRules, Sentence } from "./types.ts";

export const carriers: CarrierRules[] = ${JSON.stringify(carriers, null, 2)};
export const sentences: Sentence[] = ${JSON.stringify(sentences, null, 2)};
`);
