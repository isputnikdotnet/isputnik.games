import { chance } from "./chance.js";
import { EARLIER, MODELS, STANDARD, modelOf, saleOf, soldIn, type Model } from "./market.js";
import { TODAY, yearNow } from "./years.js";

// Aircraft get old: their repairs cost more every year, and they sell for less. Used
// ones from other airlines cost less at first, and are nearer to that.

/** Up to this age an aircraft is as good as new. */
export const YOUNG = 5;
/** Times the repairs of a new one: twice as dear at 25 years. */
export const wearAt = (years: number): number => 1 + Math.max(0, (years - YOUNG) / 20) ** 1.4;

/** The part of its price an aircraft is still worth: it falls fast at first, then slowly. */
const FAST = 0.048;
const SLOW = 0.013;
const TURNS = 0.7 / FAST;
export const valueAt = (years: number): number => (years <= TURNS ? 1 - FAST * Math.max(0, years) : Math.max(0.05, 0.3 - SLOW * (years - TURNS)));

/** Rented aircraft stay young while they are sold: their owner changes them for newer
 *  ones. When nobody builds them any more they get old like all others. */
export function rentedAge(state: { began: number; month: number }, id: string): number {
  const { until } = saleOf(modelOf(id));
  return Number.isFinite(until) ? Math.max(0, state.began + state.month / 12 - until - 1) : 0;
}

/** Ages in years at which the player hears of it. */
export const TOLD = [15, 25] as const;
/** The age of the used aircraft another airline offers when it closes. */
export const OFFERED_AGE = 6;

/** Used aircraft for sale: others come every three months. */
export const TURN = 3;
const OFFERS = 6;
const YOUNGEST = 4;
const OLDEST = 20;
/** Each is asked for a little more, or less, than it is worth. */
const ASKED = [0.96, 1.1] as const;
export interface Used {
  /** Names the offer: when it came, and its place in the list. */
  key: string;
  model: string;
  /** Years. */
  age: number;
  /** Millions for one. */
  price: number;
  /** How many are left. */
  count: number;
}
/** What was sold in a year for this player: a list of the player's own keeps the game's
 *  aircraft away from an airline of today. */
const mine = (state: { began: number }, model: Model): boolean => MODELS === STANDARD || state.began < TODAY || !EARLIER.includes(model);

export function usedNow(state: { began: number; month: number; seed: number; taken: readonly string[] }, runway: number): Used[] {
  const turn = Math.floor(state.month / TURN);
  const year = yearNow({ began: state.began, month: turn * TURN });
  const found: Used[] = [];
  const seen = new Set<string>();
  for (let place = 0; place < OFFERS; place += 1) {
    const luck = (question: number): number => chance(state.seed ^ 0x5eed, turn, 200 + place * 5 + question);
    const wanted = YOUNGEST + Math.floor(luck(0) * (OLDEST - YOUNGEST + 1));
    const at = (age: number): Model[] => soldIn(year - age).filter((model) => !seen.has(model.id) && model.runway <= runway && mine(state, model));
    // In the first years of flying there are no very old ones.
    const age = at(wanted).length ? wanted : YOUNGEST;
    const all = at(age);
    const model = all[Math.floor(luck(1) * all.length)];
    if (!model) continue;
    seen.add(model.id);
    const key = `${turn}.${place}`;
    const count = 1 + Math.floor(luck(3) * 3) - state.taken.filter((each) => each === key).length;
    const price = Math.max(0.1, Math.round(model.price * valueAt(age) * (ASKED[0] + luck(2) * (ASKED[1] - ASKED[0])) * 10) / 10);
    if (count > 0) found.push({ key, model: model.id, age, price, count });
  }
  return found.sort((one, two) => modelOf(one.model).seats - modelOf(two.model).seats);
}
/** Months until other used aircraft come. */
export const usedUntil = ({ month }: { month: number }): number => TURN - (month % TURN);
