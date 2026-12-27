// Contracts and talks, phase 3's market (docs/football-plan.md › Transfers):
// what a player wants, from his level, age, the role he'd have, his ambition
// and his mood; renewing the member's contracts; and the haggling of a move,
// the selling club over the fee and the player over the wage, three rounds
// each before they break the talks off until the next window.
import { squadOf } from "./ai.js";
import { LEAGUE_AT, leagueBefore, windowOpen } from "./calendar.js";
import { weeklyWages } from "./finance.js";
import { TIER_LEVEL, wageFor } from "./generate.js";
import { askingWage, exchange, groupOf, marketValue, shiftOf, sign, SQUAD_FLOOR, SQUAD_MAX, worth, type Group } from "./market.js";
import { playerLevel } from "./ratings.js";
import { rngFor } from "./rng.js";
import { benchFactor, coachingOf } from "./training.js";
import { TransferRefused, type TransferRefusal } from "./refusal.js";
import { transferList } from "./transfers.js";
import type { Club, LedgerEntry, News, Player, Talk, World } from "./types.js";
import { isMemberClub } from "./seats.js";
import { heldFor, sellOnOwed, swapFor } from "./swaps.js";

export type Role = "key" | "regular" | "squad" | "fringe";

/** How many of each group start. */
const STARTERS: Record<Group, number> = { GK: 1, D: 4, M: 4, A: 2 };
/** Offers turned down before a side breaks the talks off. */
const ROUNDS = 3;
/** A sell-on share is worth this much of the player's value to his club, per 10%. */
const SELL_ON_WORTH = 0.05;
export const SELL_ON_SHARES = [0, 10, 20, 30] as const;

const round10 = (n: number) => Math.round(n / 10) * 10;
const round1000 = (n: number) => Math.round(n / 1000) * 1000;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Talks belong to a window (or, for renewals, a season): a new one starts afresh. */
export function windowKey(world: World): string {
  if (world.phase === "finished") return `${world.season + 1}:0`;
  return `${world.season}:${leagueBefore(world.date) < 22 ? 0 : 1}`;
}

/** 1–20: how much a player wants to play at the highest level he can.
 *  Drawn from the world's seed, the same for the player all his career. */
export function ambitionOf(world: World, player: Player): number {
  return clamp(Math.round(10 + rngFor(world.seed, "ambition", player.id).normal() * 4), 1, 20);
}

/** The division a player's level belongs in, in the world as it stands now. */
export function naturalTier(world: World, player: Player): 1 | 2 | 3 | 4 {
  const level = playerLevel(player) - shiftOf(world);
  if (level >= (TIER_LEVEL[1] + TIER_LEVEL[2]) / 2) return 1;
  if (level >= (TIER_LEVEL[2] + TIER_LEVEL[3]) / 2) return 2;
  if (level >= (TIER_LEVEL[3] + TIER_LEVEL[4]) / 2) return 3;
  return 4;
}

/** The part a player would have in a club's squad: among its three best, a
 *  starter in his group, the next in line, or further back. */
export function roleAt(world: World, player: Player, clubId: number): Role {
  const level = playerLevel(player);
  const group = groupOf(player);
  let above = 0;
  let better = 0;
  for (const other of squadOf(world, clubId)) {
    if (other.id === player.id) continue;
    const otherLevel = playerLevel(other);
    if (otherLevel <= level) continue;
    above++;
    if (groupOf(other) === group) better++;
  }
  if (above < 3) return "key";
  if (better < STARTERS[group]) return "regular";
  if (better < STARTERS[group] * 2) return "squad";
  return "fringe";
}

export interface Demand {
  /** The weekly wage he will sign for, no less. */
  wage: number;
  /** The contract length he'd like, in seasons; each season off it costs more. */
  years: number;
  refusal: TransferRefusal | null;
}

const ROLE_PAY: Record<Role, number> = { key: 1.1, regular: 1, squad: 1.1, fringe: 1.25 };

