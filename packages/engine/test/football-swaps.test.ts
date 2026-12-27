import { describe, expect, it, vi } from "vitest";
import { Football } from "../src/index.js";

vi.setConfig({ testTimeout: 90_000 });

/** A world with the member at a Third Division club, on date 0 (window open). */
function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  const club = Football.clubById(world, clubId);
  club.transferBudget = 5_000_000;
  club.cash += 5_000_000;
  club.wageBudget += 20_000;
  return { world, club };
}

/** A player to buy and one of the member's his club would take for him. */
function pair(world: Football.World, club: Football.Club, want: (view: Football.SwapView, asking: number) => boolean = () => true) {
  const index = Football.marketIndex(world);
  for (const { player: target, club: seller } of Football.transferList(world)) {
    if (!seller || Football.blockedFor(world, target, club, index, true) || Football.joinDemand(world, target, club).refusal) continue;
    const asking = Football.askingPrice(world, target, index)!;
    for (const mine of Football.squadOf(world, club.id)) {
      const view = Football.swapFor(world, mine, target, club);
      if (!view.refusal && want(view, asking)) return { target, seller, mine, view, asking };
    }
  }
  throw new Error("No swap to be made in this world");
}

const sum = (ledger: Football.LedgerEntry[], club: number) => ledger.filter((e) => e.club === club).reduce((s, e) => s + e.amount, 0);

/** Agrees terms with the player, whatever he asks. */
function signHim(world: Football.World, id: number, ledger: Football.LedgerEntry[], news: Football.News[]) {
  const club = Football.clubById(world, world.userClub!);
  return Football.offerTerms(world, id, Football.wageForYears(Football.joinDemand(world, world.players[id], club), 1), 1, ledger, news);
}

