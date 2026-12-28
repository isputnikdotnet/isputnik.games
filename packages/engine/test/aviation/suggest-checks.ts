import assert from "node:assert/strict";
import { test } from "vitest";
import { LIMITS } from "../../src/aviation/design/catalog.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import { STYLES, suggest, type Comfort, type Suggestion, type Wishes } from "../../src/aviation/design/suggest.ts";

// The same checks over a spread of wishes. Several files each take a share of the
// passengers, because the runner runs files side by side.
export function checkFor(sizes: number[]): void {
  const asked: { wishes: Wishes; answers: Suggestion[] }[] = [];
  for (const passengers of sizes) for (const distance of [500, 2000, 5000, 9000, 13000]) for (const comfort of ["dense", "standard", "roomy"] as Comfort[]) {
    const wishes: Wishes = { kind: "any", passengers, distance, airport: "large", comfort };
    asked.push({ wishes, answers: STYLES.map((style) => suggest(wishes, style)) });
  }

  test("ordinary wishes are met, and what is said about them is true", () => {
    const failed: string[] = [];
    for (const { wishes, answers } of asked) for (const { style, design, result, missed } of answers) {
      const what = `${JSON.stringify(wishes)} ${style}`;
      if (missed.length) failed.push(`${what}: ${missed}`);
      assert.deepEqual(evaluate(design), result, what);
      // Not a far bigger aircraft than was asked for.
      assert.ok(result.cabin.seats <= wishes.passengers * 1.1 + 4, `${what}: ${result.cabin.seats} seats`);
      for (const [key, [low, high]] of Object.entries(LIMITS) as [keyof typeof LIMITS, readonly [number, number]][]) {
        assert.ok(design[key] >= low && design[key] <= high, `${what}: ${key} ${design[key]}`);
      }
    }
    assert.deepEqual(failed, []);
  });

  test("the three are what they are called", () => {
    const wrong: string[] = [];
    let first = 0;
    for (const { wishes, answers } of asked) {
      const [thrifty, fast, simple] = answers.map((answer) => answer.result);
      const least = Math.min(fast!.fuelPerSeat!, simple!.fuelPerSeat!);
      // The search is a walk, not a proof: a hair behind is allowed.
      if (thrifty!.fuelPerSeat! > least * 1.03) wrong.push(`${JSON.stringify(wishes)}: thrifty ${thrifty!.fuelPerSeat} against ${least}`);
      if (thrifty!.fuelPerSeat! <= least + 0.005) first += 1;
      if (fast!.cruiseSpeed <= simple!.cruiseSpeed) wrong.push(`${JSON.stringify(wishes)}: fast is not`);
    }
    console.log(`least fuel in ${first} of ${asked.length}`);
    assert.deepEqual(wrong, []);
  });
}