/** What a player wants to sign for a club: to join it, or to stay. */
export function demandFor(world: World, player: Player, club: Club, renewing: boolean): Demand {
  const level = playerLevel(player);
  const ambition = ambitionOf(world, player);
  const role = roleAt(world, player, club.id);
  const gap = club.tier - naturalTier(world, player);
  const going = wageFor(level, player.age, shiftOf(world));
  let wage: number;
  if (renewing) {
    // Staying: the going rate for his part in the side, and no less than he
    // earns now, unless he has dropped down it or is past his best.
    const raise = role === "key" ? 1.1 : role === "regular" ? 1.05 : role === "squad" ? 1 : 0.9;
    const keep = (role === "key" || role === "regular" ? 1 : role === "squad" ? 0.9 : 0.8) * (player.age >= 31 ? 0.9 : 1);
    wage = Math.max(going * raise, player.contract.wage * keep);
  } else {
    wage = Math.max(going, player.contract.wage) * ROLE_PAY[role];
  }
  // A player too good for the division wants paying for it, the ambitious most.
  if (gap > 0) wage *= 1 + gap * 0.05 * (ambition / 10);
  if (renewing && player.morale < 35) wage *= 1.15;
  const years = Math.min(maxYears(player), player.age >= 30 ? 3 : ambition >= 13 && player.age < 26 ? 2 : 3);
  let refusal: TransferRefusal | null = null;
  if (renewing && player.morale < 15) refusal = "unhappy";
  else if (ambition >= 16 && gap >= 2) refusal = "ambition";
  else if (role === "fringe" && player.age < 29 && ambition >= (renewing ? 14 : 12)) refusal = "playingTime";
  return { wage: round10(Math.max(100, wage)), years, refusal };
}

/** The wage a player's demand comes to for a contract of so many seasons. */
export function wageForYears(demand: Demand, years: number): number {
  return round10(demand.wage * (1 + 0.06 * Math.abs(years - demand.years)));
}

/** Longest contract a player will sign: shorter for the old. */
export function maxYears(player: Player): number {
  return player.age >= 33 ? 1 : player.age >= 31 ? 2 : 4;
}

export type Outcome = "accepted" | "countered" | "rejected" | "walkedOut";
export interface Answer {
  outcome: Outcome;
  /** What they'd take, when they say. */
  counter?: number;
  /** Why the player won't sign at any price. */
  reason?: TransferRefusal;
}

/** One round of haggling. The first counter asks a little over what they'd
 *  take, the second less; a third refusal ends the talks. */
export function haggle(offer: number, demand: number, tries: number, round: (n: number) => number): Answer {
  if (offer >= demand) return { outcome: "accepted" };
  if (tries >= ROUNDS - 1) return { outcome: "walkedOut" };
  if (offer < demand * 0.6) return { outcome: "rejected" };
  return { outcome: "countered", counter: round(demand * (tries === 0 ? 1.12 : 1.05)) };
}

function memberClub(world: World): Club {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) throw new Error("No member's club");
  return club;
}

/** The talks with a player in this window, started if need be. */
export function talkFor(world: World, playerId: number, kind: Talk["kind"], start = true): Talk | null {
  const owner = world.players[playerId]?.club ?? null;
  if (kind !== "renew" && owner !== world.userClub && isMemberClub(world, owner)) throw new TransferRefused("otherMember");
  const key = windowKey(world);
  world.talks = (world.talks ?? []).filter((t) => t.key === key && world.players[t.player]);
  let talk = world.talks.find((t) => t.player === playerId && t.kind === kind) ?? null;
  if (!talk && start) {
    talk = { player: playerId, kind, key, feeTries: 0, wageTries: 0 };
    world.talks.push(talk);
  }
  return talk;
}

function contractUntil(world: World, years: number): number {
  // Before a ball is kicked the season ahead counts as the first.
  const first = world.phase === "season" && world.date === 0 ? world.season : world.season + 1;
  return first + years - 1;
}

// ── Renewals ────────────────────────────────────────────────────────────────

/** A contract may be renewed in its last two seasons. */
export function canRenew(world: World, player: Player): boolean {
  return player.contract.until <= world.season + 1;
}

/** A guide to what a player at his level earns, for the member to start from. */
export function wageGuide(world: World, player: Player): number {
  return wageFor(playerLevel(player), player.age, shiftOf(world));
}