describe("Football swaps with an AI club", () => {
  it("counts the member's player toward the fee and moves both, and the cash, at once", () => {
    const { world, club } = career(51);
    const { target, seller, mine, view, asking } = pair(world, club, (v, ask) => v.worth < ask - 5000);
    const before = [club.cash, seller.cash, club.transferBudget];
    const sizes = [club.id, seller.id].map((id) => Football.squadOf(world, id).length);
    const cash = Math.ceil((asking - view.worth) / 1000) * 1000;
    expect(Football.offerFee(world, target.id, cash, 0, mine.id).outcome).toBe("accepted");
    // Nobody has moved yet.
    expect([mine.club, target.club]).toEqual([club.id, seller.id]);
    const ledger: Football.LedgerEntry[] = [];
    const news: Football.News[] = [];
    expect(signHim(world, target.id, ledger, news).outcome).toBe("accepted");
    expect([mine.club, target.club]).toEqual([seller.id, club.id]);
    expect([club.id, seller.id].map((id) => Football.squadOf(world, id).length)).toEqual(sizes);
    // The balance moves by the cash alone; the ledger holds both players' prices.
    expect(club.cash - before[0]).toBe(-cash);
    expect(seller.cash - before[1]).toBe(cash);
    expect([sum(ledger, club.id), sum(ledger, seller.id)]).toEqual([-cash, cash]);
    expect(club.transferBudget).toBe(before[2] - cash);
    expect(ledger.find((e) => e.kind === "transferIn" && e.club === club.id)).toMatchObject({ amount: view.worth, ref: mine.id });
    expect(news).toContainEqual(expect.objectContaining({ kind: "swap", player: target.id, swapped: mine.id }));
    expect(Football.heldFor(world, mine.id)).toBeNull();
  });

  it("counters in cash, and pays nothing on top when he is worth more", () => {
    const { world, club } = career(52);
    const { target, mine, view, asking } = pair(world, club, (v, ask) => v.worth < ask * 0.75 && v.worth > ask * 0.62);
    const answer = Football.offerFee(world, target.id, 0, 0, mine.id);
    expect(answer.outcome).toBe("countered");
    expect(answer.counter).toBeLessThanOrEqual(asking - view.worth);
    const rich = career(53);
    const deal = pair(rich.world, rich.club, (v, ask) => v.worth > ask);
    const cash = rich.club.cash;
    expect(Football.offerFee(rich.world, deal.target.id, 0, 0, deal.mine.id).outcome).toBe("accepted");
    expect(signHim(rich.world, deal.target.id, [], []).outcome).toBe("accepted");
    expect(rich.club.cash).toBe(cash);
  });

  it("says when it has no use for him, without a try used up", () => {
    const { world, club } = career(54);
    const { target } = pair(world, club);
    const poor = Football.squadOf(world, club.id).sort((a, b) => Football.playerLevel(a) - Football.playerLevel(b))[0];
    for (const key of Object.keys(poor.attrs) as (keyof typeof poor.attrs)[]) poor.attrs[key] = 1;
    expect(() => Football.offerFee(world, target.id, 1000, 0, poor.id)).toThrow("swapNoUse");
    expect(world.talks ?? []).toHaveLength(0);
    expect(() => Football.offerFee(world, target.id, 1000, 0, target.id)).toThrow("notYours");
  });

  it("holds him once the fee is agreed, and frees him when the deal is off", () => {
    const { world, club } = career(55);
    const { target, mine, asking } = pair(world, club);
    Football.offerFee(world, target.id, asking, 0, mine.id);
    expect(Football.heldFor(world, mine.id)).toBe(target.id);
    expect(() => Football.setListed(world, mine.id, 10_000)).toThrow("held");
    expect(() => Football.setForLoan(world, mine.id, true)).toThrow("held");
    expect(() => Football.release(world, mine.id, [], [])).toThrow("held");
    expect(() => Football.offerRenewal(world, mine.id, 5000, 1, [])).toThrow("held");
    world.bids = [{ player: mine.id, club: target.club!, fee: 50_000, season: world.season, date: world.date }];
    expect(() => Football.acceptBid(world, mine.id, target.club!, [], [])).toThrow("held");
    const other = Football.transferList(world).map((l) => l.player).find((p) => p.club !== null && p.id !== target.id && Football.blockedFor(world, p, club, undefined, true) === null)!;
    expect(Football.swapFor(world, mine, other, club).refusal).toBe("held");
    const morale = mine.morale;
    Football.callOff(world, target.id);
    expect(Football.heldFor(world, mine.id)).toBeNull();
    expect(mine.morale).toBe(morale);
    Football.setListed(world, mine.id, 10_000);
    // Agreed again, he is free when the player breaks the talks off, or the window shuts.
    Football.offerFee(world, target.id, asking, 0, mine.id);
    const date = world.date;
    world.date = Football.LEAGUE_AT[15];
    expect(Football.windowOpen(world.phase, world.date)).toBe(false);
    expect(Football.heldFor(world, mine.id)).toBeNull();
    world.date = date;
    for (let i = 0; i < 3; i++) Football.offerTerms(world, target.id, 1, 1, [], []);
    expect(Football.heldFor(world, mine.id)).toBeNull();
    expect(mine.club).toBe(club.id);
  });

  it("goes ahead with a full squad, where a plain signing can't", () => {
    const { world, club } = career(56);
    for (const free of Object.values(world.players).filter((p) => p.club === null)) {
      if (Football.squadOf(world, club.id).length >= Football.SQUAD_MAX) break;
      free.club = club.id;
      free.contract.wage = 100;
    }
    expect(Football.squadOf(world, club.id)).toHaveLength(Football.SQUAD_MAX);
    const { target, mine, asking } = pair(world, club);
    expect(() => Football.offerFee(world, target.id, asking, 0)).toThrow("squadFull");
    expect(Football.offerFee(world, target.id, asking, 0, mine.id).outcome).toBe("accepted");
    expect(signHim(world, target.id, [], []).outcome).toBe("accepted");
    expect(Football.squadOf(world, club.id)).toHaveLength(Football.SQUAD_MAX);
  });

  it("won't give up a keeper that leaves fewer than two", () => {
    const { world, club } = career(57);
    const { target } = pair(world, club);
    const keepers = Football.squadOf(world, club.id).filter((p) => p.positions.GK);
    keepers.slice(2).forEach((p) => (p.club = null));
    // Good enough that anyone would take him, at a club that can pay him.
    Football.clubById(world, target.club!).wageBudget += 1_000_000;
    for (const key of Object.keys(keepers[0].attrs) as (keyof typeof target.attrs)[]) keepers[0].attrs[key] = 12;
    expect(Football.swapFor(world, keepers[0], target, club).refusal).toBe("keepers");
  });

  it("pays a sell-on share owed on him in cash", () => {
    const { world, club } = career(58);
    const { target, mine, view, asking } = pair(world, club, (v, ask) => v.worth < ask);
    const old = world.clubs.find((c) => c.id !== club.id && c.id !== target.club)!;
    mine.sellOn = { club: old.id, percent: 20 };
    const cash = Math.ceil((asking - view.worth) / 1000) * 1000;
    const start = club.cash;
    Football.offerFee(world, target.id, cash, 0, mine.id);
    const bank = club.cash;
    club.cash = 0;
    expect(() => signHim(world, target.id, [], [])).toThrow("noCash");
    club.cash = bank;
    const ledger: Football.LedgerEntry[] = [];
    signHim(world, target.id, ledger, []);
    const share = Football.sellOnOwed({ ...mine, club: club.id, sellOn: { club: old.id, percent: 20 } }, view.worth);
    expect(start - club.cash).toBe(cash + share);
    expect(sum(ledger, old.id)).toBe(share);
    expect(ledger.reduce((s, e) => s + e.amount, 0)).toBe(0);
    expect(mine.sellOn).toBeUndefined();
  });

  it("makes no money going back and forth", () => {
    for (const seed of [61, 62, 63]) {
      const { world, club } = career(seed);
      const wealth = () => club.cash + Football.squadOf(world, club.id).reduce((s, p) => s + Football.marketValue(world, p), 0);
      const start = wealth();
      let swaps = 0;
      for (let round = 0; round < 12; round++) {
        let deal;
        try {
          // The best bargain on offer: most value in for the least out.
          deal = pair(world, club, (v, ask) => v.worth > ask * 0.5);
        } catch {
          break;
        }
        const { target, mine, view, asking } = deal;
        Football.offerFee(world, target.id, Math.max(0, Math.ceil((asking - view.worth) / 1000) * 1000), 0, mine.id);
        if (signHim(world, target.id, [], []).outcome === "accepted") swaps++;
      }
      expect(swaps).toBeGreaterThan(3);
      expect(wealth()).toBeLessThanOrEqual(start);
    }
  });
});

