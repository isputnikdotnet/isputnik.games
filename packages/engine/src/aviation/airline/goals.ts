import { chance } from "./chance.js";
import type { Founding } from "./founding.js";
import type { Month, State } from "./game.js";
import { lineNow, nothingTaken } from "./makers.js";
import { soldNow } from "./market.js";
import { PLACES, distance, mayFly, type Place } from "./places.js";
import type { Pledge, PromiseKind } from "./world.js";

// What an airline aims for once its first promises are over. At a turn of the year the
// player picks one of three goals, or none. A reached one makes the airline better known
// for good, and the backers give back a part of it. A missed one costs nothing.

export interface Goal extends Pledge {
  /** Reached or missed; not there while it is still open. */
  kept?: boolean;
}

export const GOAL_KINDS = ["abroad", "homeCities", "carried", "bought", "earned", "sold", "ownFlown"] as const satisfies readonly PromiseKind[];
/** The years a goal may take. */
export const GOAL_YEARS = 3;
/** More people who want to fly with it, for good, for each goal reached. */
export const FAME = 0.03;
/** What the backers give back of the airline for each, percent. */
export const GIVEN = 5;
/** What is asked of an airline that no longer grows, and how much more of one that doubles in a year:
 *  growth slows down once the best routes are flown. */
const STEP = 1.3;
const SPEED = 0.3;
/** Passengers grow more slowly than money: they need aircraft and new routes, not only better ones. */
const CARRY_STEP = 1.16;
const CARRY_SPEED = 0.2;
/** An airline first finds its feet; then it may choose a goal beside its promises. */
const FIRST_GOAL = 24;

const reached = ({ goals }: State): number => goals.filter(({ kept }) => kept).length;
export const fameOf = (state: State): number => FAME * reached(state);
/** What the player owns, percent. */
export const keepsOf = ({ keeps }: Founding, state: State): number => Math.min(100, keeps + GIVEN * reached(state));
/** The year after which the player picks the next goal. */
export const nextGoalYear = ({ month }: State): number => Math.max(FIRST_GOAL / 12, Math.floor(month / 12) + 1);
export const openGoal = ({ goals }: State): Goal | undefined => goals.find(({ kept }) => kept === undefined);

/** Whether it is time to ask for a goal: at a turn of the year, with none open. */
export const readyForGoal = (state: State): boolean => state.month >= FIRST_GOAL && state.month % 12 === 0 && !state.ask && !openGoal(state)
  && state.cash > 0 && state.routes.length >= 3;

/** A good step up from what a month usually brings: more for an airline that is growing fast,
 *  and always more than the last twelve months or the last one did. */
function stepUp({ history }: State, usual: number, has: number, of: (month: Month) => number, step = STEP, speed = SPEED): number {
  const mean = (months: Month[]): number => months.reduce((sum, each) => sum + of(each), 0) / Math.max(1, months.length);
  // Hard times a year ago don't make it a fast grower: its best year before that counts too.
  const before = Math.max(mean(history.slice(-15, -12)), ...history.slice(0, -12).map((_, at) => (at >= 11 ? mean(history.slice(at - 11, at + 1)) : 0)));
  const grown = before > 0 ? Math.min(1, Math.max(0, usual / before - 1)) : 1;
  return Math.max(usual * (step + speed * grown), has * 1.1);
}

/** Aircraft sold: what it would sell in a good month, all the time, and never fewer than some. Fewer
 *  want an aircraft as it gets older, and the airline takes some itself, so that is a goal too. */
const SELLS = 1;
const LEAST_SOLD = 40;
/** Aircraft of its own it flies: this part more. */
const OWN_MORE = 0.25;
const OWN_KINDS: readonly PromiseKind[] = ["sold", "ownFlown"];

/** Half as many places again, at least `some`; fewer, but no less than `least`, when not that many are left. */
const more = (has: number, some: number, least: number, all: number): number | null => {
  const of = Math.min(has + Math.max(some, Math.ceil(has * 0.5)), Math.floor(all * 0.8));
  return of >= has + least ? of : null;
};
/** The part of its profit a good airline can put into aircraft. */
const SPENT = 0.3;
/** No goal asks for more than so many times the best year of the last three. */
const MOST_STEP = 2;
const tens = (value: number): number => Math.round(value / 10) * 10;

/** Three goals of different kinds, each a good step up from what there is now. `usual` is a
 *  month in ordinary times, so that a boom doesn't ask for too much, or hard times for too little. */
export function goalsFor(home: Place, state: State, now: (goal: Pledge) => number, usual: Pick<Month, "profit" | "passengers">): Pledge[] {
  const year = state.month / 12 + GOAL_YEARS;
  const sold = soldNow(state);
  const open = PLACES.filter((to) => to.id !== home.id && mayFly(home.country, to.country) && sold.some(({ range, runway }) => range >= distance(home, to) && runway <= Math.min(home.runway, to.runway)));
  const abroad = new Set(open.filter(({ country }) => country !== home.country).map(({ country }) => country)).size;
  const cities = open.length - open.filter(({ country }) => country !== home.country).length;
  const year12 = state.history.slice(-12).reduce((sum, { profit }) => sum + profit, 0);
  // What it could earn if all went well is one thing; what it did in its best year of late another.
  const best = Math.max(0, ...state.history.slice(-36).map((_, at, late) => (at >= 11 ? late.slice(at - 11, at + 1).reduce((sum, { profit }) => sum + profit, 0) : 0)));
  const earned = tens(Math.max(20, Math.min(best * MOST_STEP, 12 * stepUp(state, Math.max(0, usual.profit), year12 / 12, ({ profit }) => profit))) + 4);
  const sells = state.lines.reduce((sum, line) => sum + lineNow(nothingTaken(state), line, home.country).sold, 0);
  const count: Record<(typeof GOAL_KINDS)[number], (has: number) => number | null> = {
    abroad: (has) => more(has, 8, 4, abroad),
    homeCities: (has) => more(has, 4, 3, cities),
    carried: (has) => tens(stepUp(state, usual.passengers, has, ({ passengers }) => passengers, CARRY_STEP, CARRY_SPEED) / 1000) * 1000,
    // All it has in the bank and a good part of what it will earn: money in hand isn't enough.
    bought: (has) => tens(has + Math.max(60, state.cash + earned * GOAL_YEARS * SPENT)),
    earned: () => earned,
    sold: (has) => (state.lines.length ? tens(has + Math.max(LEAST_SOLD, sells * 12 * GOAL_YEARS * SELLS)) : null),
    ownFlown: (has) => (state.lines.length ? has + Math.max(10, Math.ceil(has * OWN_MORE)) : null)
  };
  // Another kind than last time, when there are enough of them.
  const last = state.goals.at(-1)?.kind;
  return GOAL_KINDS.flatMap((kind) => { const of = count[kind](now({ kind, count: 0, year })); return of === null ? [] : [{ kind, count: of, year }]; })
    .map((goal, at) => ({ goal, order: chance(state.seed, state.month, 20 + at) + (goal.kind === last ? 1 : 0) - (OWN_KINDS.includes(goal.kind) && goal.kind !== last ? 0.4 : 0) })).sort((one, two) => one.order - two.order).slice(0, 3).map(({ goal }) => goal);
}

export const soundGoal = (goal: Partial<Goal> | null): goal is Goal => !!goal && (GOAL_KINDS as readonly unknown[]).includes(goal.kind) && Number.isFinite(goal.count) && Number.isFinite(goal.year)
  && (goal.kept === undefined || typeof goal.kept === "boolean");
