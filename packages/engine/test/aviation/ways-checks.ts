import assert from "node:assert/strict";
import { test } from "vitest";
import type { Choice } from "../../src/aviation/airline/founding.ts";
import { sensible, worth, type Way } from "./player.ts";

/** One game can be lucky or not: what counts is how three of them end on average. */
const SEEDS = [undefined, 81, 82];
/** Six whole games a test: over a minute and a half on a busy computer. */
const PATIENCE = 240_000;
/** Nine years with and without the new company: every way wins, and none is the only one.
 *  One airline a file, so that they run beside each other. */
export function checkWays(country: string, city: string, backer: string): void {
  const choice = { country, city, backer, extras: [] } as Choice;
  const value = (how: Way): number => { return SEEDS.reduce<number>((sum, seed) => { const { state } = sensible(choice, 9, seed, how); assert.ok(!state.closed, `${how} went bankrupt`); return sum + worth(state, country); }, 0) / SEEDS.length; };
  let alone: number | undefined;
  for (const way of ["early", "maker"] as Way[]) test(`${country}: ${way} is a way to win, not the only one`, () => {
    const plain = (alone ??= value("none"));
    const other = value(way);
    assert.ok(plain > 200, `flying alone: ${plain}`);
    assert.ok(other > plain * 0.6 && other < plain * 2.6, `${way} ${Math.round(other)} against ${Math.round(plain)}`);
  }, PATIENCE);
}
