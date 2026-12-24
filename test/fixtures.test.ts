import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseShipmentEmail, type EmailInput, type ShipmentEmail } from "../src/index.ts";

interface Fixture { name: string; email: EmailInput; expect: Record<string, unknown> }

const read: Record<string, (r: ShipmentEmail) => unknown> = {
  event: (r) => r.event,
  confidence: (r) => r.confidence,
  language: (r) => r.language,
  carrier: (r) => r.carrier?.id ?? null,
  trackingNumbers: (r) => r.trackingNumbers.map((n) => n.value),
  pickupCode: (r) => r.pickupCode?.value ?? null,
  deadline: (r) => r.pickupDeadline?.date ?? null,
  deadlineText: (r) => r.pickupDeadline?.text ?? null,
  time: (r) => r.pickupDeadline?.time ?? null,
  pickupPoint: (r) => r.pickupPoint?.value ?? null,
  warnings: (r) => r.warnings,
  needsReview: (r) => r.needsReview,
};

const folder = new URL("../fixtures/", import.meta.url);
for (const file of readdirSync(folder).filter((f) => f.endsWith(".json"))) {
  for (const fixture of JSON.parse(readFileSync(new URL(file, folder), "utf8")) as Fixture[]) {
    test(`${file.replace(".json", "")}: ${fixture.name}`, () => {
      const result = parseShipmentEmail(fixture.email);
      const actual = Object.fromEntries(Object.keys(fixture.expect).map((key) => {
        const reader = read[key];
        assert.ok(reader, `Unknown key "${key}" in the fixture`);
        return [key, reader(result)];
      }));
      assert.deepEqual(actual, fixture.expect);
    });
  }
}
