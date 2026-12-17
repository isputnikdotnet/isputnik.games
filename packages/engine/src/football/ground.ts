// Growing the club, phase 4 (docs/football-plan.md › Stadiums): a ground is
// built one side at a time, a roof or floodlights at a time, and the
// training ground a level at a time. The work is paid for up front and
// takes a number of dates; a stand being rebuilt holds half its crowd
// meanwhile. The crowd a club can draw is capped by its name, so a bigger
// ground pays only once the reputation is there to fill it. AI clubs build
// the same way, when their crowds outgrow the ground and the money allows.
import { ACADEMY_COST, ACADEMY_MAX, academyLevel } from "./academy.js";
import { post } from "./finance.js";
import { groundCapacity, STAND_CAPACITY } from "./generate.js";
import { TransferRefused } from "./refusal.js";
import type { Rng } from "./rng.js";
import type { Club, Ground, LedgerEntry, News, StandSize, World } from "./types.js";
import { isMemberClub } from "./seats.js";

/** One piece of building under way at a club. */
export type Works =
  | { kind: "stand"; side: 0 | 1 | 2 | 3; size: StandSize; left: number; cost: number }
  | { kind: "roof"; side: 0 | 1 | 2 | 3; left: number; cost: number }
  | { kind: "floodlights"; left: number; cost: number }
  | { kind: "training"; level: number; left: number; cost: number }
  | { kind: "academy"; level: number; left: number; cost: number };

export type Project =
  | { kind: "stand"; side: 0 | 1 | 2 | 3 }
  | { kind: "roof"; side: 0 | 1 | 2 | 3 }
  | { kind: "floodlights" }
  | { kind: "training" }
  | { kind: "academy" };

/** Ends hold less than the sides. */
const SIDE_SHARE = [1, 1, 0.7, 0.7];
const PER_SEAT = 600;
const STAND_FIXED = 60_000;
const ROOF_PER_SEAT = 40;
const FLOODLIGHTS = 250_000;
/** The cost of reaching each training-ground level. */
const TRAINING_COST = [0, 0, 250_000, 800_000, 2_000_000, 5_000_000];
export const TRAINING_MAX = 5;

/** The training ground a club starts with, by division. */
export function defaultTraining(tier: 1 | 2 | 3 | 4): number {
  return tier === 1 ? 4 : tier === 2 ? 3 : 2;
}

export function trainingLevel(club: Club): number {
  return club.trainingGround ?? defaultTraining(club.tier);
}

/** Seats on one side. */
export function sideSeats(ground: Ground, side: number, size: StandSize = ground.stands[side].size): number {
  return Math.round(STAND_CAPACITY[size] * SIDE_SHARE[side]);
}

/** The seats in use: a side being rebuilt holds half. */
export function seatsInUse(club: Club): number {
  const full = groundCapacity(club.ground);
  const works = club.works;
  if (works?.kind !== "stand") return Math.round(full);
  return Math.round(full - sideSeats(club.ground, works.side) / 2);
}

/** The most a club's name will draw, however big its ground. */
export function crowdLimit(reputation: number): number {
  return Math.round(66 * Math.pow(Math.max(5, reputation), 1.55));
}

/** What a project costs and how many dates it takes; null when it can't be done. */
export function quote(club: Club, project: Project): { cost: number; dates: number; size?: StandSize; level?: number } | null {
  const ground = club.ground;
  switch (project.kind) {
    case "stand": {
      const now = ground.stands[project.side].size;
      if (now >= 4) return null;
      const size = (now + 1) as StandSize;
      const added = sideSeats(ground, project.side, size) - sideSeats(ground, project.side);
      return { cost: Math.round((STAND_FIXED + added * PER_SEAT) / 1000) * 1000, dates: 3 + 3 * size, size };
    }
    case "roof": {
      const stand = ground.stands[project.side];
      if (stand.roof || stand.size === 0) return null;
      return { cost: Math.round((30_000 + sideSeats(ground, project.side) * ROOF_PER_SEAT) / 1000) * 1000, dates: 4 };
    }
    case "floodlights":
      return ground.floodlights ? null : { cost: FLOODLIGHTS, dates: 3 };
    case "training": {
      const level = trainingLevel(club) + 1;
      if (level > TRAINING_MAX) return null;
      return { cost: TRAINING_COST[level], dates: 8, level };
    }
    case "academy": {
      const level = academyLevel(club) + 1;
      if (level > ACADEMY_MAX) return null;
      return { cost: ACADEMY_COST[level], dates: 6, level };
    }
  }
}

