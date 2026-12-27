// The member's side of the market, phase 2's basic transfers
// (docs/football-plan.md › Transfers): a list of the players other clubs will
// sell, each at an asking price; free agents at any time; the member's own
// players listed at a price for AI clubs to bid on; and releasing a player for
// half the wages left on his contract. The haggling of phase 3 is in
// contracts.ts; bids below the price and counter-offers are here.
import { squadOf } from "./ai.js";
import { SEASON_DATES, windowOpen } from "./calendar.js";
import { post, weeklyWages } from "./finance.js";
import { SQUAD_FLOOR, SQUAD_MAX, askingWage, exchange, groupOf, marketValue, sign, starterLevel, voidSwapBids, worth } from "./market.js";
import { playerLevel } from "./ratings.js";
import { rngFor } from "./rng.js";
import type { Bid, Club, LedgerEntry, News, Player, World } from "./types.js";
import { TransferRefused, type TransferRefusal } from "./refusal.js";
import { acceptLoan, loanOffers } from "./loans.js";
import { isMemberClub } from "./seats.js";
import { heldFor, sellOnOwed, shortOfKeepers } from "./swaps.js";

export { TransferRefused, type TransferRefusal } from "./refusal.js";

/** A club keeps its best this many; the rest of a big enough squad is for sale. */
const CORE = 14;
/** A club with fewer than this many sells nobody. */
const SELLING_SQUAD = 21;
/** Bids come in at most this far above a player's value; above it, none do. */
const OVERPRICED = 1.3;

export interface Listing {
  player: Player;
  /** The seller; null for a free agent. */
  club: Club | null;
  fee: number;
}

export interface Terms {
  fee: number;
  wage: number;
  /** Null when the move can go ahead. */
  refusal: TransferRefusal | null;
}

const round1000 = (n: number) => Math.round(n / 1000) * 1000;

/** Every player another club will sell, and the free agents. */
export function transferList(world: World): Listing[] {
  const out: Listing[] = [];
  const byClub = new Map<number, Player[]>();
  for (const key in world.players) {
    const player = world.players[key];
    if (player.club === null) {
      out.push({ player, club: null, fee: 0 });
      continue;
    }
    if (player.loan || player.club === world.userClub) continue;
    if (isMemberClub(world, player.club)) {
      const price = world.clubs.find((c) => c.id === player.club)?.listed?.[player.id];
      if (price !== undefined) out.push({ player, club: world.clubs.find((c) => c.id === player.club)!, fee: price });
      continue;
    }
    const list = byClub.get(player.club) ?? [];
    list.push(player);
    byClub.set(player.club, list);
  }
  for (const club of world.clubs) {
    const squad = byClub.get(club.id);
    if (!squad || squad.length < SELLING_SQUAD) continue;
    squad.sort((a, b) => worth(b) - worth(a));
    for (const player of squad.slice(CORE)) out.push({ player, club, fee: round1000(marketValue(world, player) * 1.1) });
  }
  return out;
}

/** The level the member's eleven plays at: the mean of its best eleven. */
function clubLevel(world: World, club: Club): number {
  const levels = squadOf(world, club.id).map(playerLevel).sort((a, b) => b - a).slice(0, 11);
  return levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0;
}

/** What a move would cost the member, and whether it can happen. */
export function termsFor(world: World, listing: Listing, buyer: Club, level = clubLevel(world, buyer)): Terms {
  const { player, club: seller, fee } = listing;
  const from = seller?.tier ?? buyer.tier;
  // A step down a division costs a fifth more in wages; two, and he won't come.
  const down = Math.max(0, buyer.tier - from);
  const wage = Math.round((askingWage(world, player) * (1 + 0.2 * down)) / 10) * 10;
  const refusal = refusalFor(world, buyer, player, seller, fee, wage, down, level);
  return { fee, wage, refusal };
}

function refusalFor(world: World, buyer: Club, player: Player, seller: Club | null, fee: number, wage: number, down: number, level: number): TransferRefusal | null {
  if (world.paused) return "halfTime";
  if (buyer.transferBan) return "ban";
  if (seller && !windowOpen(world.phase, world.date)) return "windowClosed";
  if (squadOf(world, buyer.id).length >= SQUAD_MAX) return "squadFull";
  if (down >= 2) return "tooFarDown";
  if (playerLevel(player) > level + 2.5) return "tooBig";
  if (fee > buyer.transferBudget) return "budget";
  if (weeklyWages(world, buyer.id) + wage > buyer.wageBudget * 1.05) return "wages";
  return null;
}

