// The board (docs/football-plan.md › The board): one objective a season from
// the club's standing in its division, a verdict at season end, a warning for
// missing it badly and dismissal after two such seasons in a row, for AI
// managers and the member alike. Then job offers: clubs whose expectations fit
// the member's record, when dismissed, and at season end when the member's
// reputation has outgrown the club (if job offers are on).
import { styleTactics } from "./ai.js";
import { makeManager } from "./generate.js";
import { rngFor, type Rng } from "./rng.js";
import { staffFor } from "./training.js";
import type { Club, News, SeasonRecord, World } from "./types.js";
import { asClubOf, isMemberClub, removeSeat } from "./seats.js";

export type ObjectiveKind = "title" | "promotion" | "playoffs" | "topHalf" | "midTable" | "survive";

export interface Objective {
  season: number;
  tier: 1 | 2 | 3 | 4;
  kind: ObjectiveKind;
  /** Finish here or higher (promotion through the playoffs also counts for promotion and playoffs). */
  target: number;
}

export type Outcome = "met" | "missed" | "badly";

export interface Verdict {
  season: number;
  club: number;
  tier: 1 | 2 | 3 | 4;
  kind: ObjectiveKind;
  target: number;
  position: number;
  promoted: boolean;
  relegated: boolean;
  outcome: Outcome;
}

export interface BoardState {
  objective: Objective;
  /** Seasons in a row the objective was missed badly. */
  warnings: number;
  /** The half of the season (windowKey) the member last asked for money (requests.ts). */
  asked?: string;
}

export interface Career {
  /** 1–99, like a club's. */
  reputation: number;
  seasons: Verdict[];
  dismissals: number;
}

export interface JobOffers {
  season: number;
  clubs: number[];
  /** The member was dismissed: a job must be taken before the season goes on. */
  dismissed: boolean;
}

// Mirrors season.ts (kept here so the board needs nothing from the season loop).
const AUTO_UP: Record<number, number> = { 2: 2, 3: 2, 4: 3 };
const DOWN: Record<number, number> = { 1: 3, 2: 3, 3: 4 };
const PLAYOFF_LAST: Record<number, number> = { 2: 6, 3: 6, 4: 7 };

/** The board's expectation of a club: from where its reputation ranks it in its division. */
export function objectiveFor(world: World, club: Club): Objective {
  const division = world.clubs.filter((c) => c.tier === club.tier).sort((a, b) => b.reputation - a.reputation || a.id - b.id);
  const rank = division.findIndex((c) => c.id === club.id) + 1;
  const n = division.length;
  const bottom = DOWN[club.tier] ?? 2;
  const base = { season: world.season, tier: club.tier };
  if (club.tier === 1) {
    if (rank === 1) return { ...base, kind: "title", target: 1 };
  } else {
    if (rank <= AUTO_UP[club.tier]) return { ...base, kind: "promotion", target: AUTO_UP[club.tier] };
    if (rank <= PLAYOFF_LAST[club.tier]) return { ...base, kind: "playoffs", target: PLAYOFF_LAST[club.tier] };
  }
  if (rank <= Math.floor(n / 2)) return { ...base, kind: "topHalf", target: Math.floor(n / 2) };
  if (rank <= n - bottom - 4) return { ...base, kind: "midTable", target: n - bottom - 3 };
  return { ...base, kind: "survive", target: n - bottom };
}

/** Every club gets this season's objective, unless it already has one. */
export function ensureObjectives(world: World): void {
  for (const club of world.clubs) {
    if (!club.board || club.board.objective.season !== world.season) {
      club.board = { objective: objectiveFor(world, club), warnings: club.board?.warnings ?? 0 };
    }
  }
}

/** How far below target counts as missing it badly. */
const badMargin = (n: number) => Math.max(3, Math.round(n * 0.2));

export function judge(objective: Objective, position: number, n: number, promoted: boolean, relegated: boolean): Outcome {
  if (position <= objective.target) return "met";
  if ((objective.kind === "promotion" || objective.kind === "playoffs") && promoted) return "met";
  if (relegated && objective.kind !== "survive") return "badly";
  return position - objective.target >= badMargin(n) ? "badly" : "missed";
}

/** The season's verdicts, warnings and dismissals; AI clubs that dismiss a
 *  manager appoint the best free one. Called once the season's record is
 *  made, before the next season starts. */
