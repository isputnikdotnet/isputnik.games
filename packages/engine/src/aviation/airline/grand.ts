import type { State } from "./game.js";
import type { Rival } from "./rivals.js";
import { eraOf, yearNow } from "./years.js";

// What an airline does with a great deal of money once its best routes are flown: it
// builds a terminal of its own, or buys another airline. Both bring more passengers to
// every flight, so they pay for a large airline and not for a small one.

/** A terminal at home or at the second base, and the month it opens. */
export interface Terminal { city: string; ready: number; paid: number }
/** An airline that was bought. */
export interface Bought { name: string; paid: number }

const TERMINAL = 240;
export const TERMINAL_MONTHS = 18;
/** More people choose flights that start there, and landing there costs so much less. */
export const TERMINAL_DRAW = 0.06;
export const TERMINAL_SAVES = 0.4;

const PRICE: Record<Rival["kind"], number> = { large: 380, cheap: 290 };
/** The strongest airline of the country costs more. */
const STRONGEST = 1.25;
/** More people who want to fly with it, for each airline it bought: those who flew with that one. */
export const BOUGHT_DRAW: Record<Rival["kind"], number> = { large: 0.08, cheap: 0.05 };
/** The law allows no more: somebody must be left to choose. */
export const MOST_BOUGHT = 2;
/** What both count for in what the airline is worth. */
const KEEPS = 0.7;

/** Less was flown in earlier years, so terminals and airlines were smaller and cheaper. */
export const sizeThen = (state: Pick<State, "began" | "month">): number => { const { people, fare } = eraOf(yearNow(state)); return people * fare; };
/** Its owners know what it is worth to a large airline: at least so many months of what it brings. */
const MONTHS = 42;
const round = (value: number): number => Math.round(value / 5) * 5;
export const terminalCost = (state: Pick<State, "began" | "month">): number => round(TERMINAL * sizeThen(state));
export const rivalCost = (state: Pick<State, "began" | "month">, { kind }: Rival, strong: boolean, brings: number): number => round(Math.max(PRICE[kind] * (strong ? STRONGEST : 1) * sizeThen(state), brings * MONTHS));

export const terminalAt = ({ terminals, month }: Pick<State, "terminals" | "month">, city: string): boolean => terminals.some((each) => each.city === city && each.ready <= month);
export const grandWorth = ({ terminals, bought }: Pick<State, "terminals" | "bought">): number => KEEPS * [...terminals, ...bought].reduce((sum, { paid }) => sum + paid, 0);