function memberClub(world: World): Club {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) throw new Error("No member's club");
  return club;
}

/** The member buys a listed player, or signs a free agent, at the terms shown. */
export function buy(world: World, playerId: number, out: LedgerEntry[], news: News[]): Terms {
  const buyer = memberClub(world);
  const listing = transferList(world).find((l) => l.player.id === playerId);
  if (!listing) throw new TransferRefused("notListed");
  const terms = termsFor(world, listing, buyer);
  if (terms.refusal) throw new TransferRefused(terms.refusal);
  sign(world, buyer, listing.player, terms.fee, out, news, terms.wage);
  return terms;
}

/** Puts one of the member's players on the list at a price, or takes him off (null). */
export function setListed(world: World, playerId: number, price: number | null): void {
  const club = memberClub(world);
  if (world.players[playerId]?.club !== club.id) throw new TransferRefused("notYours");
  if (world.players[playerId].loan) throw new TransferRefused("onLoan");
  if (price !== null && heldFor(world, playerId) !== null) throw new TransferRefused("held");
  club.listed = { ...(club.listed ?? {}) };
  if (price === null) delete club.listed[playerId];
  else club.listed[playerId] = round1000(Math.max(0, price));
  world.bids = (world.bids ?? []).filter((bid) => bid.player !== playerId || price !== null);
}

/** AI clubs look at the member's list after each date in the window: a club
 *  that could start the player, can pay the price and the wage, and is not
 *  two divisions above may bid. Old bids lapse. */
export function makeBids(world: World, news: News[]): void {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) return;
  voidSwapBids(world, news);
  const open = windowOpen(world.phase, world.date);
  const live = (world.bids ?? []).filter((bid) => open && bid.season === world.season && world.date - bid.date <= 2 && world.players[bid.player]?.club === club.id);
  // Bids for other members' players are theirs to keep or lose.
  const others = (world.bids ?? []).filter((bid) => {
    const owner = world.players[bid.player]?.club ?? null;
    return owner !== club.id && isMemberClub(world, owner);
  });
  const listed = Object.entries(club.listed ?? {}).map(([id, price]) => [Number(id), price] as const);
  // A listing for someone who has left goes with him.
  for (const [id] of listed) if (world.players[id]?.club !== club.id) delete club.listed![id];
  if (open) {
    const rng = rngFor(world.seed, "bids", world.season, world.date);
    const bidders = (player: Player, price: number) => {
      const group = groupOf(player);
      const level = playerLevel(player);
      return world.clubs.filter((other) =>
        other.id !== club.id &&
        !isMemberClub(world, other.id) &&
        !other.transferBan &&
        other.tier >= club.tier - 1 &&
        other.transferBudget >= price * 0.8 &&
        squadOf(world, other.id).length < SQUAD_MAX - 1 &&
        level >= starterLevel(world, other, group) - 0.3 &&
        askingWage(world, player) <= Math.max(other.wageBudget - weeklyWages(world, other.id), other.wageBudget * 0.06) &&
        !live.some((bid) => bid.player === player.id && bid.club === other.id)
      );
    };
    const offer = (player: Player, bidder: Club, fee: number, max: number, approach: boolean) => {
      const bid: Bid = { player: player.id, club: bidder.id, fee, max: Math.max(fee, Math.min(max, bidder.transferBudget)), season: world.season, date: world.date, ...(approach ? { approach } : {}) };
      live.push(bid);
      news.push({ season: world.season, date: world.date, kind: "bid", club: club.id, player: player.id, other: bidder.id, amount: fee });
    };
    for (const [id, price] of listed) {
      const player = world.players[id];
      if (!player || player.club !== club.id || player.loan) continue;
      if (price > marketValue(world, player) * OVERPRICED) continue;
      const options = bidders(player, price);
      if (!options.length || !rng.chance(0.45)) continue;
      const bidder = rng.pick(options);
      // Most open below the price, and would go to it or a little over.
      const fee = Math.min(bidder.transferBudget, round1000(price * (0.8 + rng.next() * 0.2)));
      offer(player, bidder, fee, round1000(price * (1 + rng.next() * 0.1)), false);
    }
    loanOffers(world, club, live, rng, news);
    // Now and then a club asks about a good player who isn't for sale.
    for (const player of squadOf(world, club.id)) {
      if (player.loan || listed.some(([id]) => id === player.id) || (club.forLoan ?? []).includes(player.id) || !rng.chance(0.012)) continue;
      const value = marketValue(world, player);
      if (value < 20_000) continue;
      const options = bidders(player, value * 1.2);
      if (!options.length) continue;
      const fee = round1000(value * (1.05 + rng.next() * 0.2));
      offer(player, rng.pick(options), fee, round1000(fee * (1.1 + rng.next() * 0.15)), true);
    }
  }
  world.bids = [...others, ...live];
}

