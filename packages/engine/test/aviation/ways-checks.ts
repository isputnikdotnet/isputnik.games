import assert from "node:assert/strict";
import { test } from "vitest";
import type { Choice } from "../../src/aviation/airline/founding.ts";
import { makingIn } from "../../src/aviation/airline/world.ts";
import { sensible, worth, type Way } from "./player.ts";

/** Nine years with and without makers: every way wins, and none is the only one.
 *  One airline a file, so that they run beside each other. */
export function checkWays(country: string, city: string, backer: string): void {
  const choice = { country, city, backer, extras: [] } as Choice;
  const value = (how: Way): number => { const { state } = sensible(choice, 9, undefined, how); assert.ok(!state.closed, `${how} went bankrupt`); return worth(state, country); };
  let alone: number | undefined;
  for (const way of (makingIn(country) ? ["early", "share", "maker"] : ["early", "share"]) as Way[]) test(`${country}: ${way} is a way to win, not the only one`, () => {
    const plain = (alone ??= value("none"));
    const other = value(way);
    assert.ok(plain > 200, `flying alone: ${plain}`);
    assert.ok(other > plain * 0.6 && other < plain * 2.6, `${way} ${Math.round(other)} against ${Math.round(plain)}`);
  });
}
