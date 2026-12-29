import { chance } from "./chance.js";
import type { Founding } from "./founding.js";
import type { State } from "./game.js";
import { MODELS } from "./market.js";
import { PLACES, distance, mayFly, type Place } from "./places.js";
import type { Pledge, PromiseKind } from "./world.js";

// What an airline aims for once its first promises are over. At a turn of the year the
// player picks one of three goals, or none. A reached one makes the airline better known
// for good, and the backers give back a part of it. A missed one costs nothing.

export interface Goal extends Pledge {
  /** Reached or missed; not there while it is still open. */
  kept?: boolean;
}

export const GOAL_KINDS = ["abroad", "homeCities", "carried", "bought", "earned"] as const satisfies readonly PromiseKind[];
/** The years a goal may take. */
export const GOAL_YEARS = 3;
/** More people who want to fly with it, for good, for each goal reached. */
export const FAME = 0.03;
/** What the backers give back of the airline for each, percent. */
export const GIVEN = 5;
/** With no promises at all, an airline first finds its feet. */
const FIRST_GOAL = 24;

const reached = ({ goals }: State): number => goals.filter(({ kept }) => kept).length;
export const fameOf = (state: State): number => FAME * reached(state);
/** What the player owns, percent. */
export const keepsOf = ({ keeps }: Founding, state: State): number => Math.min(100, keeps + GIVEN * reached(state));
/** The year after which the player picks the next goal. */
export const nextGoalYear = ({ pledges }: Founding, { month }: State): number => Math.max(FIRST_GOAL / 12, Math.floor(month / 12) + 1, ...pledges.map(({ year }) => year));
export const openGoal = ({ goals }: State): Goal | undefined => goals.find(({ kept }) => kept === undefined);

/** Whether it is time to ask for a goal: at a turn of the year, with no promise left open. */
export const readyForGoal = ({ pledges }: Founding, state: State): boolean => state.month >= FIRST_GOAL && state.month % 12 === 0 && !state.ask && !openGoal(state)
  && state.cash > 0 && state.routes.length >= 3 && pledges.every(({ year }) => state.month >= year * 12);

const tens = (value: number): number => Math.round(value / 10) * 10;

/** Three goals of different kinds, each a good step up from what there is now. */
export function goalsFor(home: Place, state: State, now: (goal: Pledge) => number): Pledge[] {
  const year = state.month / 12 + GOAL_YEARS;
  const open = PLACES.filter((to) => to.id !== home.id && mayFly(home.country, to.country) && MODELS.some(({ range, runway }) => range >= distance(home, to) && runway <= Math.min(home.runway, to.runway)));
  const abroad = new Set(open.filter(({ country }) => country !== home.country).map(({ country }) => country)).size;
  const cities = open.length - open.filter(({ country }) => country !== home.country).length;
  const earns = state.history.slice(-12).reduce((sum, { profit }) => sum + profit, 0);
  const count: Record<(typeof GOAL_KINDS)[number], (has: number) => number | null> = {
    abroad: (has) => { const of = has + Math.max(4, Math.ceil(has * 0.35)); return of <= abroad * 0.7 ? of : null; },
    homeCities: (has) => { const of = has + Math.max(3, Math.ceil(has * 0.35)); return of <= cities * 0.7 ? of : null; },
    carried: (has) => tens((has * 1.35) / 1000) * 1000,
    // About a third of all the money it will have by then.
    bought: (has) => tens(has + Math.max(60, 0.35 * (state.cash + Math.max(0, earns) * GOAL_YEARS))),
    earned: (has) => (has > 0 ? tens(Math.max(has + 10, has * 1.3) + 4) : null)
  };
  const last = state.goals.at(-1)?.kind;
  return GOAL_KINDS.filter((kind) => kind !== last)
    .flatMap((kind) => { const of = count[kind](now({ kind, count: 0, year })); return of === null ? [] : [{ kind, count: of, year }]; })
    .map((goal, at) => ({ goal, order: chance(state.seed, state.month, 20 + at) })).sort((one, two) => one.order - two.order).slice(0, 3).map(({ goal }) => goal);
}

export const soundGoal = (goal: Partial<Goal> | null): goal is Goal => !!goal && (GOAL_KINDS as readonly unknown[]).includes(goal.kind) && Number.isFinite(goal.count) && Number.isFinite(goal.year)
  && (goal.kept === undefined || typeof goal.kept === "boolean");
