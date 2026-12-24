// Turns failed tests into a short list for the summary on GitHub, so nobody has to read the log.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const problems = [];
for (const folder of ["carriers", "fixtures", "rules", "site/lang", "sentences"]) {
  for (const file of readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(".json"))) {
    try { JSON.parse(readFileSync(`${folder}/${file}`, "utf8")); } catch (error) {
      problems.push(`**${folder}/${file}**\n\nThis is not valid JSON: ${error.message}. A missing or extra comma is the usual reason.`);
    }
  }
}
for (const block of (existsSync(process.argv[2]) ? readFileSync(process.argv[2], "utf8") : "").split(/^not ok \d+ - /m).slice(1)) {
  const inline = /^  error: (?!\|)'?(.+?)'?$/m.exec(block)?.[1];
  const long = /^  error: \|-\n((?:    .*\n|\n)+)/m.exec(block)?.[1];
  problems.push(`**${block.split("\n", 1)[0]}**\n\n${(inline ?? long ?? "").replace(/^    /gm, "").trim().split("\n\n")[0]}`);
}
console.log(problems.length ? `### What to correct\n\n${problems.join("\n\n")}\n\nNot sure how? Write it in the pull request, we will finish it together.` : "The log above says what went wrong. Not sure? Write it in the pull request.");
