// The AI clubs' squad business: renewing or releasing players whose contracts
// end, buying and selling in the window, signing free agents to stay above
// the squad floor, and the board's forced sales when the money runs out. The
// member's club goes through the same rules; in phase 1 its decisions are
// taken by the same code.
import { squadOf } from "./ai.js";
import { valueFor, wageFor } from "./generate.js";
import { post, weeklyWages } from "./finance.js";
import { bestPosition, playerLevel } from "./ratings.js";
import type { Rng } from "./rng.js";
import { TransferRefused } from "./refusal.js";
import type { Club, LedgerEntry, News, Player, Position, World } from "./types.js";
import { isMemberClub } from "./seats.js";

/** A club never plays with fewer than this many, two of them keepers. */
export const SQUAD_FLOOR = 18;
export const SQUAD_TARGET = 24;
export const SQUAD_MAX = 28;
/** Where a squad is trimmed back to at the end of the window. */
const SQUAD_TRIM = 26;

export type Group = "GK" | "D" | "M" | "A";
const GROUP: Record<Position, Group> = { GK: "GK", CB: "D", FB: "D", DM: "M", CM: "M", WM: "M", AM: "M", W: "A", ST: "A" };
const GROUP_MIN: Record<Group, number> = { GK: 3, D: 7, M: 7, A: 5 };

export function groupOf(player: Player): Group {
  return GROUP[bestPosition(player).position];
}

export function marketValue(world: World, player: Player): number {
  return valueFor(playerLevel(player), player.potential, player.age, shiftOf(world));
}

/** How much a club wants a player: level now, plus growth to come for the young. */
export function worth(player: Player): number {
  const level = playerLevel(player);
  const growth = player.age < 23 ? (player.potential - level) * 0.4 : 0;
  const age = player.age > 31 ? -(player.age - 31) * 0.4 : 0;
  return level + growth + age;
}

/** End of a season: each club renews the contracts it wants to keep and
 *  releases the rest; players under contract stay. */
export function renewContracts(world: World, rng: Rng, news: News[]): void {
  for (const club of world.clubs) {
    if (isMemberClub(world, club.id)) {
      // The member renews by hand (contracts.ts); whoever wasn't renewed goes.
      for (const player of squadOf(world, club.id)) {
        if (player.loan || player.contract.until >= world.season) continue;
        player.club = null;
        news.push({ season: world.season, date: 0, kind: "contractEnded", club: club.id, player: player.id });
      }
      continue;
    }
    const squad = squadOf(world, club.id).filter((p) => !p.loan).sort((a, b) => worth(b) - worth(a));
    // What the players still under contract cost; renewals must fit beside it.
    let bill = squad.filter((p) => p.contract.until >= world.season).reduce((sum, p) => sum + p.contract.wage, 0);
    let kept = squad.length - squad.filter((p) => p.contract.until < world.season).length;
    squad.forEach((player, rank) => {
      if (player.contract.until >= world.season) return;
      const wage = wageFor(playerLevel(player), player.age, shiftOf(world));
      const wanted = rank < 22 && player.age <= 33 && (club.personality !== "thrifty" || rank < 20);
      const affordable = bill + wage <= club.wageBudget * 1.05 || kept < SQUAD_FLOOR;
      if (wanted && affordable) {
        player.contract = { wage, until: world.season + rng.int(1, 3) };
        bill += wage;
        kept++;
      } else {
        player.club = null;
        news.push({ season: world.season, date: 0, kind: "released", club: club.id, player: player.id });
      }
    });
  }
}

/** The wage a player asks to join a club. */
/** How far the world's players have moved since it began (types.ts World.levelShift). */
export const shiftOf = (world: World) => world.levelShift ?? 0;

export function askingWage(world: World, player: Player): number {
  return Math.max(player.contract.wage, wageFor(playerLevel(player), player.age, shiftOf(world)));
}

