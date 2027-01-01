import { bareOf } from "./cabins.js";
import type { State } from "./game.js";
import { sizeThen } from "./grand.js";

// Every model needs pilots and mechanics who know it, and spare parts of its own. One is
// part of running an airline; each one more costs extra, however few aircraft there are of it.

const ONCE = 0.02;
/** For every aircraft of the airline: a large one keeps crews and parts in more places. */
const EACH = 0.008;
type Flying = Pick<State, "fleet" | "began" | "month">;

/** The models it flies, whatever their cabins, and how many of each: the fewest first. */
export function modelsIn({ fleet }: Pick<State, "fleet">): { id: string; count: number }[] {
  const all = new Map<string, number>();
  for (const { model, owned, rented } of fleet) if (owned + rented > 0) all.set(bareOf(model), (all.get(bareOf(model)) ?? 0) + owned + rented);
  return [...all].map(([id, count]) => ({ id, count })).sort((one, two) => one.count - two.count);
}
/** What one model more costs, millions a month. */
export const modelCost = (state: Flying): number => (ONCE + EACH * state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0)) * sizeThen(state);
export const varietyCost = (state: Flying): number => Math.max(0, modelsIn(state).length - 1) * modelCost(state);
/** What an aircraft of this model would add: nothing for the first model, and for one it flies already. */
export const newModelCost = (state: Flying, id: string): number => { const all = modelsIn(state); return all.length && !all.some((each) => each.id === bareOf(id)) ? modelCost(state) : 0; };
