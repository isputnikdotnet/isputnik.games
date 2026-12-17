// Training with coaches, phase 3 (docs/football-plan.md › Training): the
// member's staff of up to three coaches, each 1–20 at development, fitness,
// discipline and motivation, where the best of the staff in each counts;
// and the club's training, a focus and an intensity. They act on the
// member's players only: AI clubs train as an average staff would, so the
// world's balance is what it was.
import { pickNationality, personName } from "./generate.js";
import { SEASON_DATES } from "./calendar.js";
import { post } from "./finance.js";
import { TransferRefused } from "./refusal.js";
import { trainingLevel } from "./ground.js";
import { rngFor, type Rng } from "./rng.js";
import type { Attribute, Club, Coach, LedgerEntry, News, Training, World } from "./types.js";
import { isMemberClub, memberClubs } from "./seats.js";

export const STAFF_MAX = 3;
/** Free coaches kept around to hire. */
const FREE_COACHES = 12;
export const DEFAULT_TRAINING: Training = { focus: "balanced", intensity: 1 };
/** What an average staff gives: every effect at its neutral value. */
const AVERAGE = 10;

export type CoachSkill = "development" | "fitness" | "discipline" | "motivation";
export const COACH_SKILLS: readonly CoachSkill[] = ["development", "fitness", "discipline", "motivation"];

/** The attributes a focus brings on more, the rest less. */
export const FOCUS_ATTRIBUTES: Record<Exclude<Training["focus"], "balanced">, readonly Attribute[]> = {
  fitness: ["pace", "stamina", "strength", "workRate"],
  attack: ["shooting", "dribbling", "crossing", "composure"],
  defence: ["tackling", "heading", "positioning", "strength"],
  technique: ["passing", "dribbling", "vision", "crossing"]
};

const clamp = (n: number, min = 1, max = 20) => Math.min(max, Math.max(min, n));
const round10 = (n: number) => Math.round(n / 10) * 10;

/** The quality of the ordinary coaches a club in a division starts with. */
const ordinary = (tier: 1 | 2 | 3 | 4) => 7 + (4 - tier) * 2;

/** What the board allows in the member's wage budget for coaches: an
 *  ordinary pair for the division (AI clubs pay no coaches, so nothing
 *  else changes for them). */
export function coachAllowance(tier: 1 | 2 | 3 | 4): number {
  const q = ordinary(tier);
  return 2 * coachWage({ development: q + 4, fitness: q + 1, discipline: q, motivation: q - 1 });
}

/** A coach's weekly wage, from how good he is. */
export function coachWage(coach: Pick<Coach, CoachSkill>): number {
  const best = Math.max(...COACH_SKILLS.map((skill) => coach[skill]));
  const mean = COACH_SKILLS.reduce((sum, skill) => sum + coach[skill], 0) / COACH_SKILLS.length;
  return round10(150 * Math.exp(0.2 * ((best + mean) / 2 - 5)));
}

export function makeCoach(rng: Rng, id: number, quality: number, club: number | null, season: number): Coach {
  const nationality = rng.chance(0.75) ? "ENG" : pickNationality(rng);
  const { first, last } = personName(rng, nationality);
  const special = rng.pick(COACH_SKILLS);
  const skills = {} as Record<CoachSkill, number>;
  for (const skill of COACH_SKILLS) skills[skill] = Math.round(clamp(quality + (skill === special ? 4 : 0) + rng.normal() * 2));
  const coach: Coach = { id, first, last, nationality, age: rng.int(32, 62), ...skills, wage: 0, until: season + rng.int(1, 2), club };
  coach.wage = coachWage(coach);
  return coach;
}

/** Makes the coaches the first time a world needs them: a free pool of all
 *  sorts, and two ordinary ones at the member's club. */
export function ensureCoaches(world: World): Record<number, Coach> {
  if (world.coaches) return world.coaches;
  const rng = rngFor(world.seed, "coaches", world.season);
  world.coaches = {};
  world.nextId.coach ??= 1;
  const add = (quality: number, club: number | null) => {
    const coach = makeCoach(rng, world.nextId.coach!++, quality, club, world.season);
    world.coaches![coach.id] = coach;
  };
  for (let i = 0; i < FREE_COACHES; i++) add(rng.int(4, 16), null);
  for (const id of memberClubs(world)) {
    const club = world.clubs.find((c) => c.id === id)!;
    for (let i = 0; i < 2; i++) add(ordinary(club.tier), club.id);
    // This season's budget was set before there were coaches.
    club.wageBudget += coachAllowance(club.tier);
  }
  return world.coaches;
}

/** A club the member has just taken gets an ordinary pair of coaches. */
export function staffFor(world: World, club: Club): void {
  if (!world.coaches || staffOf(world, club.id).length) return;
  const rng = rngFor(world.seed, "staff", world.season, club.id);
  for (let i = 0; i < 2; i++) {
    const coach = makeCoach(rng, world.nextId.coach!++, ordinary(club.tier), club.id, world.season);
    world.coaches[coach.id] = coach;
  }
  club.wageBudget += coachAllowance(club.tier);
}

export function staffOf(world: World, clubId: number): Coach[] {
  return Object.values(world.coaches ?? {}).filter((c) => c.club === clubId);
}

export function freeCoaches(world: World): Coach[] {
  return Object.values(ensureCoaches(world)).filter((c) => c.club === null);
}

export interface Coaching extends Record<CoachSkill, number> {
  training: Training;
}

/** What a club's staff and training come to: the best coach in each skill.
 *  AI clubs, and a member's club before any coach is made, are average. */
