import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// A tracking number leads to a real person. Only obviously invented numbers may be in this repository.
const root = fileURLToPath(new URL("..", import.meta.url));
const skip = new Set(["node_modules", "dist", ".git", "package-lock.json"]);
const invented = /^(Z1234567890|Z0{6}\d{4}|Z9{10}|A0EXAMPL\d{2}|CLFOX0{10,}\d{1,5}|0{8,}\d{1,4}|NR0{8,9}\d{1,2}X|RR12345678[45]CZ|20261224000001|40000000001)$/;

function* files(folder: string): Generator<string> {
  for (const name of readdirSync(folder)) {
    if (skip.has(name)) continue;
    const path = join(folder, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

test("no real tracking numbers, addresses or phone numbers", () => {
  for (const path of files(root)) {
    const text = readFileSync(path, "utf8");
    for (const [number] of text.matchAll(/\b(?:Z[ ]?\d(?:[ ]?\d){9}|A0(?=(?:[A-Z]*\d){2})[0-9A-Z]{8}|CLFOX\d{8,}|\d{24}|\d{14}|\d{11}|[A-Z]{2}\d{10}[A-Z]|[A-Z]{2}\d{9}[A-Z]{2})\b/g)) {
      assert.match(number.replace(/ /g, ""), invented, path);
    }
    assert.doesNotMatch(text, /\+4[238][01]?[ ]?\d{3}[ ]?\d{3}[ ]?\d{3}/, `phone number in ${path}`);
    assert.doesNotMatch(text, /[\w.+-]+@(?:gmail|seznam|outlook|hotmail|icloud)\.\w+/i, `private e-mail address in ${path}`);
  }
});
