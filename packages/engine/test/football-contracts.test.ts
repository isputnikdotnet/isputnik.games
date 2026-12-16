import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

/** A world with the member at a Third Division club, on date 0 (window open). */
function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  const club = Football.clubById(world, clubId);
  club.transferBudget = 5_000_000;
  club.wageBudget += 20_000;
  return { world, club };
}

/** Haggles up from a low offer, as a member would: each counter is met. */
function haggleUp(offer: (amount: number) => Football.Answer, start: number) {
  let answer = offer(start);
  const rounds = [answer];
  while (answer.outcome === "countered") {
    answer = offer(answer.counter!);
    rounds.push(answer);
  }
  return rounds;
}

describe("Football contracts and talks", () => {
  it("haggles: a counter over the demand, then closer, then the talks end", () => {
    expect(Football.haggle(1000, 1000, 0, Math.round).outcome).toBe("accepted");
    expect(Football.haggle(900, 1000, 0, Math.round)).toEqual({ outcome: "countered", counter: 1120 });
    expect(Football.haggle(900, 1000, 1, Math.round)).toEqual({ outcome: "countered", counter: 1050 });
    expect(Football.haggle(900, 1000, 2, Math.round).outcome).toBe("walkedOut");
    expect(Football.haggle(500, 1000, 0, Math.round).outcome).toBe("rejected");
  });

  it("buys a player in two steps: the fee with his club, then his terms", () => {
    const { world, club } = career(41);
    const target = Football.transferList(world)
      .filter((l) => l.club && l.club.tier === 4)
      .map((l) => l.player)
      .find((p) => Football.blockedFor(world, p, club) === null && Football.joinDemand(world, p, club).refusal === null)!;
    expect(target).toBeDefined();
    const seller = target.club!;
    // No terms before a fee is agreed.
    expect(() => Football.offerTerms(world, target.id, 5000, 2, [], [])).toThrow("noFee");
    const asking = Football.askingPrice(world, target)!;
    const fees = haggleUp((fee) => Football.offerFee(world, target.id, fee, 0), Math.round(asking * 0.8 / 1000) * 1000);
    expect(fees.at(-1)!.outcome).toBe("accepted");
    expect(fees[0].outcome).toBe("countered");
    // A listed player's club asks no more than its list price.
    expect(fees[0].counter).toBeLessThanOrEqual(asking);
    const out: Football.LedgerEntry[] = [];
    const news: Football.News[] = [];
    const guide = Football.wageGuide(world, target);
    const terms = haggleUp((wage) => Football.offerTerms(world, target.id, wage, 2, out, news), Math.round(guide * 0.8));
    expect(terms.at(-1)!.outcome).toBe("accepted");
    expect(target.club).toBe(club.id);
    expect(out.some((e) => e.club === seller && e.kind === "transferIn")).toBe(true);
    expect(world.talks ?? []).toHaveLength(0);
  });

  it("breaks the talks off after three refusals, until the next window", () => {
    const { world, club } = career(42);
    const index = Football.marketIndex(world);
    const target = Football.transferList(world).map((l) => l.player).find((p) => p.club !== null && Football.blockedFor(world, p, club, index) === null)!;
    const asking = Football.askingPrice(world, target)!;
    const low = Math.round(asking * 0.7 / 1000) * 1000;
    expect(Football.offerFee(world, target.id, low, 0).outcome).toBe("countered");
    expect(Football.offerFee(world, target.id, low, 0).outcome).toBe("countered");
    expect(Football.offerFee(world, target.id, low, 0).outcome).toBe("walkedOut");
    expect(() => Football.offerFee(world, target.id, asking * 2, 0)).toThrow("talksOff");
    // The winter window starts afresh.
    world.date = Football.LEAGUE_AT[22];
    expect(Football.offerFee(world, target.id, asking, 0).outcome).toBe("accepted");
  });

  it("keeps a club's three best off the market, and counts a sell-on share toward the fee", () => {
    const { world, club } = career(43);
    const other = world.clubs.find((c) => c.tier === 4 && c.id !== club.id)!;
    const best = Football.squadOf(world, other.id).sort((a, b) => Football.playerLevel(b) - Football.playerLevel(a));
    expect(Football.blockedFor(world, best[0], club)).toBe("notForSale");
    const index = Football.marketIndex(world);
    const target = Football.transferList(world).map((l) => l.player).find((p) => p.club !== null && Football.blockedFor(world, p, club, index) === null)!;
    const asking = Football.askingPrice(world, target)!;
    const credit = Football.marketValue(world, target) * 0.05 * 3;
    const fee = Math.ceil((asking - credit) / 1000) * 1000;
    expect(Football.offerFee(world, target.id, fee, 30).outcome).toBe("accepted");
  });

  it("pays the selling club its share when the player is sold on", () => {
    const { world, club } = career(44);
    const player = Football.squadOf(world, club.id)[0];
    const old = world.clubs.find((c) => c.id !== club.id)!;
    player.sellOn = { club: old.id, percent: 20 };
    const buyer = world.clubs.find((c) => c.id !== club.id && c.id !== old.id)!;
    const out: Football.LedgerEntry[] = [];
    Football.paySellOn(world, player, 100_000, out);
    expect(out).toEqual([
      expect.objectContaining({ club: club.id, kind: "sellOn", amount: -20_000 }),
      expect.objectContaining({ club: old.id, kind: "sellOn", amount: 20_000 })
    ]);
    expect(player.sellOn).toBeUndefined();
    expect(buyer).toBeDefined();
  });

  it("renews a contract in its last seasons, at the player's price", () => {
    const { world, club } = career(45);
    const squad = Football.squadOf(world, club.id);
    const ending = squad.find((p) => p.contract.until === world.season && Football.demandFor(world, p, club, true).refusal === null)!;
    const longer = squad.find((p) => p.contract.until > world.season + 1);
    if (longer) expect(() => Football.offerRenewal(world, longer.id, 99_999, 2, [])).toThrow("notYet");
    const news: Football.News[] = [];
    const rounds = haggleUp((wage) => Football.offerRenewal(world, ending.id, wage, 2, news), Math.round(Football.wageGuide(world, ending) * 0.85));
    expect(rounds.at(-1)!.outcome).toBe("accepted");
    expect(ending.contract.until).toBe(world.season + 2);
    expect(news[0]).toMatchObject({ kind: "renewed", player: ending.id });
  });

  it("asks the going rate to stay, not a raise on a raise, and no premium for a length he can't sign", () => {
    const { world, club } = career(47);
    const player = Football.squadOf(world, club.id).sort((a, b) => Football.playerLevel(b) - Football.playerLevel(a))[0];
    player.age = 34;
    player.morale = 60;
    const going = Football.wageGuide(world, player);
    player.contract.wage = Math.round(going * 1.3);
    const demand = Football.demandFor(world, player, club, true);
    expect(Football.maxYears(player)).toBe(1);
    expect(demand.years).toBe(1);
    // Past his best: he'll stay for less than he earns now, gap premium aside.
    expect(Football.wageForYears(demand, 1)).toBeLessThan(player.contract.wage * 1.1);
  });

  it("asks more of a club below a player's level, and the ambitious won't drop far", () => {
    const world = Football.createWorld(46);
    const good = Object.values(world.players).find((p) => p.club !== null && Football.naturalTier(world, p) === 1 && Football.ambitionOf(world, p) >= 16)!;
    const low = world.clubs.find((c) => c.tier === 3)!;
    expect(Football.demandFor(world, good, low, false).refusal).toBe("ambition");
    const steady = Object.values(world.players).find((p) => p.club !== null && Football.naturalTier(world, p) === 2 && Football.ambitionOf(world, p) <= 8)!;
    const t2 = world.clubs.find((c) => c.tier === 2)!;
    const t3 = world.clubs.find((c) => c.tier === 3)!;
    expect(Football.demandFor(world, steady, t3, false).wage).toBeGreaterThanOrEqual(Football.demandFor(world, steady, t2, false).wage * 0.95);
  });
});