export function needs(world: World, club: Club): Group[] {
  const squad = squadOf(world, club.id);
  const count: Record<Group, number> = { GK: 0, D: 0, M: 0, A: 0 };
  for (const player of squad) count[groupOf(player)]++;
  const out: Group[] = [];
  for (const group of ["GK", "D", "M", "A"] as Group[]) for (let n = count[group]; n < GROUP_MIN[group]; n++) out.push(group);
  return out;
}

/** The level of a club's regular starters in a group (the mean of its best). */
export function starterLevel(world: World, club: Club, group: Group): number {
  const levels = squadOf(world, club.id).filter((p) => groupOf(p) === group).map(playerLevel).sort((a, b) => b - a);
  const take = { GK: 1, D: 4, M: 4, A: 2 }[group];
  const top = levels.slice(0, take);
  return top.length ? top.reduce((s, l) => s + l, 0) / top.length : 0;
}

/** A sale pays the selling club's sell-on debt, if it has one. */
export function paySellOn(world: World, player: Player, fee: number, out: LedgerEntry[]): void {
  const owed = player.sellOn;
  delete player.sellOn;
  if (!owed || fee <= 0 || player.club === null) return;
  const from = world.clubs.find((c) => c.id === player.club);
  const to = world.clubs.find((c) => c.id === owed.club);
  if (!from || !to || from === to) return;
  const share = Math.round((fee * owed.percent) / 100 / 1000) * 1000;
  post(world, out, from, "sellOn", -share, player.id);
  post(world, out, to, "sellOn", share, player.id);
}

export function sign(world: World, club: Club, player: Player, fee: number, out: LedgerEntry[], news: News[], wage = askingWage(world, player)): void {
  const seller = player.club === null ? null : world.clubs.find((c) => c.id === player.club) ?? null;
  paySellOn(world, player, fee, out);
  if (world.talks) world.talks = world.talks.filter((t) => t.player !== player.id);
  if (fee > 0) {
    post(world, out, club, "transferOut", -fee, player.id);
    if (seller) {
      post(world, out, seller, "transferIn", fee, player.id);
      // Half of what a sale brings may be spent again.
      if (!seller.transferBan && seller.boardLoan === 0) seller.transferBudget += Math.round(fee / 2000) * 1000;
    }
    club.transferBudget = Math.max(0, club.transferBudget - fee);
  }
  news.push({ season: world.season, date: world.date, kind: seller ? "transfer" : "freeAgent", club: club.id, player: player.id, ...(seller ? { other: seller.id } : {}), ...(fee ? { amount: fee } : {}) });
  if (seller?.listed) delete seller.listed[player.id];
  if (world.bids) world.bids = world.bids.filter((bid) => bid.player !== player.id);
  player.club = club.id;
  player.contract = { wage, until: world.season + 2 };
  voidSwapBids(world, news);
}

export interface Exchange {
  /** Who gets `player`, and who gets `swap`. */
  buyer: Club;
  seller: Club;
  player: Player;
  swap: Player;
  /** What `swap` counts for. */
  worth: number;
  /** The cash from buyer to seller; negative the other way. */
  cash: number;
  /** The wages the two sign for. */
  wage: number;
  swapWage: number;
}

/** A swap: both players move, and the cash, in one step. Each side's ledger
 *  shows both players at their whole price, so the balance moves by the cash
 *  alone; only the cash counts against a transfer budget, or adds to one. */