export function offerRenewal(world: World, playerId: number, wage: number, years: number, news: News[]): Answer {
  const club = memberClub(world);
  const player = world.players[playerId];
  // His own, at the club or lent out; not one borrowed.
  const own = player && (player.loan ? player.loan.from === club.id : player.club === club.id);
  if (!player || !own) throw new TransferRefused("notYours");
  if (world.paused) throw new TransferRefused("halfTime");
  if (heldFor(world, playerId) !== null) throw new TransferRefused("held");
  if (!canRenew(world, player)) throw new TransferRefused("notYet");
  years = clamp(Math.round(years), 1, maxYears(player));
  const talk = talkFor(world, playerId, "renew")!;
  if (talk.off) throw new TransferRefused("talksOff");
  const demand = demandFor(world, player, club, true);
  if (demand.refusal) {
    talk.off = "player";
    return { outcome: "walkedOut", reason: demand.refusal };
  }
  if (wage > player.contract.wage && weeklyWages(world, club.id) - player.contract.wage + wage > club.wageBudget * 1.05) throw new TransferRefused("wages");
  const answer = haggle(wage, wageForYears(demand, years), talk.wageTries, round10);
  if (answer.outcome === "accepted") {
    // A renewal adds seasons after the ones the contract already covers.
    player.contract = { wage: round10(wage), until: Math.max(player.contract.until, world.season) + years };
    world.talks = world.talks!.filter((t) => t !== talk);
    news.push({ season: world.season, date: world.date, kind: "renewed", club: club.id, player: player.id, amount: player.contract.wage });
  } else {
    talk.wageTries++;
    if (answer.outcome === "walkedOut") talk.off = "player";
  }
  return answer;
}

// ── Buying ──────────────────────────────────────────────────────────────────

/** What the market looks like now, worked out once for a page of players:
 *  the list prices, who isn't for sale, and how big each squad is. */
export interface MarketIndex {
  listed: Map<number, number>;
  keep: Set<number>;
  sizes: Map<number, number>;
}

export function marketIndex(world: World): MarketIndex {
  const listed = new Map<number, number>();
  for (const l of transferList(world)) if (l.club) listed.set(l.player.id, l.fee);
  const squads = new Map<number, Player[]>();
  const sizes = new Map<number, number>();
  for (const key in world.players) {
    const p = world.players[key];
    if (p.club === null) continue;
    sizes.set(p.club, (sizes.get(p.club) ?? 0) + 1);
    if (p.loan) continue;
    const list = squads.get(p.club) ?? [];
    list.push(p);
    squads.set(p.club, list);
  }
  const keep = new Set<number>();
  for (const squad of squads.values()) {
    squad.sort((a, b) => worth(b) - worth(a));
    // A squad too thin to sell keeps everyone; any club keeps its three best.
    (squad.length <= SQUAD_FLOOR + 1 ? squad : squad.slice(0, 3)).forEach((p) => keep.add(p.id));
  }
  return { listed, keep, sizes };
}

/** What a club wants for a player, or null when he is not for sale: one of
 *  its three best, or the squad too thin to sell. A player on its list goes
 *  at the list price; one in his last season comes cheaper. */
export function askingPrice(world: World, player: Player, index = marketIndex(world)): number | null {
  if (player.club === null) return 0;
  if (player.loan) return null;
  const listed = index.listed.get(player.id);
  if (listed !== undefined) return listed;
  if (index.keep.has(player.id)) return null;
  const last = player.contract.until <= world.season ? 0.6 : 1;
  return round1000(marketValue(world, player) * 1.5 * last);
}

/** Why the member can't talk to a player at all, before a word is said. With
 *  a player going the other way a full squad is no bar: it stays as big. */
export function blockedFor(world: World, player: Player, buyer: Club, index = marketIndex(world), swapping = false): TransferRefusal | null {
  if (world.paused) return "halfTime";
  if (player.club === buyer.id) return "notYours";
  if (player.loan) return "onLoan";
  if (isMemberClub(world, player.club)) return "otherMember";
  if (buyer.transferBan && player.club !== null) return "ban";
  if (player.club !== null && !windowOpen(world.phase, world.date)) return "windowClosed";
  if (!swapping && (index.sizes.get(buyer.id) ?? 0) >= SQUAD_MAX) return "squadFull";
  const seller = player.club === null ? null : world.clubs.find((c) => c.id === player.club)!;
  if (seller && buyer.tier - seller.tier >= 2) return "tooFarDown";
  if (player.club !== null && askingPrice(world, player, index) === null) return "notForSale";
  return null;
}

