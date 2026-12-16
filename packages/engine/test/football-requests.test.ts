import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  return { world, club: Football.clubById(world, clubId) };
}

describe("Football board requests", () => {
  it("grants what it can afford when it believes in the manager, once a half-season", () => {
    const { world, club } = career(81);
    world.career!.reputation = club.reputation + 40;
    club.board!.warnings = 0;
    expect(Football.confidenceOf(world, club)).toBeGreaterThanOrEqual(70);
    const room = Football.headroom(world, club, "transfer");
    expect(room).toBeGreaterThan(0);
    const budget = club.transferBudget;
    const news: Football.News[] = [];
    const ask = Math.floor(room / 2 / 1000) * 1000;
    expect(Football.askBoard(world, "transfer", ask, news)).toEqual({ outcome: "granted", granted: ask });
    expect(club.transferBudget).toBe(budget + ask);
    expect(news[0]).toMatchObject({ kind: "budgetRaised", amount: ask });
    expect(() => Football.askBoard(world, "wages", 100, news)).toThrow("askedAlready");
    // The winter is another half.
    world.date = Football.LEAGUE_AT[22];
    expect(Football.canAsk(world, club)).toBe(true);
    const wages = Football.askBoard(world, "wages", 1_000_000, news);
    expect(wages.outcome).toBe("partly");
    expect(wages.granted).toBeLessThanOrEqual(Football.headroom(world, club, "wages") + wages.granted);
  });

  it("says no to a manager in trouble, and to an empty bank", () => {
    const { world, club } = career(82);
    club.board!.warnings = 2;
    world.career!.reputation = 1;
    expect(Football.confidenceOf(world, club)).toBeLessThan(45);
    expect(Football.askBoard(world, "transfer", 10_000, [])).toEqual({ outcome: "refused", granted: 0, reason: "confidence" });
    world.date = Football.LEAGUE_AT[22];
    club.board!.warnings = 0;
    world.career!.reputation = 99;
    club.cash = 0;
    club.transferBudget = 0;
    expect(Football.askBoard(world, "transfer", 10_000, [])).toEqual({ outcome: "refused", granted: 0, reason: "cash" });
  });

  it("moves money between the budgets at the weeks left in the season", () => {
    const { world, club } = career(83);
    club.transferBudget = 100_000;
    club.cash = Math.max(club.cash, 500_000);
    const weeks = Football.weeksLeft(world);
    const wage = club.wageBudget;
    Football.moveBudget(world, "transfer", 52_000);
    const weekly = Math.floor(52_000 / weeks / 10) * 10;
    expect(club.wageBudget).toBe(wage + weekly);
    expect(club.transferBudget).toBe(100_000 - weekly * weeks);
    // And back; never below the wage bill.
    Football.moveBudget(world, "wages", weekly);
    expect(club.wageBudget).toBe(wage);
    const over = club.wageBudget - Football.weeklyWages(world, club.id) + 10;
    expect(() => Football.moveBudget(world, "wages", over)).toThrow("wages");
  });
});
