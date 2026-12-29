import { describe, expect, it } from "vitest";
import { Chess } from "@isputnik/games-engine";
import { thinkTime } from "../src/games/chess/thinkTime";

const replay = (moves: string[]) => Chess.replay(moves.map((m) => ({ from: m.slice(0, 2), to: m.slice(2, 4) })));
const opening = replay(["e2e4"]);
const middle = replay(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "d2d3"]);

describe("the computer's thinking time", () => {
  it("is long enough to see, and longer once there is more to think about", () => {
    expect(thinkTime(opening, null, () => 0)).toBe(1200);
    expect(thinkTime(middle, null, () => 0)).toBeGreaterThan(1900);
    expect(thinkTime(middle, null, () => 1)).toBeLessThanOrEqual(3400);
  });

  it("does not think its clock away", () => {
    expect(thinkTime(middle, 60_000, () => 1)).toBe(1800);
    expect(thinkTime(middle, 3_000, () => 1)).toBe(250);
  });
});