/** The member's offer to a club for its player. A sell-on share counts for
 *  part of the fee, and so does one of the member's players going the other
 *  way (swaps.ts); the club pays no cash on top of its own player. */
export function offerFee(world: World, playerId: number, fee: number, sellOn: number, swapId?: number): Answer {
  const buyer = memberClub(world);
  const player = world.players[playerId];
  if (!player || player.club === null) throw new TransferRefused("notListed");
  const blocked = blockedFor(world, player, buyer, undefined, swapId !== undefined);
  if (blocked) throw new TransferRefused(blocked);
  if (fee > buyer.transferBudget) throw new TransferRefused("budget");
  const mine = swapId === undefined ? null : world.players[swapId];
  if (mine === undefined) throw new TransferRefused("notYours");
  const swap = mine ? swapFor(world, mine, player, buyer) : null;
  // No use to them: they say so, and it isn't a refusal that counts.
  if (swap?.refusal) throw new TransferRefused(swap.refusal);
  const share = SELL_ON_SHARES.includes(sellOn as never) ? sellOn : 0;
  const talk = talkFor(world, playerId, "join")!;
  if (talk.off) throw new TransferRefused("talksOff");
  if (talk.fee !== undefined) return { outcome: "accepted" };
  const index = marketIndex(world);
  const asking = askingPrice(world, player, index)!;
  const credit = marketValue(world, player) * SELL_ON_WORTH * (share / 10) + (swap?.worth ?? 0);
  const answer = haggle(fee + credit, asking, talk.feeTries, round1000);
  // A club never asks more than the price it put on the list.
  if (answer.counter && index.listed.has(player.id)) answer.counter = Math.min(answer.counter, asking);
  if (answer.outcome === "accepted") {
    talk.fee = round1000(fee);
    talk.sellOn = share;
    // Worth more than they ask: the deal is still only worth what they ask.
    if (mine && swap) talk.swap = { player: mine.id, worth: Math.min(swap.worth, asking), club: player.club };
  } else {
    talk.feeTries++;
    // The counter is a fee: the share and the player already offered still count.
    if (answer.counter) answer.counter = Math.max(round1000(fee) + 1000, round1000(answer.counter - credit));
    if (answer.outcome === "walkedOut") talk.off = "club";
  }
  return answer;
}

/** The member calls off a deal whose fee was agreed. The player held for it
 *  is free again; the club remembers the offers it turned down. */
export function callOff(world: World, playerId: number): void {
  const talk = talkFor(world, playerId, "join", false);
  if (!talk || talk.fee === undefined) throw new TransferRefused("notListed");
  delete talk.fee;
  delete talk.sellOn;
  delete talk.swap;
}

/** The member's offer to the player: a wage and a length. With his club's
 *  fee agreed (or as a free agent), agreement is a signing. */
