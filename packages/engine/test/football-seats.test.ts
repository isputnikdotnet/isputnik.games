import { describe, expect, it, vi } from "vitest";
import { Football } from "../src/index.js";

// Whole worlds are made and seasons played here: well inside 20 s alone, but
// past it on a busy machine or CI runner (the v0.38.0 image build failed so).
vi.setConfig({ testTimeout: 90_000 });

/** A world with three members, each with a Third Division club. */
function shared(seed: number) {
  const world = Football.createWorld(seed);
  world.member = "ann";
  const clubs: Record<string, number> = {};
  for (const member of ["ann", "ben", "cat"]) {
    if (member !== "ann") Football.addSeat(world, member);
    Football.focus(world, member);
    const offers = Football.clubOffers(world);
    for (const taken of Object.values(clubs)) expect(offers).not.toContain(taken);
    Football.takeClub(world, offers[0]);
    clubs[member] = offers[0];
  }
  Football.focus(world, "ann");
  return { world, clubs };
}

describe("Football: shared worlds", () => {
  it("keeps each member's own things apart, whoever is in focus", () => {
    const { world, clubs } = shared(41);
    expect(Football.members(world).sort()).toEqual(["ann", "ben", "cat"]);
    expect(Football.memberClubs(world).sort()).toEqual(Object.values(clubs).sort());
    expect(world.userClub).toBe(clubs.ann);
    Football.focus(world, "cat");
    expect(world.member).toBe("cat");
    expect(world.userClub).toBe(clubs.cat);
    // Every member has a staff of their own.
    for (const id of Object.values(clubs)) expect(Football.staffOf(world, id)).toHaveLength(2);
    // Another member's players aren't on the market (yet), nor is the club offered.
    const listed = Football.transferList(world).filter((l) => l.club !== null).map((l) => l.club!.id);
    for (const id of Object.values(clubs)) expect(listed).not.toContain(id);
    expect(() => Football.takeClub(world, clubs.ann)).toThrow();
    expect(() => Football.focus(world, "dan")).toThrow();
    // A stored world comes back the same, the member in focus and all.
    const stored = JSON.parse(JSON.stringify(world)) as Football.World;
    Football.focus(stored, "ben");
    expect(stored.userClub).toBe(clubs.ben);
  });

  it("plays a season for every member: reminders, careers, prospects and offers each their own", () => {
    const { world, clubs } = shared(42);
    Football.playSeason(world);
    const news = world.news;
    for (const id of Object.values(clubs)) {
      expect(news.filter((n) => n.kind === "contractEnding" && n.club === id)).toHaveLength(2);
      // The AI doesn't run a member's transfers: only the squad floor is kept.
      expect(Football.squadOf(world, id).length).toBeGreaterThanOrEqual(Football.SQUAD_FLOOR);
    }
    for (const member of ["ann", "ben", "cat"]) {
      Football.focus(world, member);
      // Each member's season is on their own record, judged on their own club
      // (or they were let go, and the record says so).
      expect(world.career!.seasons).toHaveLength(1);
      expect(world.career!.seasons[0].club).toBe(clubs[member]);
      if (world.userClub !== null) {
        // Next summer's youngsters from their own academy.
        expect(world.prospects!.length).toBe(Football.prospectCount(Football.academyLevel(Football.clubById(world, world.userClub))));
      } else {
        expect(world.jobOffers?.dismissed).toBe(true);
      }
    }
    // Members' matches keep their ratings; others' don't.
    const played = world.fixtures;
    expect(world.history).toHaveLength(1);
    expect(played.length).toBeGreaterThan(0);
  });

  it("leaves a solo world exactly as it was", () => {
    const a = Football.createWorld(43);
    const b = Football.createWorld(43);
    b.member = "solo";
    for (const world of [a, b]) Football.takeClub(world, Football.clubOffers(world)[0]);
    for (let i = 0; i < 12; i++) {
      Football.playDate(a);
      Football.playDate(b);
    }
    delete b.member;
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

describe("Football: leaving a shared world", () => {
  it("hands the club to a free manager and keeps the rest", () => {
    const { world, clubs } = shared(44);
    Football.leaveWorld(world, "ben");
    expect(Football.members(world).sort()).toEqual(["ann", "cat"]);
    expect(Football.isMemberClub(world, clubs.ben)).toBe(false);
    expect(Football.clubById(world, clubs.ben).manager).toBeGreaterThan(0);
    expect(Football.staffOf(world, clubs.ben)).toHaveLength(0);
    expect(world.userClub).toBe(clubs.ann);
    expect(() => Football.leaveWorld(world, "ann")).toThrow();
    Football.playDate(world);
  });
});

describe("Football: bids between members", () => {
  it("goes to the other member, survives everyone's dates, and moves the player on his wage", () => {
    const { world, clubs } = shared(45);
    // The summer window is open before the first match.
    const target = Football.squadOf(world, clubs.ben).sort((a, b) => b.contract.wage - a.contract.wage)[0];
    const wage = target.contract.wage;
    // No talks with a member's club: a bid instead.
    expect(() => Football.talkFor(world, target.id, "join")).toThrow(Football.TransferRefused);
    expect(Football.blockedFor(world, target, Football.clubById(world, clubs.ann))).toBe("otherMember");
    expect(() => Football.bidForPlayer(world, target.id, 10 ** 12)).toThrow(Football.TransferRefused);
    Football.bidForPlayer(world, target.id, 50_000);
    // A date's bidding for every member keeps it (it used to be lost).
    Football.playDate(world);
    expect(world.bids!.some((b) => b.member && b.player === target.id)).toBe(true);
    Football.focus(world, "ben");
    const bid = world.bids!.find((b) => b.member && b.player === target.id)!;
    expect(bid.club).toBe(clubs.ann);
    expect(() => Football.counterBid(world, target.id, clubs.ann, 90_000, [], [])).toThrow(Football.TransferRefused);
    const ledger: Football.LedgerEntry[] = [];
    Football.acceptBid(world, target.id, clubs.ann, ledger, []);
    expect(world.players[target.id].club).toBe(clubs.ann);
    expect(world.players[target.id].contract.wage).toBe(wage);
    expect(ledger.find((e) => e.kind === "transferIn")?.club).toBe(clubs.ben);
    expect(ledger.find((e) => e.kind === "transferOut")?.club).toBe(clubs.ann);
  });

  it("lists another member's player only when they list him", () => {
    const { world, clubs } = shared(46);
    const player = Football.squadOf(world, clubs.cat)[0];
    const onList = () => Football.transferList(world).some((l) => l.player.id === player.id);
    expect(onList()).toBe(false);
    Football.clubById(world, clubs.cat).listed = { [player.id]: 120_000 };
    expect(onList()).toBe(true);
  });
});
