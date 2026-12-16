// Club money (docs/football-plan.md › Money). Every pound moves through the
// ledger: these functions write entries and the cash balance moves with them,
// so a club's cash is always the sum of its ledger.
import { DATE_DAYS, dateKind, LEAGUE_DATES, leagueBefore } from "./calendar.js";
import { groundCapacity } from "./generate.js";
import { crowdLimit, seatsInUse, trainingLevel } from "./ground.js";
import { academyLevel } from "./academy.js";
import type { Club, LedgerEntry, LedgerKind, News, World } from "./types.js";

export const TICKET_PRICE: Record<number, number> = { 1: 19, 2: 13, 3: 9, 4: 7 };
/** TV money for a season, paid in ten parts. */
export const TV_MONEY: Record<number, number> = { 1: 15_000_000, 2: 2_300_000, 3: 520_000, 4: 190_000 };
/** Prize money shared out by final position, the top taking most. */
export const PRIZE_POOL: Record<number, number> = { 1: 14_000_000, 2: 2_000_000, 3: 420_000, 4: 150_000 };
/** League rounds on which a TV payment arrives. */
export const TV_DATES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45];
const DAYS_IN_YEAR = 364;

export function post(world: World, out: LedgerEntry[], club: Club, kind: LedgerKind, amount: number, ref?: number): void {
  const value = Math.round(amount);
  if (!value) return;
  club.cash += value;
  const entry: LedgerEntry = { club: club.id, season: world.season, date: world.date, kind, amount: value };
  if (ref !== undefined) entry.ref = ref;
  out.push(entry);
}

/** A club's weekly wage bill: its players, and its coaches (training.ts). */
export function weeklyWages(world: World, clubId: number): number {
  let sum = 0;
  for (const key in world.players) {
    const player = world.players[key];
    if (player.club === clubId) sum += player.contract.wage;
  }
  if (world.coaches) for (const key in world.coaches) if (world.coaches[key].club === clubId) sum += world.coaches[key].wage;
  return sum;
}

/** The crowd at a match: the ground's seats in use, filled by both clubs'
 *  names, up to what the home club's name can draw (ground.ts). */
export function attendance(_world: World, home: Club, away: Club): number {
  const fill = Math.min(1, Math.max(0.2, 0.33 + home.reputation / 135 + away.reputation / 500));
  return Math.round(Math.min(seatsInUse(home) * fill, crowdLimit(home.reputation)));
}

/** Upkeep of a ground and training ground for a whole season. */
export function upkeep(club: Club): number {
  return 5_000 + 10_000 * trainingLevel(club) + 8_000 * (academyLevel(club) - 1) + groundCapacity(club.ground) * 14;
}

/** What the board expects a club to earn in a season, for budgets and the forecast. */
export function expectedIncome(_world: World, club: Club): number {
  const homeGames = club.tier === 1 ? 19 : 23;
  const crowd = Math.min(groundCapacity(club.ground) * Math.min(1, 0.33 + club.reputation / 135 + 0.08), crowdLimit(club.reputation));
  const gate = crowd * TICKET_PRICE[club.tier] * homeGames;
  const tableShare = PRIZE_POOL[club.tier] / (club.tier === 1 ? 20 : 24);
  return gate + TV_MONEY[club.tier] + tableShare;
}

/** Wages and upkeep for the days since the last date, a TV payment when one
 *  is due, and the board stepping in when the cash runs out. */
export function settleDate(world: World, out: LedgerEntry[], news: News[]): void {
  const date = world.date;
  const days = date === 0 ? 7 : DATE_DAYS[date] - DATE_DAYS[date - 1];
  for (const club of world.clubs) {
    post(world, out, club, "wages", -weeklyWages(world, club.id) * (days / 7));
    post(world, out, club, "upkeep", -upkeep(club) * (days / DAYS_IN_YEAR));
    const kind = dateKind(date);
    if (world.phase === "season" && kind.kind === "league" && TV_DATES.includes(kind.round)) post(world, out, club, "tv", TV_MONEY[club.tier] / TV_DATES.length);
    boardSteps(world, club, out, news);
  }
}

/** The rest of the year's wages and upkeep, charged at the end of a season. */
export function settleOffseason(world: World, out: LedgerEntry[], news: News[]): void {
  const days = DAYS_IN_YEAR - DATE_DAYS[DATE_DAYS.length - 1] - 7;
  for (const club of world.clubs) {
    post(world, out, club, "wages", -weeklyWages(world, club.id) * (days / 7));
    post(world, out, club, "upkeep", -upkeep(club) * (days / DAYS_IN_YEAR));
    boardSteps(world, club, out, news);
  }
}

/** The failure ladder: warning, board loan, transfer ban, forced sales
 *  (the sales happen in the market, which `transferBan` and a negative
 *  balance trigger). Repays the loan when there is money to spare. */
export function boardSteps(world: World, club: Club, out: LedgerEntry[], news: News[]): void {
  const month = weeklyWages(world, club.id) * 4;
  if (club.cash < 0) {
    const cap = expectedIncome(world, club) * 0.4;
    const room = Math.max(0, cap - club.boardLoan);
    const loan = Math.min(room, -club.cash + month);
    if (loan > 0) {
      club.boardLoan += Math.round(loan);
      post(world, out, club, "boardLoan", loan);
      news.push({ season: world.season, date: world.date, kind: "boardLoan", club: club.id, amount: Math.round(loan) });
    }
    if (club.cash < 0 && !club.transferBan) {
      club.transferBan = true;
      club.transferBudget = 0;
      news.push({ season: world.season, date: world.date, kind: "transferBan", club: club.id });
    }
    return;
  }
  if (club.boardLoan > 0 && club.cash > month) {
    const repay = Math.min(club.boardLoan, Math.round((club.cash - month) * 0.4));
    club.boardLoan -= repay;
    post(world, out, club, "loanRepayment", -repay);
  }
  if (club.transferBan && club.cash > month) {
    club.transferBan = false;
  }
}

/** A warning when the balance is forecast to go below zero before season end. */
export function forecastWarnings(world: World, news: News[]): void {
  if (world.phase !== "season") return;
  const left = (LEAGUE_DATES - leagueBefore(world.date)) / LEAGUE_DATES;
  for (const club of world.clubs) {
    const income = expectedIncome(world, club) * left;
    const costs = (weeklyWages(world, club.id) * 52 + upkeep(club)) * left * 0.83;
    if (club.cash + income - costs < 0 && !news.some((n) => n.kind === "boardWarning" && n.club === club.id && n.season === world.season)) {
      news.push({ season: world.season, date: world.date, kind: "boardWarning", club: club.id });
    }
  }
}

/** Prize money by final position. */
export function prizeMoney(tier: number, position: number, clubs: number): number {
  const weight = clubs + 1 - position;
  return (PRIZE_POOL[tier] * 2 * weight) / (clubs * (clubs + 1));
}
