import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  return { world, club: Football.clubById(world, clubId) };
}

describe("Football ground", () => {
  it("builds a stand: paid up front, half the side while it lasts, bigger when done", () => {
    const { world, club } = career(91);
    club.cash = 5_000_000;
    const side = ([2, 3, 0, 1] as const).find((s) => club.ground.stands[s].size < 4)!;
    const before = Football.groundCapacity(club.ground);
    const price = Football.quote(club, { kind: "stand", side })!;
    const out: Football.LedgerEntry[] = [];
    const news: Football.News[] = [];
    Football.startWorks(world, club, { kind: "stand", side }, out, news);
    expect(club.cash).toBe(5_000_000 - price.cost);
    expect(out[0]).toMatchObject({ kind: "construction", amount: -price.cost });
    expect(news[0]).toMatchObject({ kind: "worksStarted" });
    expect(Football.seatsInUse(club)).toBe(Math.round(before - Football.sideSeats(club.ground, side) / 2));
    // One thing at a time.
    expect(() => Football.startWorks(world, club, { kind: "floodlights" }, out, news)).toThrow("building");
    for (let i = 0; i < price.dates; i++) Football.buildDate(world, news);
    expect(club.works).toBeUndefined();
    expect(club.ground.stands[side].size).toBe(price.size);
    expect(club.ground.stands[side].roof).toBe(price.size! >= 2 || club.ground.stands[side].roof);
    expect(Football.groundCapacity(club.ground)).toBeGreaterThan(before);
    expect(news.at(-1)).toMatchObject({ kind: "worksDone" });
  });

  it("caps the crowd by the club's name", () => {
    const { world, club } = career(92);
    const away = world.clubs.find((c) => c.id !== club.id)!;
    club.ground.stands = [{ size: 4, roof: true }, { size: 4, roof: true }, { size: 4, roof: true }, { size: 4, roof: true }];
    club.reputation = 20;
    expect(Football.attendance(world, club, away)).toBe(Football.crowdLimit(20));
    club.reputation = 99;
    expect(Football.attendance(world, club, away)).toBeLessThanOrEqual(Football.groundCapacity(club.ground));
  });

  it("lifts the member's coaching with the training ground", () => {
    const { world, club } = career(93);
    club.cash = 10_000_000;
    const before = Football.coachingOf(world, club.id).development;
    const level = Football.trainingLevel(club);
    const price = Football.quote(club, { kind: "training" })!;
    Football.startWorks(world, club, { kind: "training" }, [], []);
    Football.buildSummer(world, []);
    expect(Football.trainingLevel(club)).toBe(level + 1);
    expect(Football.coachingOf(world, club.id).development).toBe(Math.min(20, before + 1));
    expect(price.cost).toBeGreaterThan(0);
  });

  it("refuses what the bank can't pay for", () => {
    const { world, club } = career(94);
    club.cash = 1000;
    expect(() => Football.startWorks(world, club, { kind: "training" }, [], [])).toThrow("noCash");
  });

  it("brings better youngsters through a better training ground, and one more from level 4", () => {
    const intake = (level: number) => {
      const { world, club } = career(95);
      club.trainingGround = level;
      const before = new Set(Object.keys(world.players).map(Number));
      Football.newGeneration(world, Football.rngFor(7, "youth"), []);
      return Object.values(world.players).filter((p) => !before.has(p.id) && p.club === club.id);
    };
    const plain = intake(2);
    const best = intake(5);
    expect(best.length).toBe(plain.length + 1);
    const mean = (players: Football.Player[], pick: (p: Football.Player) => number) => players.reduce((sum, p) => sum + pick(p), 0) / players.length;
    expect(mean(best, (p) => p.potential)).toBeGreaterThan(mean(plain, (p) => p.potential));
  });

});