export function judgeSeason(world: World, record: SeasonRecord, news: News[]): void {
  ensureObjectives(world);
  const rng = rngFor(world.seed, "board", world.season);
  for (const club of world.clubs) {
    const board = club.board!;
    const objective = board.objective;
    const table = record.tables[objective.tier];
    const position = table.findIndex((r) => r.club === club.id) + 1;
    if (!position) continue;
    const promoted = (record.promoted[objective.tier] ?? []).includes(club.id);
    const relegated = (record.relegated[objective.tier] ?? []).includes(club.id);
    const outcome = judge(objective, position, table.length, promoted, relegated);
    const verdict: Verdict = { season: world.season, club: club.id, tier: objective.tier, kind: objective.kind, target: objective.target, position, promoted, relegated, outcome };
    const member = isMemberClub(world, club.id);
    if (member) asClubOf(world, club.id, () => recordCareer(world, verdict, club));
    if (outcome === "met") board.warnings = 0;
    else if (outcome === "badly") board.warnings++;
    if (board.warnings >= 2) {
      board.warnings = 0;
      if (member) asClubOf(world, club.id, () => dismissMember(world, club, news));
      else sackManager(world, club, rng, news);
    } else if (outcome === "badly") {
      news.push({ season: world.season, date: world.date, kind: "objectiveWarning", club: club.id });
    }
  }
  // Managers out of work drift away: keep the best twenty.
  const free = Object.values(world.managers).filter((m) => m.club === null).sort((x, y) => y.tactical - x.tactical);
  for (const manager of free.slice(20)) delete world.managers[manager.id];
}

function recordCareer(world: World, verdict: Verdict, club: Club): void {
  const career = (world.career ??= { reputation: club.reputation, seasons: [], dismissals: 0 });
  career.seasons.push(verdict);
  const beat = Math.max(-6, Math.min(6, (verdict.target - verdict.position) * 0.5));
  const bonus = verdict.outcome === "met" ? 2 : verdict.outcome === "badly" ? -5 : -2;
  const honours = (verdict.promoted ? 5 : 0) + (verdict.position === 1 ? 4 : 0) + (verdict.relegated ? -5 : 0);
  // A manager's name follows the club's a little, and what they did with it
  // more: a good season is worth a few points, a promotion more.
  const next = career.reputation + (club.reputation - career.reputation) * 0.1 + beat + bonus + honours;
  career.reputation = Math.round(Math.max(5, Math.min(99, next)));
}

/** An AI club lets its manager go and appoints the best free manager. */
function sackManager(world: World, club: Club, rng: Rng, news: News[]): void {
  const old = world.managers[club.manager];
  if (old) old.club = null;
  appoint(world, club, rng);
  news.push({ season: world.season, date: world.date, kind: "managerSacked", club: club.id, manager: club.manager, other: old?.id });
}

function appoint(world: World, club: Club, rng: Rng): void {
  const free = Object.values(world.managers).filter((m) => m.club === null && m.age < 70);
  // Better clubs attract better managers: the best free one for a big club,
  // a fair pick from the rest otherwise.
  free.sort((a, b) => b.tactical - a.tactical);
  let chosen = free.length ? free[Math.min(free.length - 1, club.tier === 1 ? 0 : rng.int(0, Math.min(4, free.length - 1)))] : null;
  if (!chosen) {
    chosen = makeManager(rng, world.nextId.manager++, null, 8 + rng.next() * 5);
    world.managers[chosen.id] = chosen;
  }
  chosen.club = club.id;
  club.manager = chosen.id;
  club.personality = chosen.personality;
  club.tactics = styleTactics(chosen.formation, chosen.style);
  club.lineup = null;
  if (club.board) club.board.warnings = 0;
  // Keep a few free managers about for the next club that needs one.
  while (Object.values(world.managers).filter((m) => m.club === null).length < 8) {
    const fresh = makeManager(rng, world.nextId.manager++, null, 8 + rng.next() * 5);
    world.managers[fresh.id] = fresh;
  }
}