/** A member bids for another member's player. The bid waits for the other
 *  member's answer, like a bid from any club, and lapses as one does. With
 *  one of the bidder's players in it (`swapId`), the fee is the cash beside
 *  him, and negative when the bidder asks for cash. He isn't held: if he goes
 *  before the answer, the bid is void. */
export function bidForPlayer(world: World, playerId: number, fee: number, swapId?: number): Bid {
  const club = memberClub(world);
  const player = world.players[playerId];
  if (!player || player.club === null || player.club === club.id || !isMemberClub(world, player.club)) throw new TransferRefused("notListed");
  if (world.paused) throw new TransferRefused("halfTime");
  if (!windowOpen(world.phase, world.date)) throw new TransferRefused("windowClosed");
  if (player.loan) throw new TransferRefused("onLoan");
  if (club.transferBan) throw new TransferRefused("ban");
  if (swapId === undefined && fee <= 0) throw new TransferRefused("noFee");
  if (fee > club.transferBudget) throw new TransferRefused("budget");
  if (swapId === undefined && squadOf(world, club.id).length >= SQUAD_MAX) throw new TransferRefused("squadFull");
  const bid: Bid = { player: player.id, club: club.id, fee: round1000(fee), max: round1000(fee), season: world.season, date: world.date, member: true };
  if (swapId !== undefined) {
    const swap = world.players[swapId];
    if (!swap || swap.club !== club.id) throw new TransferRefused("notYours");
    bid.swap = { player: swap.id, worth: round1000(marketValue(world, swap)) };
    const seller = world.clubs.find((c) => c.id === player.club)!;
    const refusal = memberSwapRefusal(world, bid, player, swap, club, seller);
    if (refusal) throw new TransferRefused(refusal);
  }
  world.bids = [...(world.bids ?? []).filter((b) => !(b.player === player.id && b.club === club.id)), bid];
  return bid;
}

/** Why a swap between two members can't be made at all, whoever asks. */
function memberSwapRefusal(world: World, bid: Bid, player: Player, swap: Player, buyer: Club, seller: Club): TransferRefusal | null {
  if (player.loan || swap.loan) return "onLoan";
  if (heldFor(world, swap.id) !== null || heldFor(world, player.id) !== null) return "held";
  if (bid.swap!.worth + bid.fee < 0) return "swapCash";
  if (shortOfKeepers(world, buyer.id, swap, player) || shortOfKeepers(world, seller.id, player, swap)) return "keepers";
  return null;
}

/** The answering member's club takes a swap: everything is checked again,
 *  their own side first, on the squads as they will be after it. */
function acceptSwap(world: World, bid: Bid, player: Player, club: Club, out: LedgerEntry[], news: News[]): void {
  const buyer = world.clubs.find((c) => c.id === bid.club)!;
  const swap = world.players[bid.swap!.player];
  if (!swap || swap.club !== buyer.id) throw new TransferRefused("swapGone");
  const refusal = memberSwapRefusal(world, bid, player, swap, buyer, club);
  if (refusal) throw new TransferRefused(refusal);
  const { worth } = bid.swap!;
  const cash = bid.fee;
  if (club.transferBan) throw new TransferRefused("ban");
  // Both keep the wage they are on; a side whose bill doesn't grow is never over.
  const over = (side: Club, comes: number, goes: number) => comes > goes && weeklyWages(world, side.id) - goes + comes > side.wageBudget * 1.05;
  if (-cash > club.transferBudget) throw new TransferRefused("budget");
  if (over(club, swap.contract.wage, player.contract.wage)) throw new TransferRefused("wages");
  const owed = sellOnOwed(player, worth + cash);
  if (owed > 0 && club.cash + cash < owed) throw new TransferRefused("noCash");
  const theirs = sellOnOwed(swap, worth);
  if (buyer.transferBan || cash > buyer.transferBudget || over(buyer, player.contract.wage, swap.contract.wage) || (theirs > 0 && buyer.cash - cash < theirs)) {
    throw new TransferRefused("otherSide");
  }
  exchange(world, { buyer, seller: club, player, swap, worth, cash, wage: player.contract.wage, swapWage: swap.contract.wage }, out, news);
}

