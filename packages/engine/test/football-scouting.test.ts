import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

describe("Football scouting", () => {
  it("shows other clubs' players as ranges that hold the truth", () => {
    const world = Football.createWorld(61);
    let offCentre = 0;
    for (const player of Object.values(world.players).slice(0, 400)) {
      const guess = Football.estimate(world, player);
      const level = Football.playerLevel(player);
      expect(guess.level[0]).toBeLessThanOrEqual(level + 0.05);
      expect(guess.level[1]).toBeGreaterThanOrEqual(level - 0.05);
      for (const key of Football.ATTRIBUTES) {
        const value = Math.round(player.attrs[key]);
        expect(guess.attrs[key][0]).toBeLessThanOrEqual(value);
        expect(guess.attrs[key][1]).toBeGreaterThanOrEqual(value);
      }
      if (Math.abs((guess.level[0] + guess.level[1]) / 2 - level) > 0.3) offCentre++;
      // The same look all season.
      expect(Football.estimate(world, player)).toEqual(guess);
    }
    // Not simply centred on the answer.
    expect(offCentre).toBeGreaterThan(100);
  });

  it("knows the member's own players, and others once scouted, for two seasons", () => {
    const world = Football.createWorld(62);
    const clubId = Football.clubOffers(world)[0];
    Football.takeClub(world, clubId);
    const club = Football.clubById(world, clubId);
    expect(Football.isKnown(world, Football.squadOf(world, clubId)[0])).toBe(true);
    const stranger = Object.values(world.players).find((p) => p.club !== clubId)!;
    expect(Football.isKnown(world, stranger)).toBe(false);
    const cash = club.cash;
    const out: Football.LedgerEntry[] = [];
    expect(Football.scout(world, stranger.id, out)).toBe(Football.SCOUT_COST[4]);
    expect(club.cash).toBe(cash - Football.SCOUT_COST[4]);
    expect(out[0]).toMatchObject({ club: clubId, kind: "scouting", ref: stranger.id });
    expect(Football.isKnown(world, stranger)).toBe(true);
    // A second look costs nothing while the report holds.
    expect(Football.scout(world, stranger.id, [])).toBe(0);
    world.season += 1;
    expect(Football.isKnown(world, stranger)).toBe(true);
    world.season += 1;
    expect(Football.isKnown(world, stranger)).toBe(false);
  });
});