function dismissMember(world: World, club: Club, news: News[]): void {
  const career = world.career!;
  career.dismissals++;
  career.reputation = Math.max(5, career.reputation - 8);
  news.push({ season: world.season, date: world.date, kind: "dismissed", club: club.id });
  leaveClub(world, club);
  world.userClub = null;
  world.jobOffers = { season: world.season + 1, clubs: [], dismissed: true };
}

/** The member's old club: a free manager takes over, the member's own business there ends. */
function leaveClub(world: World, club: Club): void {
  club.listed = {};
  club.forLoan = [];
  world.talks = [];
  // The member's coaches were the member's choice: they go free.
  for (const coach of Object.values(world.coaches ?? {})) if (coach.club === club.id) coach.club = null;
  world.bids = (world.bids ?? []).filter((bid) => world.players[bid.player]?.club !== club.id);
  appoint(world, club, rngFor(world.seed, "appoint", world.season, club.id));
}

/** Clubs that would take the member on, at the start of a season. Dismissed:
 *  always some, mostly a step down. In work: only when the member's name has
 *  grown past their club's, and only if job offers are on. */
export function offerJobs(world: World, news: News[]): void {
  const career = world.career;
  if (!career) return;
  const dismissed = world.jobOffers?.dismissed === true && world.userClub === null;
  const current = world.userClub === null ? null : world.clubs.find((c) => c.id === world.userClub) ?? null;
  if (!dismissed) {
    world.jobOffers = null;
    if (!current || world.settings?.jobOffers === false || career.reputation < current.reputation + 10) return;
  }
  const rng = rngFor(world.seed, "jobs", world.season);
  const others = world.clubs.filter((c) => c.id !== current?.id && c.id !== lastClub(world) && !isMemberClub(world, c.id));
  const fit = (c: Club) => (dismissed ? c.reputation <= career.reputation + 4 && c.reputation >= career.reputation - 25 : c.reputation > (current?.reputation ?? 0) + 3 && c.reputation <= career.reputation + 6);
  let pool = others.filter(fit);
  if (dismissed && pool.length < 2) pool = others.filter((c) => c.tier === 4).sort((a, b) => a.reputation - b.reputation).slice(0, 8);
  const clubs = rng.shuffle(pool.map((c) => c.id)).slice(0, dismissed ? 3 : 2);
  if (!clubs.length) return;
  world.jobOffers = { season: world.season, clubs, dismissed };
  news.push({ season: world.season, date: world.date, kind: "jobOffer", club: current?.id ?? lastClub(world) ?? clubs[0], amount: clubs.length });
}

function lastClub(world: World): number | null {
  const seasons = world.career?.seasons ?? [];
  return seasons.length ? seasons[seasons.length - 1].club : null;
}

/** The member takes an offered job. */
export function acceptJob(world: World, clubId: number, news: News[]): void {
  const offers = world.jobOffers;
  if (!offers || !offers.clubs.includes(clubId)) throw new Error("That club has not offered a job");
  if (isMemberClub(world, clubId)) throw new Error("Another member manages that club");
  const old = world.userClub === null ? null : world.clubs.find((c) => c.id === world.userClub) ?? null;
  if (old) leaveClub(world, old);
  const club = world.clubs.find((c) => c.id === clubId)!;
  const manager = world.managers[club.manager];
  if (manager) manager.club = null;
  club.manager = 0;
  club.lineup = null;
  if (club.board) club.board.warnings = 0;
  world.userClub = club.id;
  world.jobOffers = null;
  world.paused = null;
  staffFor(world, club);
  news.push({ season: world.season, date: world.date, kind: "appointed", club: club.id, ...(old ? { other: old.id } : {}) });
}

/** The member turns the offers down (only while in work). */
export function declineJobs(world: World): void {
  if (world.jobOffers?.dismissed) throw new Error("A dismissed manager must take a job");
  world.jobOffers = null;
}

/** A member leaves a shared world (or is removed by its owner): their club,
 *  if they had one, goes to a free manager and their own business there ends. */
export function leaveWorld(world: World, member: string): void {
  const seat = (world.seats ?? []).find((s) => s.member === member);
  if (!seat) throw new Error("Not a member of this world, or the member in focus");
  const clubId = seat.userClub;
  if (clubId !== null && clubId !== undefined) {
    asClubOf(world, clubId, () => leaveClub(world, world.clubs.find((c) => c.id === clubId)!));
  }
  removeSeat(world, member);
}