export function coachingOf(world: World, clubId: number): Coaching {
  const club = world.clubs.find((c) => c.id === clubId);
  if (!isMemberClub(world, clubId) || !world.coaches) {
    return { development: AVERAGE, fitness: AVERAGE, discipline: AVERAGE, motivation: AVERAGE, training: DEFAULT_TRAINING };
  }
  const staff = staffOf(world, clubId);
  // The training ground lifts (or holds back) every coach: level 2 is plain.
  const facilities = club ? trainingLevel(club) - 2 : 0;
  const best = (skill: CoachSkill) => Math.max(1, Math.min(20, (staff.length ? Math.max(...staff.map((c) => c[skill])) : 4) + facilities));
  return {
    development: best("development"),
    fitness: best("fitness"),
    discipline: best("discipline"),
    motivation: best("motivation"),
    training: club?.training ?? DEFAULT_TRAINING
  };
}

// The effects, each 1 at an average staff on normal training.

/** How fast young players grow (and how their growth is spread). */
export function growthFactor(c: Coaching): number {
  return (0.85 + c.development * 0.015) * [0.9, 1, 1.1][c.training.intensity];
}

/** How slowly players past thirty lose their legs. */
export function declineFactor(c: Coaching): number {
  return 1.15 - c.fitness * 0.015;
}

/** How fast players recover between matches. */
export function recoveryFactor(c: Coaching): number {
  return (0.85 + c.fitness * 0.015) * [1.1, 1, 0.9][c.training.intensity];
}

/** How long an injury lasts. */
export function injuryFactor(c: Coaching): number {
  return (1.2 - c.fitness * 0.02) * [0.9, 1, 1.15][c.training.intensity];
}

/** How much heart a player left out loses. */
export function benchFactor(c: Coaching): number {
  return 1.5 - c.discipline * 0.05;
}

/** The mood players settle at. */
export function moraleTarget(c: Coaching): number {
  return 50 + (c.motivation - AVERAGE) * 1.5 - (c.training.intensity - 1) * 3;
}

// ── The member's decisions ──────────────────────────────────────────────────

function memberClub(world: World): Club {
  const club = world.clubs.find((c) => c.id === world.userClub);
  if (!club) throw new Error("No member's club");
  return club;
}

export function setTraining(world: World, training: Training): void {
  ensureCoaches(world);
  memberClub(world).training = { focus: training.focus, intensity: training.intensity };
}

/** Takes on a free coach for two seasons at the wage he asks. */
export function hireCoach(world: World, coachId: number, news: News[]): Coach {
  const club = memberClub(world);
  const coach = ensureCoaches(world)[coachId];
  if (!coach || coach.club !== null) throw new TransferRefused("noCoach");
  if (staffOf(world, club.id).length >= STAFF_MAX) throw new TransferRefused("staffFull");
  if (weeklyBill(world, club.id) + coach.wage > club.wageBudget * 1.05) throw new TransferRefused("wages");
  coach.club = club.id;
  coach.until = world.season + 1;
  news.push({ season: world.season, date: world.date, kind: "coachHired", club: club.id, amount: coach.wage, coach: coach.id });
  return coach;
}

/** What letting a coach go costs: half the wages left on his contract. */
export function dismissCost(world: World, coach: Coach): number {
  const left = 52 * (coach.until - world.season) + 52 * Math.max(0, 1 - world.date / SEASON_DATES);
  return Math.round((coach.wage * left) / 2 / 1000) * 1000;
}

export function dismissCoach(world: World, coachId: number, out: LedgerEntry[], news: News[]): number {
  const club = memberClub(world);
  const coach = ensureCoaches(world)[coachId];
  if (!coach || coach.club !== club.id) throw new TransferRefused("noCoach");
  const cost = dismissCost(world, coach);
  if (cost > 0) post(world, out, club, "release", -cost);
  coach.club = null;
  news.push({ season: world.season, date: world.date, kind: "coachLeft", club: club.id, coach: coach.id });
  return cost;
}

/** Two more seasons, at a twentieth more. */
export function renewCoach(world: World, coachId: number): Coach {
  const club = memberClub(world);
  const coach = ensureCoaches(world)[coachId];
  if (!coach || coach.club !== club.id) throw new TransferRefused("noCoach");
  if (coach.until > world.season) throw new TransferRefused("coachNotYet");
  const wage = round10(coach.wage * 1.05);
  if (weeklyBill(world, club.id) - coach.wage + wage > club.wageBudget * 1.05) throw new TransferRefused("wages");
  coach.wage = wage;
  coach.until = world.season + 2;
  return coach;
}

/** Players' and coaches' wages together, for the budget checks here. */
function weeklyBill(world: World, clubId: number): number {
  let sum = 0;
  for (const key in world.players) if (world.players[key].club === clubId) sum += world.players[key].contract.wage;
  for (const coach of staffOf(world, clubId)) sum += coach.wage;
  return sum;
}

/** The summer: coaches age, contracts the member didn't renew run out, the
 *  old retire, and the free pool is topped up. */
export function coachSummer(world: World, rng: Rng, news: News[]): void {
  if (!world.coaches) return;
  for (const coach of Object.values(world.coaches)) {
    coach.age++;
    if (coach.club !== null && coach.until < world.season) {
      // He stays in the pool this summer at least, so the news can name him.
      news.push({ season: world.season, date: 0, kind: "coachLeft", club: coach.club, coach: coach.id });
      coach.club = null;
    } else if (coach.club === null && (coach.age >= 66 || rng.chance(0.25))) {
      delete world.coaches[coach.id];
    }
  }
  let free = freeCoaches(world).length;
  for (; free < FREE_COACHES; free++) {
    const coach = makeCoach(rng, world.nextId.coach!++, rng.int(4, 16), null, world.season);
    world.coaches[coach.id] = coach;
  }
}