export function exchange(world: World, deal: Exchange, out: LedgerEntry[], news: News[]): void {
  const { buyer, seller, player, swap, worth, cash } = deal;
  const price = worth + cash;
  if (price < 0) throw new TransferRefused("swapCash");
  paySellOn(world, player, price, out);
  paySellOn(world, swap, worth, out);
  const sale = (from: Club, to: Club, who: Player, amount: number) => {
    if (amount <= 0) return;
    post(world, out, to, "transferOut", -amount, who.id);
    post(world, out, from, "transferIn", amount, who.id);
  };
  sale(seller, buyer, player, price);
  sale(buyer, seller, swap, worth);
  if (cash !== 0) {
    const [payer, paid] = cash > 0 ? [buyer, seller] : [seller, buyer];
    const amount = Math.abs(cash);
    payer.transferBudget = Math.max(0, payer.transferBudget - amount);
    if (!paid.transferBan && paid.boardLoan === 0) paid.transferBudget += Math.round(amount / 2000) * 1000;
  }
  const gone = new Set([player.id, swap.id]);
  if (world.talks) world.talks = world.talks.filter((t) => !gone.has(t.player));
  if (world.bids) world.bids = world.bids.filter((bid) => !gone.has(bid.player));
  if (seller.listed) delete seller.listed[player.id];
  if (buyer.listed) delete buyer.listed[swap.id];
  player.club = buyer.id;
  player.contract = { wage: deal.wage, until: world.season + 2 };
  swap.club = seller.id;
  swap.contract = { wage: deal.swapWage, until: world.season + 2 };
  news.push({ season: world.season, date: world.date, kind: "swap", club: buyer.id, player: player.id, other: seller.id, swapped: swap.id });
  voidSwapBids(world, news);
}

/** Bids whose player to swap has gone, or can't go, are void; both members are told. */
export function voidSwapBids(world: World, news: News[]): void {
  if (!world.bids?.some((bid) => bid.swap)) return;
  world.bids = world.bids.filter((bid) => {
    if (!bid.swap) return true;
    const swap = world.players[bid.swap.player];
    if (swap && swap.club === bid.club && !swap.loan) return true;
    const owner = world.players[bid.player]?.club ?? null;
    news.push({ season: world.season, date: world.date, kind: "bidVoid", club: bid.club, player: bid.player, ...(owner !== null ? { other: owner } : {}) });
    return false;
  });
}

/** Free agents to bring a squad up to the floor, two keepers included. Run
 *  before every date; the cheapest adequate player for the gap. */
export function fillSquadFloor(world: World, club: Club, out: LedgerEntry[], news: News[]): void {
  for (let guard = 0; guard < 12; guard++) {
    const squad = squadOf(world, club.id).filter((p) => p.injury === 0);
    const keepers = squad.filter((p) => p.positions.GK).length;
    if (squad.length >= SQUAD_FLOOR && keepers >= 2) return;
    const wantKeeper = keepers < 2;
    const candidates = freeAgents(world).filter((p) => (wantKeeper ? !!p.positions.GK : !p.positions.GK));
    if (!candidates.length) return;
    candidates.sort((a, b) => playerLevel(b) - playerLevel(a));
    const level = starterLevel(world, club, wantKeeper ? "GK" : "M");
    const pick = candidates.find((p) => playerLevel(p) <= level + 1) ?? candidates[candidates.length - 1];
    sign(world, club, pick, 0, out, news);
    pick.contract.until = world.season;
  }
}

export function freeAgents(world: World): Player[] {
  const list: Player[] = [];
  for (const key in world.players) if (world.players[key].club === null) list.push(world.players[key]);
  return list;
}

/** The window's business for every AI club: sell surplus, fill gaps, and buy
 *  a player or two who would start, within budget. */