export function offerTerms(world: World, playerId: number, wage: number, years: number, out: LedgerEntry[], news: News[]): Answer {
  const buyer = memberClub(world);
  const player = world.players[playerId];
  if (!player) throw new TransferRefused("notListed");
  const talk = talkFor(world, playerId, "join")!;
  const blocked = blockedFor(world, player, buyer, undefined, talk.swap !== undefined);
  if (blocked) throw new TransferRefused(blocked);
  if (talk.off) throw new TransferRefused("talksOff");
  // The club that agreed to the swap still has the one, and the member the other.
  const mine = talk.swap ? world.players[talk.swap.player] : undefined;
  if (talk.swap) {
    if (!mine || mine.club !== buyer.id || player.club !== talk.swap.club) throw new TransferRefused("swapGone");
    const { refusal } = swapFor(world, mine, player, buyer);
    if (refusal) throw new TransferRefused(refusal);
    const owed = sellOnOwed(mine, talk.swap.worth);
    if (owed > 0 && buyer.cash - (talk.fee ?? 0) < owed) throw new TransferRefused("noCash");
  }
  if (player.club !== null && talk.fee === undefined) throw new TransferRefused("noFee");
  const fee = talk.fee ?? 0;
  if (fee > buyer.transferBudget) throw new TransferRefused("budget");
  if (weeklyWages(world, buyer.id) - (mine?.contract.wage ?? 0) + wage > buyer.wageBudget * 1.05) throw new TransferRefused("wages");
  years = clamp(Math.round(years), 1, maxYears(player));
  const demand = joinDemand(world, player, buyer);
  if (demand.refusal) {
    talk.off = "player";
    return { outcome: "walkedOut", reason: demand.refusal };
  }
  const answer = haggle(wage, wageForYears(demand, years), talk.wageTries, round10);
  if (answer.outcome === "accepted") {
    const seller = player.club;
    if (talk.swap && mine) {
      const club = world.clubs.find((c) => c.id === seller)!;
      exchange(world, { buyer, seller: club, player, swap: mine, worth: talk.swap.worth, cash: fee, wage: round10(wage), swapWage: askingWage(world, mine) }, out, news);
    } else {
      sign(world, buyer, player, fee, out, news, round10(wage));
    }
    player.contract.until = contractUntil(world, years);
    if (talk.sellOn && seller !== null) player.sellOn = { club: seller, percent: talk.sellOn };
    world.talks = world.talks!.filter((t) => t !== talk);
  } else {
    talk.wageTries++;
    if (answer.outcome === "walkedOut") talk.off = "player";
  }
  return answer;
}

/** What a player wants to join the member's club: his demand, a fifth more
 *  for a step down a division. */
export function joinDemand(world: World, player: Player, buyer: Club): Demand {
  const demand = demandFor(world, player, buyer, false);
  const from = player.club === null ? buyer.tier : world.clubs.find((c) => c.id === player.club)!.tier;
  const down = Math.max(0, buyer.tier - from);
  return { ...demand, wage: round10(demand.wage * (1 + 0.2 * down)) };
}

// ── Contracts running out, and how players feel ─────────────────────────────

/** The member is told twice a season, after the winter window and with two
 *  league dates left, how many contracts end with it. */
export function contractWarnings(world: World, news: News[]): void {
  if (world.userClub === null || world.phase !== "season" || (world.date !== LEAGUE_AT[27] && world.date !== LEAGUE_AT[44])) return;
  const ending = squadOf(world, world.userClub).filter((p) => !p.loan && p.contract.until <= world.season);
  if (ending.length) news.push({ season: world.season, date: world.date, kind: "contractEnding", club: world.userClub, amount: ending.length });
}

/** After a date: players who expected to play and didn't lose a little
 *  heart; a member's player who has lost it all says so, once a season. */
export function playingTime(world: World, playing: Set<number>, picked: Set<number>, news: News[]): void {
  for (const clubId of playing) {
    const squad = squadOf(world, clubId).filter((p) => p.injury === 0 && p.suspension === 0);
    // The ones who'd start on level, group by group.
    const best = new Set<number>();
    for (const group of ["GK", "D", "M", "A"] as Group[]) {
      squad.filter((p) => groupOf(p) === group).sort((x, y) => playerLevel(y) - playerLevel(x)).slice(0, STARTERS[group]).forEach((p) => best.add(p.id));
    }
    const loss = 5 * benchFactor(coachingOf(world, clubId));
    for (const player of squad) {
      if (picked.has(player.id) || !best.has(player.id)) continue;
      // Ten dates or so left out and he has had enough (the daily drift back to 50 pulls against it).
      player.morale = Math.max(0, player.morale - loss);
      if (isMemberClub(world, clubId) && player.morale < 20 && !news.some((n) => n.kind === "unhappy" && n.player === player.id) &&
        !world.news.some((n) => n.kind === "unhappy" && n.player === player.id && n.season === world.season)) {
        news.push({ season: world.season, date: world.date, kind: "unhappy", club: clubId, player: player.id });
      }
    }
  }
}