describe("Football swaps between members", () => {
  function shared(seed: number) {
    const world = Football.createWorld(seed);
    world.member = "ann";
    const clubs: Record<string, number> = {};
    for (const member of ["ann", "ben"]) {
      if (member !== "ann") Football.addSeat(world, member);
      Football.focus(world, member);
      clubs[member] = Football.clubOffers(world)[0];
      Football.takeClub(world, clubs[member]);
      const club = Football.clubById(world, clubs[member]);
      club.transferBudget = 500_000;
      club.wageBudget += 20_000;
    }
    Football.focus(world, "ann");
    const outfield = (id: number) => Football.squadOf(world, id).filter((p) => !p.positions.GK).sort((a, b) => Football.marketValue(world, b) - Football.marketValue(world, a));
    return { world, ann: Football.clubById(world, clubs.ann), ben: Football.clubById(world, clubs.ben), hers: outfield(clubs.ann), his: outfield(clubs.ben) };
  }

  it("moves both on their wages, with cash either way", () => {
    for (const cash of [20_000, 0, -10_000]) {
      const { world, ann, ben, hers, his } = shared(71);
      const wages = [hers[0].contract.wage, his[0].contract.wage];
      const before = [ann.cash, ben.cash];
      Football.bidForPlayer(world, his[0].id, cash, hers[0].id);
      Football.playDate(world);
      const bid = world.bids!.find((b) => b.member)!;
      expect(bid.swap?.player).toBe(hers[0].id);
      before.splice(0, 2, ann.cash, ben.cash);
      Football.focus(world, "ben");
      const ledger: Football.LedgerEntry[] = [];
      Football.acceptBid(world, his[0].id, ann.id, ledger, []);
      expect([hers[0].club, his[0].club]).toEqual([ben.id, ann.id]);
      expect([hers[0].contract.wage, his[0].contract.wage]).toEqual(wages);
      expect([ann.cash - before[0], ben.cash - before[1]]).toEqual([0 - cash, cash]);
      expect(ledger.reduce((s, e) => s + e.amount, 0)).toBe(0);
    }
  });

  it("is void, and both are told, when the player offered has gone", () => {
    const { world, ann, ben, hers, his } = shared(72);
    Football.bidForPlayer(world, his[0].id, 0, hers[0].id);
    const news: Football.News[] = [];
    Football.release(world, hers[0].id, [], news);
    expect(world.bids).toHaveLength(0);
    expect(news).toContainEqual(expect.objectContaining({ kind: "bidVoid", club: ann.id, other: ben.id, player: his[0].id }));
  });

  it("checks both sides again when it is accepted", () => {
    const { world, ann, ben, hers, his } = shared(73);
    expect(() => Football.bidForPlayer(world, his[0].id, -10_000_000, hers[0].id)).toThrow("swapCash");
    expect(() => Football.bidForPlayer(world, his[0].id, 0, his[1].id)).toThrow("notYours");
    Football.bidForPlayer(world, his[0].id, 20_000, hers[0].id);
    ann.transferBudget = 0;
    Football.focus(world, "ben");
    expect(() => Football.acceptBid(world, his[0].id, ann.id, [], [])).toThrow("otherSide");
    Football.focus(world, "ann");
    Football.bidForPlayer(world, his[0].id, -10_000, hers[0].id);
    ben.transferBudget = 0;
    Football.focus(world, "ben");
    expect(() => Football.acceptBid(world, his[0].id, ann.id, [], [])).toThrow("budget");
    expect([hers[0].club, his[0].club]).toEqual([ann.id, ben.id]);
  });
});