/** A member takes back a bid of theirs. */
export function withdrawBid(world: World, playerId: number): void {
  const club = memberClub(world);
  world.bids = (world.bids ?? []).filter((b) => !(b.player === playerId && b.club === club.id && b.member));
}

/** The member names a higher fee. Within what the bidder will pay, the sale
 *  is agreed and goes through; over it, the bidder comes back once with its
 *  most, then walks away. */
export function counterBid(world: World, playerId: number, bidder: number, fee: number, out: LedgerEntry[], news: News[]): "sold" | "final" | "withdrawn" {
  const bid = (world.bids ?? []).find((b) => b.player === playerId && b.club === bidder && !b.loan);
  if (!bid) throw new TransferRefused("notListed");
  if (bid.member) throw new TransferRefused("otherMember");
  const max = bid.max ?? bid.fee;
  if (fee <= max) {
    bid.fee = round1000(fee);
    acceptBid(world, playerId, bidder, out, news);
    return "sold";
  }
  if (bid.final || max <= bid.fee) {
    declineBid(world, playerId, bidder);
    return "withdrawn";
  }
  bid.fee = max;
  bid.final = true;
  return "final";
}

/** The member takes a bid: the player goes, the fee comes in. */
export function acceptBid(world: World, playerId: number, bidder: number, out: LedgerEntry[], news: News[]): Bid {
  const club = memberClub(world);
  if (world.paused) throw new TransferRefused("halfTime");
  if (!windowOpen(world.phase, world.date)) throw new TransferRefused("windowClosed");
  const bid = (world.bids ?? []).find((b) => b.player === playerId && b.club === bidder);
  const player = world.players[playerId];
  if (!bid || !player || player.club !== club.id) throw new TransferRefused("notListed");
  if (heldFor(world, playerId) !== null) throw new TransferRefused("held");
  if (bid.loan) {
    acceptLoan(world, bid, news);
    return bid;
  }
  if (bid.swap) {
    acceptSwap(world, bid, player, club, out, news);
    return bid;
  }
  if (squadOf(world, club.id).length <= SQUAD_FLOOR) throw new TransferRefused("squadFloor");
  const buyer = world.clubs.find((c) => c.id === bidder)!;
  // From the buyer's side it is a signing like any other; a member's buys
  // him on the wage he is on.
  if (bid.member) sign(world, buyer, player, bid.fee, out, news, player.contract.wage);
  else sign(world, buyer, player, bid.fee, out, news);
  return bid;
}

export function declineBid(world: World, playerId: number, bidder: number): void {
  world.bids = (world.bids ?? []).filter((b) => !(b.player === playerId && b.club === bidder));
}

/** What releasing a player costs: half the wages left on his contract. */
export function releaseCost(world: World, player: Player): number {
  const weeksThisSeason = 52 * Math.max(0, 1 - world.date / SEASON_DATES);
  const weeks = weeksThisSeason + 52 * Math.max(0, player.contract.until - world.season);
  return round1000((player.contract.wage * weeks) / 2);
}

export function release(world: World, playerId: number, out: LedgerEntry[], news: News[]): number {
  const club = memberClub(world);
  const player = world.players[playerId];
  if (!player || player.club !== club.id) throw new TransferRefused("notYours");
  if (player.loan) throw new TransferRefused("onLoan");
  if (world.paused) throw new TransferRefused("halfTime");
  if (heldFor(world, playerId) !== null) throw new TransferRefused("held");
  if (squadOf(world, club.id).length <= SQUAD_FLOOR) throw new TransferRefused("squadFloor");
  const cost = releaseCost(world, player);
  if (cost > 0) post(world, out, club, "release", -cost, player.id);
  player.club = null;
  if (club.listed) delete club.listed[player.id];
  world.bids = (world.bids ?? []).filter((bid) => bid.player !== player.id);
  news.push({ season: world.season, date: world.date, kind: "released", club: club.id, player: player.id, ...(cost ? { amount: cost } : {}) });
  voidSwapBids(world, news);
  return cost;
}