export function runWindow(world: World, rng: Rng, out: LedgerEntry[], news: News[]): void {
  const clubs = rng.shuffle([...world.clubs]);
  // The member's club does its own business (transfers.ts); only the squad
  // floor is kept for it, before every date.
  const ai = clubs.filter((club) => !isMemberClub(world, club.id));
  // Gaps first, from the free agents.
  for (const club of ai) {
    for (const group of needs(world, club)) {
      const options = freeAgents(world).filter((p) => groupOf(p) === group).sort((a, b) => worth(b) - worth(a));
      const affordable = options.find((p) => askingWage(world, p) <= Math.max(club.wageBudget * 0.08, 200)) ?? options[options.length - 1];
      if (affordable) sign(world, club, affordable, 0, out, news);
    }
  }
  // Then purchases: a club looks for a player better than its starters,
  // first at clubs below it, then free agents.
  const sizes = new Map<number, number>();
  for (const key in world.players) {
    const owner = world.players[key].club;
    if (owner !== null) sizes.set(owner, (sizes.get(owner) ?? 0) + 1);
  }
  for (const club of ai) {
    if (club.transferBan) continue;
    const buys = club.personality === "ambitious" ? 3 : 2;
    for (let n = 0; n < buys; n++) {
      if ((sizes.get(club.id) ?? 0) >= SQUAD_MAX - 1) break;
      const group = rng.pick(["D", "M", "A", "D", "M", "A", "GK"] as Group[]);
      const bar = starterLevel(world, club, group) + 0.3;
      const wageRoom = club.wageBudget - weeklyWages(world, club.id);
      let best: { player: Player; fee: number } | null = null;
      for (const key in world.players) {
        const player = world.players[key];
        if (player.club === club.id || player.loan || groupOf(player) !== group || player.age > 31) continue;
        const level = playerLevel(player);
        if (level < bar) continue;
        const seller = player.club === null ? null : world.clubs.find((c) => c.id === player.club)!;
        if (seller && (seller.tier < club.tier || (sizes.get(seller.id) ?? 0) <= 20)) continue;
        const fee = seller ? Math.round(marketValue(world, player) * (seller.tier > club.tier ? 1 : 1.25) / 1000) * 1000 : 0;
        if (fee > club.transferBudget) continue;
        if (askingWage(world, player) > Math.max(wageRoom, club.wageBudget * 0.06)) continue;
        if (!best || level > playerLevel(best.player)) best = { player, fee };
      }
      if (!best) break;
      if (best.player.club !== null) sizes.set(best.player.club, (sizes.get(best.player.club) ?? 0) - 1);
      sizes.set(club.id, (sizes.get(club.id) ?? 0) + 1);
      sign(world, club, best.player, best.fee, out, news);
    }
  }
  // Too many: release the least wanted.
  for (const club of ai) {
    const squad = squadOf(world, club.id).filter((p) => !p.loan).sort((a, b) => worth(a) - worth(b));
    for (let i = 0; squad.length - i > SQUAD_TRIM; i++) {
      squad[i].club = null;
      news.push({ season: world.season, date: world.date, kind: "released", club: club.id, player: squad[i].id });
    }
  }
}

/** The board sells the most valuable players it can until the balance is
 *  back above zero: to a club that can pay, or abroad for half. */
export function forcedSales(world: World, club: Club, out: LedgerEntry[], news: News[]): void {
  for (let guard = 0; club.cash < 0 && guard < 6; guard++) {
    const squad = squadOf(world, club.id).filter((p) => !p.loan && (!p.positions.GK || squadOf(world, club.id).filter((q) => q.positions.GK).length > 2));
    if (squad.length <= SQUAD_FLOOR) return;
    squad.sort((a, b) => marketValue(world, b) - marketValue(world, a));
    const player = squad[0];
    const value = marketValue(world, player);
    if (value <= 0) return;
    const buyer = world.clubs
      .filter((c) => c.id !== club.id && !c.transferBan && c.transferBudget >= value * 0.8 && squadOf(world, c.id).length < SQUAD_MAX)
      .sort((a, b) => b.transferBudget - a.transferBudget)[0];
    news.push({ season: world.season, date: world.date, kind: "forcedSale", club: club.id, player: player.id, ...(buyer ? { other: buyer.id } : {}) });
    if (club.listed) delete club.listed[player.id];
    if (world.bids) world.bids = world.bids.filter((bid) => bid.player !== player.id);
    if (buyer) {
      const fee = Math.round((value * 0.8) / 1000) * 1000;
      paySellOn(world, player, fee, out);
      post(world, out, buyer, "transferOut", -fee, player.id);
      buyer.transferBudget -= fee;
      post(world, out, club, "transferIn", fee, player.id);
      player.club = buyer.id;
      player.contract = { wage: askingWage(world, player), until: world.season + 2 };
    } else {
      // Sold abroad: the player leaves the world.
      post(world, out, club, "transferIn", Math.round(value * 0.5), player.id);
      delete world.players[player.id];
    }
  }
}
