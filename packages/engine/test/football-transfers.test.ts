import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

/** A world with the member at a Third Division club, on date 0 (window open). */
function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  return { world, club: Football.clubById(world, clubId) };
}

const ledgerSum = (entries: Football.LedgerEntry[], club: number) => entries.filter((e) => e.club === club).reduce((s, e) => s + e.amount, 0);

describe("Football transfers", () => {
  it("lists other clubs' spare players and the free agents, never the member's own", () => {
    const { world, club } = career(31);
    const list = Football.transferList(world);
    expect(list.some((l) => l.club === null)).toBe(true);
    expect(list.some((l) => l.club !== null && l.fee > 0)).toBe(true);
    expect(list.every((l) => l.player.club !== club.id)).toBe(true);
    // A selling club keeps its core.
    for (const seller of world.clubs.slice(0, 10)) {
      const sold = list.filter((l) => l.club?.id === seller.id).length;
      expect(Football.squadOf(world, seller.id).length - sold).toBeGreaterThanOrEqual(14);
    }
  });

  it("buys a player the club can afford, moving the fee and setting his wage", () => {
    const { world, club } = career(32);
    club.transferBudget = 2_000_000;
    club.wageBudget += 5000;
    const choice = Football.transferList(world)
      .filter((l) => l.club && l.club.tier === 4)
      .map((l) => ({ l, terms: Football.termsFor(world, l, club) }))
      .find((x) => x.terms.refusal === null)!;
    expect(choice).toBeDefined();
    const seller = choice.l.club!;
    const cash = [club.cash, seller.cash];
    const out: Football.LedgerEntry[] = [];
    const news: Football.News[] = [];
    Football.buy(world, choice.l.player.id, out, news);
    expect(choice.l.player.club).toBe(club.id);
    expect(choice.l.player.contract.wage).toBe(choice.terms.wage);
    expect(club.cash).toBe(cash[0] - choice.terms.fee);
    expect(seller.cash).toBe(cash[1] + choice.terms.fee);
    expect(ledgerSum(out, club.id)).toBe(-choice.terms.fee);
    expect(news[0]).toMatchObject({ kind: "transfer", club: club.id, other: seller.id });
  });

  it("refuses what the rules refuse: the budget, two divisions down, a closed window", () => {
    const { world, club } = career(33);
    club.transferBudget = 0;
    const list = Football.transferList(world);
    const priced = list.find((l) => l.club && l.club.tier >= 3 && l.fee > 0)!;
    expect(Football.termsFor(world, priced, club).refusal).toMatch(/budget|tooBig|wages/);
    const premier = list.find((l) => l.club?.tier === 1)!;
    club.transferBudget = 1e9;
    expect(Football.termsFor(world, premier, club).refusal).toBe("tooFarDown");
    world.date = 10;
    const free = list.find((l) => l.club === null)!;
    expect(Football.termsFor(world, { ...priced }, club).refusal).toBe("windowClosed");
    expect(Football.termsFor(world, free, club).refusal).not.toBe("windowClosed");
    expect(() => Football.buy(world, priced.player.id, [], [])).toThrow(Football.TransferRefused);
  });

  it("brings bids for a listed player at a fair price, and selling him pays the fee", () => {
    const { world, club } = career(34);
    const squad = Football.squadOf(world, club.id).sort((a, b) => Football.playerLevel(b) - Football.playerLevel(a));
    const star = squad[0];
    Football.setListed(world, star.id, Football.marketValue(world, star));
    // An overpriced one gets nothing.
    const other = squad[1];
    Football.setListed(world, other.id, Football.marketValue(world, other) * 3);
    for (let i = 0; i < 3 && !(world.bids ?? []).some((b) => b.player === star.id); i++) Football.playDate(world);
    const bid = (world.bids ?? []).find((b) => b.player === star.id);
    expect(bid).toBeDefined();
    expect((world.bids ?? []).some((b) => b.player === other.id)).toBe(false);
    expect(world.news.some((n) => n.kind === "bid" && n.player === star.id)).toBe(true);
    const cash = club.cash;
    const out: Football.LedgerEntry[] = [];
    Football.acceptBid(world, star.id, bid!.club, out, []);
    expect(star.club).toBe(bid!.club);
    expect(club.cash).toBe(cash + bid!.fee);
    expect(club.listed?.[star.id]).toBeUndefined();
    expect((world.bids ?? []).some((b) => b.player === star.id)).toBe(false);
  });

  it("releases a player for half his remaining wages, never below the squad floor", () => {
    const { world, club } = career(35);
    const player = Football.squadOf(world, club.id)[5];
    const cost = Football.releaseCost(world, player);
    expect(cost).toBeGreaterThan(0);
    const cash = club.cash;
    Football.release(world, player.id, [], []);
    expect(player.club).toBeNull();
    expect(club.cash).toBe(cash - cost);
    while (Football.squadOf(world, club.id).length > Football.SQUAD_FLOOR) Football.release(world, Football.squadOf(world, club.id)[0].id, [], []);
    expect(() => Football.release(world, Football.squadOf(world, club.id)[0].id, [], [])).toThrow(Football.TransferRefused);
  });

  it("leaves the member's squad to the member in the summer window", () => {
    const { world, club } = career(36);
    const before = new Set(Football.squadOf(world, club.id).map((p) => p.id));
    while (world.season === 1) Football.playDate(world);
    // The AI window ran at the turn of the season: it bought nobody for the member.
    expect(world.news.filter((n) => n.club === club.id && n.kind === "transfer")).toEqual([]);
    expect(before.size).toBeGreaterThan(0);
  }, 120_000);
});
