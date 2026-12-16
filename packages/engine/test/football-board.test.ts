import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  return { world, club: Football.clubById(world, clubId) };
}

/** Every club has a manager who manages it, but the member's. */
function managersConsistent(world: Football.World) {
  for (const club of world.clubs) {
    if (club.id === world.userClub) {
      expect(club.manager).toBe(0);
      continue;
    }
    expect(world.managers[club.manager]?.club).toBe(club.id);
  }
  const employed = Object.values(world.managers).filter((m) => m.club !== null);
  expect(employed.length).toBe(world.clubs.length - (world.userClub === null ? 0 : 1));
}

describe("Football board", () => {
  it("sets objectives by standing in the division", () => {
    const { world } = career(41);
    const top = (tier: number) => world.clubs.filter((c) => c.tier === tier).sort((a, b) => b.reputation - a.reputation || a.id - b.id);
    expect(Football.objectiveFor(world, top(1)[0]).kind).toBe("title");
    expect(Football.objectiveFor(world, top(4)[0]).kind).toBe("promotion");
    expect(Football.objectiveFor(world, top(2)[4]).kind).toBe("playoffs");
    expect(Football.objectiveFor(world, top(1).at(-1)!).kind).toBe("survive");
    for (const club of world.clubs) expect(club.board?.objective.season).toBe(1);
  });

  it("judges a season: met, missed, badly", () => {
    const o = (kind: Football.ObjectiveKind, target: number): Football.Objective => ({ season: 1, tier: 3, kind, target });
    expect(Football.judge(o("topHalf", 12), 12, 24, false, false)).toBe("met");
    expect(Football.judge(o("topHalf", 12), 14, 24, false, false)).toBe("missed");
    expect(Football.judge(o("topHalf", 12), 17, 24, false, false)).toBe("badly");
    expect(Football.judge(o("promotion", 2), 5, 24, true, false)).toBe("met");
    expect(Football.judge(o("midTable", 17), 21, 24, false, true)).toBe("badly");
    expect(Football.judge(o("survive", 20), 21, 24, false, true)).toBe("missed");
  });

  it("keeps the member's record and every club managed across two seasons", () => {
    const { world, club } = career(42);
    while (world.season < 3) Football.playDate(world);
    if (world.userClub === club.id) {
      expect(world.career?.seasons.map((s) => s.season)).toEqual([1, 2]);
      expect(world.career?.seasons.every((s) => s.club === club.id)).toBe(true);
    }
    managersConsistent(world);
    for (const c of world.clubs) expect(c.board?.objective.season).toBe(3);
    // AI clubs that missed twice badly changed manager.
    const sacked = world.news.filter((n) => n.kind === "managerSacked");
    expect(sacked.length).toBeLessThan(25);
    for (const n of sacked) expect(Football.clubById(world, n.club).manager).toBe(n.manager);
  }, 120_000);

  it("dismisses the member after two bad seasons and offers other clubs", () => {
    const { world, club } = career(43);
    // A board that wants the title from a Third Division minnow, already once let down.
    club.board = { objective: { season: 1, tier: club.tier, kind: "title", target: 1 }, warnings: 1 };
    while (world.season === 1) Football.playDate(world);
    expect(world.userClub).toBeNull();
    expect(world.jobOffers?.dismissed).toBe(true);
    expect(world.jobOffers?.clubs.length).toBeGreaterThan(0);
    expect(world.career?.dismissals).toBe(1);
    expect(world.news.some((n) => n.kind === "dismissed" && n.club === club.id)).toBe(true);
    managersConsistent(world);
    expect(() => Football.declineJobs(world)).toThrow();
    const next = world.jobOffers!.clubs[0];
    const before = Football.clubById(world, next).manager;
    Football.acceptJob(world, next, []);
    expect(world.userClub).toBe(next);
    expect(world.managers[before].club).toBeNull();
    expect(world.jobOffers).toBeNull();
    managersConsistent(world);
  }, 120_000);

  it("offers a better job when the member's name outgrows the club, and drops it at the first match", () => {
    const { world } = career(44);
    while (world.season === 1) Football.playDate(world);
    const mine = Football.clubById(world, world.userClub!);
    world.career!.reputation = mine.reputation + 30;
    world.settings = { jobOffers: false };
    Football.offerJobs(world, []);
    expect(world.jobOffers).toBeNull();
    world.settings = { jobOffers: true };
    const news: Football.News[] = [];
    Football.offerJobs(world, news);
    expect(world.jobOffers?.dismissed).toBe(false);
    for (const id of world.jobOffers!.clubs) expect(Football.clubById(world, id).reputation).toBeGreaterThan(mine.reputation + 3);
    expect(news.some((n) => n.kind === "jobOffer")).toBe(true);
    // Turned down, or left until the first match: either way it goes.
    const offers = world.jobOffers;
    Football.declineJobs(world);
    expect(world.jobOffers).toBeNull();
    world.jobOffers = offers;
    Football.playDate(world);
    expect(world.jobOffers).toBeNull();
  }, 120_000);
});
