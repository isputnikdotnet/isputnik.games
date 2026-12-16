// Asking the board, phase 3 (docs/football-plan.md › The board): the member
// may ask for more to spend on fees or on wages, once in each half of the
// season, and the answer turns on what the club can afford and how the
// board feels about the manager. Moving money between the two budgets needs
// no one's leave. What is granted lasts until the budgets are set again in
// the summer.
import { windowKey } from "./contracts.js";
import { SEASON_DATES } from "./calendar.js";
import { expectedIncome, weeklyWages } from "./finance.js";
import { leagueTable } from "./season.js";
import { ensureObjectives } from "./board.js";
import { TransferRefused } from "./refusal.js";
import type { Club, News, World } from "./types.js";

export type Outlook = "start" | "onCourse" | "behind" | "wellBehind";
export type BudgetKind = "transfer" | "wages";
export type BoardAnswer = { outcome: "granted" | "partly" | "refused"; granted: number; reason?: "cash" | "confidence" };

/** How the season is going against the objective. */
export function outlookOf(world: World, club: Club): { outlook: Outlook; position: number; played: number; clubs: number } {
  ensureObjectives(world);
  const table = leagueTable(world, club.tier);
  const position = table.findIndex((r) => r.club === club.id) + 1;
  const played = table.find((r) => r.club === club.id)?.played ?? 0;
  const gap = position - club.board!.objective.target;
  const outlook = played === 0 ? "start" : gap <= 0 ? "onCourse" : gap < Math.max(3, Math.round(table.length * 0.2)) ? "behind" : "wellBehind";
  return { outlook, position, played, clubs: table.length };
}

/** 0–100: the board's faith in the member. The objective so far, last
 *  season's verdict, any warning, and the manager's name against the club's. */
export function confidenceOf(world: World, club: Club): number {
  const { outlook } = outlookOf(world, club);
  const career = world.career;
  const last = career?.seasons.filter((v) => v.club === club.id).at(-1);
  let score = 55;
  score += { start: 0, onCourse: 15, behind: -10, wellBehind: -25 }[outlook];
  if (last) score += last.outcome === "met" ? 10 : last.outcome === "badly" ? -15 : -5;
  score -= 20 * (club.board?.warnings ?? 0);
  if (career) score += Math.max(-10, Math.min(15, (career.reputation - club.reputation) / 2));
  return Math.round(Math.max(0, Math.min(100, score)));
}

/** The most the club could find, on top of what it already allows. */
export function headroom(world: World, club: Club, kind: BudgetKind): number {
  if (club.boardLoan > 0 || club.transferBan) return 0;
  if (kind === "transfer") return Math.max(0, Math.round((club.cash * 0.7 - club.transferBudget) / 1000) * 1000);
  // Wages may go as far as the whole expected income, while the bank can carry it.
  const ceiling = expectedIncome(world, club) / 52 + Math.max(0, club.cash) / 104;
  return Math.max(0, Math.round((ceiling - club.wageBudget) / 10) * 10);
}

export function canAsk(world: World, club: Club): boolean {
  return club.board?.asked !== windowKey(world);
}

/** The member asks for more in one budget. */
export function askBoard(world: World, kind: BudgetKind, amount: number, news: News[]): BoardAnswer {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) throw new Error("No member's club");
  if (world.paused) throw new TransferRefused("halfTime");
  ensureObjectives(world);
  if (!canAsk(world, club)) throw new TransferRefused("askedAlready");
  club.board!.asked = windowKey(world);
  const room = headroom(world, club, kind);
  const confidence = confidenceOf(world, club);
  const share = confidence >= 70 ? 1 : confidence >= 45 ? 0.5 : 0;
  const step = kind === "transfer" ? 1000 : 10;
  const granted = Math.floor(Math.min(amount, room * share) / step) * step;
  const answer: BoardAnswer =
    granted >= amount ? { outcome: "granted", granted: amount }
    : granted > 0 ? { outcome: "partly", granted }
    : { outcome: "refused", granted: 0, reason: room === 0 ? "cash" : "confidence" };
  if (kind === "transfer") club.transferBudget += answer.granted;
  else club.wageBudget += answer.granted;
  if (answer.granted > 0) news.push({ season: world.season, date: world.date, kind: kind === "transfer" ? "budgetRaised" : "wagesRaised", club: club.id, amount: answer.granted });
  return answer;
}

/** Weeks of wages a sum of fees pays for, from now to the summer. */
export function weeksLeft(world: World): number {
  return Math.max(4, Math.round(52 * (1 - world.date / SEASON_DATES)));
}

/** Moves money between the budgets: fees into weekly wages for the rest of
 *  the season, or wage room back into fees. Wages can't drop below the bill. */
export function moveBudget(world: World, from: BudgetKind, amount: number): { transferBudget: number; wageBudget: number } {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) throw new Error("No member's club");
  if (world.paused) throw new TransferRefused("halfTime");
  const weeks = weeksLeft(world);
  if (from === "transfer") {
    if (amount > club.transferBudget) throw new TransferRefused("budget");
    const weekly = Math.floor(amount / weeks / 10) * 10;
    club.transferBudget -= weekly * weeks;
    club.wageBudget += weekly;
  } else {
    if (club.wageBudget - amount < weeklyWages(world, club.id)) throw new TransferRefused("wages");
    const fees = Math.floor((amount * weeks) / 1000) * 1000;
    // Fees are paid at once: the bank must hold them.
    if (club.transferBudget + fees > Math.max(0, club.cash)) throw new TransferRefused("noCash");
    club.wageBudget -= amount;
    club.transferBudget += fees;
  }
  return { transferBudget: club.transferBudget, wageBudget: club.wageBudget };
}
