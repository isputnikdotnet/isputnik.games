import type { State } from "./game.js";
import { sizeThen } from "./grand.js";
import { learnTimes } from "./staff.js";

// New crews need time. A few aircraft more can always be flown by the people there are; when
// many come at once, others must be hired for a lot of money, and flights leave late until
// the airline's own crews have learnt their work.

/** Aircraft more that nobody minds: some, and a part of those whose crews know their work. */
const EASY = 2;
const EASY_PART = 0.15;
/** Aircraft whose crews learn their work in a month: some, and a part of the airline's. */
const LEARN = 0.6;
const LEARN_PART = 0.08;
/** What one aircraft too many costs a month, millions of today. */
const HIRED = 0.35;
/** With so many too many, each costs twice as much: the more are needed, the harder they are to find. */
const SCARCE = 8;
/** What late flights cost the name, when half or more of the aircraft are too many. */
const LATE = 14;

type Growing = Pick<State, "fleet" | "trained" | "began" | "month" | "schools">;
const sizeOf = ({ fleet }: Pick<State, "fleet">): number => fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);
const easy = ({ trained }: Pick<State, "trained">): number => EASY + EASY_PART * trained;
/** Aircraft for which there are no crews of its own yet. */
export const rushed = (state: Growing, more = 0): number => Math.max(0, sizeOf(state) + more - state.trained - easy(state));
export const rushCost = (state: Growing, more = 0): number => HIRED * sizeThen(state) * rushed(state, more) * (1 + rushed(state, more) / SCARCE);
/** What late flights take off the name. */
export const latePoints = (state: Growing): number => { const size = sizeOf(state); return size ? LATE * Math.min(1, (2 * rushed(state)) / size) : 0; };
/** Aircraft that can still come now without any trouble. */
export const roomFor = (state: Growing): number => Math.max(0, Math.floor(state.trained + easy(state) - sizeOf(state) + 1e-9));
/** The aircraft whose crews know their work a month later. */
export const trainedNext = (state: Growing, size = sizeOf(state)): number => Math.min(size, state.trained + (LEARN + LEARN_PART * size) * learnTimes(state));

/** What it would cost to take so many more now, all in all, and for how many months. */
export function rushAhead(state: Growing, more: number): { cost: number; months: number } {
  const size = sizeOf(state) + more;
  let next = state;
  let [cost, months] = [0, 0];
  while (rushed(next, more) > 1e-9 && months < 120) {
    cost += rushCost(next, more);
    months += 1;
    next = { ...next, trained: trainedNext(next, size), month: next.month + 1 };
  }
  return { cost, months };
}
