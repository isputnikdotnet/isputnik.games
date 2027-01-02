import type { EventKind } from "./events.js";
import type { State } from "./game.js";
import type { Rival } from "./rivals.js";
import { eraOf, yearNow } from "./years.js";

// What an airline does with a great deal of money once its best routes are flown: it
// buys another airline. That brings more passengers to every flight, so it pays for a
// large airline and not for a small one. Or the bought airline flies on under its own
// name and pays its owner what it earns, which suits a smaller one. Terminals of its own
// are in terminals.ts.

/** An airline that was bought. */
export interface Bought { name: string; paid: number;
  /** It flies on under its own name: what it earns in an ordinary month, in millions at the size of today. */
  own?: number }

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
const usual = (kind: Rival["kind"], strong: boolean): number => PRICE[kind] * (strong ? STRONGEST : 1);
/** Under its own name it earns its usual price in so many months, before tax. */
const EARNS_IN = 80;
export const ownMonth = (kind: Rival["kind"], strong: boolean): number => usual(kind, strong) / EARNS_IN;
/** Airlines earn little in hard times and when fuel is dear. */
const TIMES: Partial<Record<EventKind, number>> = { slump: 0.5, dearFuel: 0.6, boom: 1.3, cheapFuel: 1.25 };
/** What the airlines with their own names bring this month. */
export const ownIncome = (state: Pick<State, "began" | "month" | "bought" | "events">): number =>
  state.events.reduce((times, { kind }) => times * (TIMES[kind] ?? 1), sizeThen(state)) * state.bought.reduce((sum, { own = 0 }) => sum + own, 0);
/** To join one later its aircraft are painted and its crews taught: this part of what was paid. */
const JOINS = 0.1;
export const joinCost = ({ paid }: Bought): number => JOINS * paid;
/** What others pay for it. */
export const sellsFor = ({ paid }: Bought): number => KEEPS * paid;
export const soundBought = (given: unknown): Bought[] => (Array.isArray(given) ? given : []).flatMap((each: Partial<Bought> | null): Bought[] =>
  each && typeof each.name === "string" && Number.isFinite(each.paid) && each.paid! >= 0 ? [{ name: each.name, paid: each.paid!, ...(Number.isFinite(each.own) && each.own! > 0 ? { own: Math.min(each.own!, ownMonth("large", true)) } : {}) }] : []).slice(0, MOST_BOUGHT);
export const rivalCost = (state: Pick<State, "began" | "month">, { kind }: Rival, strong: boolean, brings: number): number => round(Math.max(usual(kind, strong) * sizeThen(state), brings * MONTHS));
