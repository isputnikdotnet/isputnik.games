import type { State } from "./game.js";
import type { Rival } from "./rivals.js";
import { eraOf, yearNow } from "./years.js";

// What an airline does with a great deal of money once its best routes are flown: it
// buys another airline. That brings more passengers to every flight, so it pays for a
// large airline and not for a small one. Terminals of its own are in terminals.ts.

/** An airline that was bought. */
export interface Bought { name: string; paid: number }

const PRICE: Record<Rival["kind"], number> = { large: 380, cheap: 290 };
/** The strongest airline of the country costs more. */
const STRONGEST = 1.25;
/** More people who want to fly with it, for each airline it bought: those who flew with that one. */
export const BOUGHT_DRAW: Record<Rival["kind"], number> = { large: 0.08, cheap: 0.05 };
/** The law allows no more: somebody must be left to choose. */
export const MOST_BOUGHT = 2;
/** What both count for in what the airline is worth. */
export const KEEPS = 0.7;

/** Less was flown in earlier years, so terminals and airlines were smaller and cheaper. */
export const sizeThen = (state: Pick<State, "began" | "month">): number => { const { people, fare } = eraOf(yearNow(state)); return people * fare; };
/** Its owners know what it is worth to a large airline: at least so many months of what it brings. */
const MONTHS = 42;
const round = (value: number): number => Math.round(value / 5) * 5;
export const rivalCost = (state: Pick<State, "began" | "month">, { kind }: Rival, strong: boolean, brings: number): number => round(Math.max(PRICE[kind] * (strong ? STRONGEST : 1) * sizeThen(state), brings * MONTHS));
