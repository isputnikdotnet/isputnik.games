// Loans, phase 3's market (docs/football-plan.md › Transfers): the member
// borrows a spare player from another club until the season ends, or puts
// his own up for loan and AI clubs that would play him ask for him. The
// borrower pays the wage; the player comes back when the season is over.
import { squadOf } from "./ai.js";
import { windowOpen } from "./calendar.js";
import { weeklyWages } from "./finance.js";
import { askingWage, groupOf, SQUAD_FLOOR, SQUAD_MAX, starterLevel, voidSwapBids, worth } from "./market.js";
import { playerLevel } from "./ratings.js";
import type { Rng } from "./rng.js";
import type { Bid, Club, News, Player, World } from "./types.js";
import { TransferRefused } from "./refusal.js";
import { isMemberClub } from "./seats.js";
import { heldFor } from "./swaps.js";

/** At most this many borrowed at once, and this many lent. */
export const LOANS_IN = 4;
export const LOANS_OUT = 6;
/** A club lends only from beyond its best this many, and only with a squad over SPARE_SQUAD. */
const LOAN_CORE = 14;
const SPARE_SQUAD = 20;

function memberClub(world: World): Club {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) throw new Error("No member's club");
  return club;
}

/** Players the member's club has lent out. */
export function loanedOut(world: World, clubId: number): Player[] {
  return Object.values(world.players).filter((p) => p.loan?.from === clubId);
}

/** Why the member can't borrow a player, or null. */
export function loanRefusal(world: World, player: Player, borrower: Club): TransferRefused["code"] | null {
  if (world.paused) return "halfTime";
  if (!windowOpen(world.phase, world.date)) return "windowClosed";
  if (borrower.transferBan) return "ban";
  if (player.club === null || player.club === borrower.id || isMemberClub(world, player.club)) return "notLoanable";
  if (player.loan) return "onLoan";
  const owner = world.clubs.find((c) => c.id === player.club)!;
  const squad = squadOf(world, owner.id).filter((p) => !p.loan).sort((a, b) => worth(b) - worth(a));
  if (squad.length <= SPARE_SQUAD || squad.slice(0, LOAN_CORE).some((p) => p.id === player.id)) return "notLoanable";
  const mine = squadOf(world, borrower.id);
  if (mine.filter((p) => p.loan).length >= LOANS_IN) return "loanLimit";
  if (mine.length >= SQUAD_MAX) return "squadFull";
  if (borrower.tier - owner.tier >= 2) return "tooFarDown";
  // He goes to play: not to sit behind everyone.
  const group = groupOf(player);
  if (playerLevel(player) < starterLevel(world, borrower, group) - 1.5) return "playingTime";
  if (weeklyWages(world, borrower.id) + player.contract.wage > borrower.wageBudget * 1.05) return "wages";
  return null;
}

function lend(world: World, player: Player, to: Club, news: News[]): void {
  const from = player.club!;
  player.loan = { from, until: world.phase === "finished" ? world.season + 1 : world.season };
  player.club = to.id;
  const owner = world.clubs.find((c) => c.id === from);
  if (owner?.listed) delete owner.listed[player.id];
  if (owner?.forLoan) owner.forLoan = owner.forLoan.filter((id) => id !== player.id);
  world.bids = (world.bids ?? []).filter((bid) => bid.player !== player.id);
  if (world.talks) world.talks = world.talks.filter((t) => t.player !== player.id);
  const member = isMemberClub(world, to.id);
  news.push({ season: world.season, date: world.date, kind: member ? "loanIn" : "loanOut", club: member ? to.id : from, player: player.id, other: member ? from : to.id });
  voidSwapBids(world, news);
}

/** The member borrows a spare player until the season ends. */
export function borrow(world: World, playerId: number, news: News[]): void {
  const club = memberClub(world);
  const player = world.players[playerId];
  if (!player) throw new TransferRefused("notLoanable");
  const refusal = loanRefusal(world, player, club);
  if (refusal) throw new TransferRefused(refusal);
  lend(world, player, club, news);
}

/** Puts one of the member's players up for loan, or takes him off. */
export function setForLoan(world: World, playerId: number, on: boolean): void {
  const club = memberClub(world);
  const player = world.players[playerId];
  if (!player || player.club !== club.id || player.loan) throw new TransferRefused("notYours");
  if (on && heldFor(world, playerId) !== null) throw new TransferRefused("held");
  const list = new Set(club.forLoan ?? []);
  if (on) list.add(playerId);
  else list.delete(playerId);
  club.forLoan = [...list];
  if (!on) world.bids = (world.bids ?? []).filter((bid) => !(bid.player === playerId && bid.loan));
}

/** After each date of an open window, AI clubs that would play one of the
 *  member's players offered for loan, and can pay him, ask for him. */
export function loanOffers(world: World, club: Club, live: Bid[], rng: Rng, news: News[]): void {
  const offered = (club.forLoan ?? []).filter((id) => world.players[id]?.club === club.id && !world.players[id].loan);
  club.forLoan = offered;
  if (!offered.length || loanedOut(world, club.id).length >= LOANS_OUT) return;
  for (const id of offered) {
    const player = world.players[id];
    if (live.some((bid) => bid.player === id && bid.loan) || !rng.chance(0.4)) continue;
    const group = groupOf(player);
    const level = playerLevel(player);
    const takers = world.clubs.filter((other) =>
      other.id !== club.id &&
      other.tier >= club.tier &&
      squadOf(world, other.id).length < SQUAD_MAX - 1 &&
      // A club takes a youngster to bring on, an older one to play.
      level >= starterLevel(world, other, group) - (player.age <= 21 ? 2.5 : 1.5) &&
      Math.max(player.contract.wage, askingWage(world, player) * 0.5) <= Math.max(other.wageBudget - weeklyWages(world, other.id), other.wageBudget * 0.05)
    );
    if (!takers.length) continue;
    const taker = rng.pick(takers);
    live.push({ player: id, club: taker.id, fee: 0, season: world.season, date: world.date, loan: true });
    news.push({ season: world.season, date: world.date, kind: "bid", club: club.id, player: id, other: taker.id, amount: 0 });
  }
}

/** The member lets an AI club take a player on loan. */
export function acceptLoan(world: World, bid: Bid, news: News[]): void {
  const club = memberClub(world);
  const player = world.players[bid.player];
  if (!player || player.club !== club.id) throw new TransferRefused("notYours");
  if (squadOf(world, club.id).length <= SQUAD_FLOOR) throw new TransferRefused("squadFloor");
  if (loanedOut(world, club.id).length >= LOANS_OUT) throw new TransferRefused("loanLimit");
  lend(world, player, world.clubs.find((c) => c.id === bid.club)!, news);
}

/** The end of a season: loans run out and the players go home. */
export function endLoans(world: World, news: News[]): void {
  for (const key in world.players) {
    const player = world.players[key];
    if (!player.loan || player.loan.until > world.season) continue;
    const home = player.loan.from;
    delete player.loan;
    player.club = home;
    if (isMemberClub(world, home)) news.push({ season: world.season, date: world.date, kind: "loanBack", club: home, player: player.id });
  }
}
