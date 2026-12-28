import assert from "node:assert/strict";
import { test } from "vitest";
import { TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import { AIRPORTS, STYLES, WISH_LIMITS, suggest, type Airport, type Comfort } from "../../src/aviation/design/suggest.ts";

test("a wish nothing can meet is answered with the nearest, and says what is missing", () => {
  for (const style of STYLES) {
    const { missed, result } = suggest({ kind: "any", passengers: 550, distance: 16000, airport: "small", comfort: "roomy" }, style);
    assert.ok(missed.length > 0 && result.closes);
  }
});

test("a giant is never offered for a small airport, and a small jet is", () => {
  for (const style of STYLES) {
    assert.ok(suggest({ kind: "any", passengers: 500, distance: 15000, airport: "small", comfort: "roomy" }, style).missed.includes("weight"));
    assert.ok(suggest({ kind: "any", passengers: 300, distance: 3000, airport: "small", comfort: "standard" }, style).missed.length > 0);
    for (const [passengers, distance] of [[50, 1500], [100, 2500]] as const) {
      assert.deepEqual(suggest({ kind: "any", passengers, distance, airport: "small", comfort: "standard" }, style).missed, [], `${passengers} ${distance} ${style}`);
    }
  }
});

test("more thrust can't shorten a runway for ever", () => {
  const runs = ["m130", "c220", "c320", "a470"].map((engine) => evaluate({ ...TEMPLATES.narrow, engine }).runway!);
  assert.ok(runs.every((run) => run > 1500), String(runs));
});

test("the ends of every slider give an answer quickly", () => {
  const began = performance.now();
  let count = 0;
  for (const passengers of WISH_LIMITS.passengers) for (const distance of WISH_LIMITS.distance) for (const airport of Object.keys(AIRPORTS) as Airport[]) {
    for (const comfort of ["dense", "roomy"] as Comfort[]) for (const style of STYLES) {
      assert.ok(suggest({ kind: "any", passengers, distance, airport, comfort }, style).result.closes);
      count += 1;
    }
  }
  assert.ok((performance.now() - began) / count < 300);
});
