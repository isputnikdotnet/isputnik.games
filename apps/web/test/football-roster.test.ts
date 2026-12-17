import { describe, expect, it } from "vitest";
import { Football } from "@isputnik/games-engine";
import { rosterSample } from "../src/games/football/roster";
import { buildReplay } from "../src/games/football/replay";

describe("football roster import", () => {
  it("offers a sample file that passes its own checks and makes a world", () => {
    const sample = rosterSample();
    expect(sample.version).toBe(Football.ROSTER_VERSION);
    // The file goes out as JSON and comes back in the same way.
    const read = JSON.parse(JSON.stringify(sample)) as unknown;
    expect(Football.checkRoster(read)).toEqual([]);
    const world = Football.createWorld(9);
    Football.applyRoster(world, read as Football.Roster);
    expect(world.roster).toEqual({ name: "My league", season: "2025/26" });
  });

  it("puts imported shirt numbers on the 2D pitch, never two alike on a side", () => {
    const world = Football.createWorld(5);
    const clubs = world.clubs.filter((c) => c.tier === 3);
    const fixture = { id: 1, seed: 1, home: clubs[0].id, away: clubs[1].id, competition: "league" } as Football.Fixture;
    const input = Football.matchInput(world, fixture);
    const state = Football.playMatch(input);
    const positionOf = (id: number) => Football.bestPosition(input.players[id]).position;
    // Home shirts: the keeper 1, and two players both given 9: the first in
    // slot order keeps it, the other wears his slot's number.
    const home = input.home.eleven;
    const shirts: Record<number, number> = { [home[0]]: 1, [home[10]]: 9, [home[5]]: 9 };
    const replay = buildReplay(state.log, state.sides, positionOf, (id) => shirts[id]);
    expect(replay.numbers[home[0]]).toBe(1);
    expect(replay.numbers[home[5]]).toBe(9);
    expect(replay.numbers[home[10]]).toBe(11);
    for (const side of [0, 1] as const) {
      const ids = [...state.sides[side].played, ...state.sides[side].slots].filter(Boolean);
      const numbers = [...new Set(ids)].map((id) => replay.numbers[id]);
      expect(numbers.every((n) => n > 0)).toBe(true);
      expect(new Set(numbers).size).toBe(numbers.length);
    }
  });
});
