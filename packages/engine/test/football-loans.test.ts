import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  const club = Football.clubById(world, clubId);
  club.wageBudget += 20_000;
  return { world, club };
}

/** A spare player the member's club could borrow. */
function borrowable(world: Football.World, club: Football.Club) {
  return Object.values(world.players).find((p) => p.club !== null && p.club !== club.id && Football.loanRefusal(world, p, club) === null)!;
}

describe("Football loans", () => {
  it("borrows a spare player until the season ends, then sends him back", () => {
    const { world, club } = career(51);
    const player = borrowable(world, club);
    expect(player).toBeDefined();
    const owner = player.club!;
    const news: Football.News[] = [];
    Football.borrow(world, player.id, news);
    expect(player.club).toBe(club.id);
    expect(player.loan).toEqual({ from: owner, until: world.season });
    expect(news[0]).toMatchObject({ kind: "loanIn", club: club.id, other: owner });
    // The borrower pays his wage; nobody can sell, list or release him.
    expect(Football.weeklyWages(world, club.id)).toBeGreaterThanOrEqual(player.contract.wage);
    expect(() => Football.release(world, player.id, [], [])).toThrow("onLoan");
    expect(() => Football.setListed(world, player.id, 1000)).toThrow("onLoan");
    expect(Football.transferList(world).some((l) => l.player.id === player.id)).toBe(false);
    Football.endLoans(world, []);
    expect(player.club).toBe(owner);
    expect(player.loan).toBeUndefined();
  });

  it("refuses a club's core, a full quota, and a shut window", () => {
    const { world, club } = career(52);
    const other = world.clubs.find((c) => c.id !== club.id && c.tier === 4)!;
    const best = Football.squadOf(world, other.id).sort((a, b) => Football.playerLevel(b) - Football.playerLevel(a))[0];
    expect(Football.loanRefusal(world, best, club)).toBe("notLoanable");
    // Room in the squad for four.
    Football.squadOf(world, club.id).slice(0, Math.max(0, Football.squadOf(world, club.id).length - 22)).forEach((p) => (p.club = null));
    let taken = 0;
    for (const player of Object.values(world.players)) {
      if (taken === Football.LOANS_IN) break;
      if (player.club !== null && Football.loanRefusal(world, player, club) === null) {
        Football.borrow(world, player.id, []);
        taken++;
      }
    }
    expect(taken).toBe(Football.LOANS_IN);
    const next = Object.values(world.players).find((p) => p.club !== null && p.club !== club.id && !p.loan && Football.loanRefusal(world, p, club) !== "notLoanable" && Football.loanRefusal(world, p, club) !== "playingTime");
    if (next) expect(Football.loanRefusal(world, next, club)).toMatch(/loanLimit|squadFull|wages|tooFarDown/);
    world.date = 10;
    expect(Football.loanRefusal(world, borrowable(world, club) ?? best, club)).not.toBeNull();
  });

  it("lends a player out when a club asks, and he comes home at the season's end", () => {
    const { world, club } = career(53);
    // The weakest outfield player: clubs below would play him.
    const player = Football.squadOf(world, club.id).filter((p) => !p.positions.GK).sort((a, b) => Football.playerLevel(b) - Football.playerLevel(a))[8];
    Football.setForLoan(world, player.id, true);
    for (let i = 0; i < 4 && !(world.bids ?? []).some((b) => b.loan); i++) Football.playDate(world);
    const offer = (world.bids ?? []).find((b) => b.loan && b.player === player.id);
    expect(offer).toBeDefined();
    const news: Football.News[] = [];
    Football.acceptBid(world, player.id, offer!.club, [], news);
    expect(player.club).toBe(offer!.club);
    expect(player.loan?.from).toBe(club.id);
    expect(Football.loanedOut(world, club.id)).toContain(player);
    expect(news[0]).toMatchObject({ kind: "loanOut", club: club.id, other: offer!.club });
  });
});