/** Starts a project at a club, paid now from the bank. */
export function startWorks(world: World, club: Club, project: Project, out: LedgerEntry[], news: News[]): Works {
  if (club.works) throw new TransferRefused("building");
  const price = quote(club, project);
  if (!price) throw new TransferRefused("cantBuild");
  if (club.cash < price.cost) throw new TransferRefused("noCash");
  post(world, out, club, "construction", -price.cost);
  // What is spent on building can't also be spent on players.
  club.transferBudget = Math.max(0, Math.min(club.transferBudget, club.cash));
  const base = { left: price.dates, cost: price.cost };
  const works: Works =
    project.kind === "stand" ? { kind: "stand", side: project.side, size: price.size!, ...base }
    : project.kind === "roof" ? { kind: "roof", side: project.side, ...base }
    : project.kind === "floodlights" ? { kind: "floodlights", ...base }
    : project.kind === "training" ? { kind: "training", level: price.level!, ...base }
    : { kind: "academy", level: price.level!, ...base };
  club.works = works;
  if (isMemberClub(world, club.id)) news.push({ season: world.season, date: world.date, kind: "worksStarted", club: club.id, amount: price.cost });
  return works;
}

function finish(world: World, club: Club, news: News[]): void {
  const works = club.works;
  if (!works) return;
  if (works.kind === "stand") club.ground.stands[works.side] = { size: works.size, roof: works.size >= 2 || club.ground.stands[works.side].roof };
  else if (works.kind === "roof") club.ground.stands[works.side].roof = true;
  else if (works.kind === "floodlights") club.ground.floodlights = true;
  else if (works.kind === "training") club.trainingGround = works.level;
  else club.academy = works.level;
  club.works = undefined;
  if (isMemberClub(world, club.id)) news.push({ season: world.season, date: world.date, kind: "worksDone", club: club.id });
}

/** A date's work done at every club. */
export function buildDate(world: World, news: News[]): void {
  for (const club of world.clubs) {
    if (!club.works) continue;
    club.works.left--;
    if (club.works.left <= 0) finish(world, club, news);
  }
}

/** The summer is long enough to finish anything. */
export function buildSummer(world: World, news: News[]): void {
  for (const club of world.clubs) finish(world, club, news);
}

/** AI clubs build when their crowd has well outgrown the ground and the bank
 *  can carry it three times over: ambitious boards most, thrifty ones least. */
export function aiBuild(world: World, rng: Rng, out: LedgerEntry[], news: News[]): void {
  for (const club of world.clubs) {
    if (isMemberClub(world, club.id) || club.works || club.boardLoan > 0) continue;
    const fill = Math.min(1, 0.33 + club.reputation / 135 + 0.08);
    if (crowdLimit(club.reputation) < groundCapacity(club.ground) * fill * 1.3) continue;
    const chance = club.personality === "ambitious" ? 0.25 : club.personality === "thrifty" ? 0.05 : 0.12;
    if (!rng.chance(chance)) continue;
    // The smallest side first.
    const side = ([0, 1, 2, 3] as const).filter((s) => club.ground.stands[s].size < 4).sort((a, b) => club.ground.stands[a].size - club.ground.stands[b].size)[0];
    if (side === undefined) continue;
    const price = quote(club, { kind: "stand", side });
    if (!price || club.cash < price.cost * 3) continue;
    startWorks(world, club, { kind: "stand", side }, out, news);
  }
}
