import { resultOf, startOf, type State } from "./game.js";
import { sizeThen } from "./grand.js";
import type { Place } from "./places.js";
import { eraOf, yearNow } from "./years.js";

// Terminals of the airline's own, at home and at its bases. More people choose flights that
// start there and landing costs less, so they pay for a large airline. A small one costs less
// and can be made large later; shops in it take a little from everybody who passes. Money is
// in millions.

export interface Terminal {
  city: string;
  /** The month it opens. */
  ready: number;
  /** All that was paid for it so far. */
  paid: number;
  small?: true;
  /** The month a small one will be large. It stays open until then. */
  grows?: number;
  shops?: true;
}
export type Size = "small" | "large";
/** What a size costs and how long it takes; how many more choose its flights, and how much less landing costs; what its shops cost and take from each passenger, in dollars. */
export const TERMINALS = {
  small: { cost: 110, months: 10, gates: 2, draw: 0.03, saves: 0.2, shops: 12, takes: 1.5 },
  large: { cost: 240, months: 18, gates: 4, draw: 0.06, saves: 0.4, shops: 26, takes: 2.4 }
} as const satisfies Record<Size, object>;
/** To build on where people fly costs more than to build it large at once. */
const LATER = 20;
export const GROW_MONTHS = 12;

type Times = Pick<State, "began" | "month">;
const round = (value: number): number => Math.max(1, value < 40 ? Math.round(value) : Math.round(value / 5) * 5);
export const sizeOfTerminal = ({ small }: Pick<Terminal, "small">): Size => (small ? "small" : "large");
export const terminalCost = (state: Times, size: Size = "large"): number => round(TERMINALS[size].cost * sizeThen(state));
export const shopsCost = (state: Times, size: Size): number => round(TERMINALS[size].shops * sizeThen(state));
/** Its shops grow with it. */
export const growCost = (state: Times, { shops }: Pick<Terminal, "shops">): number =>
  round((TERMINALS.large.cost - TERMINALS.small.cost + LATER + (shops ? TERMINALS.large.shops - TERMINALS.small.shops : 0)) * sizeThen(state));

/** The one that is open in a city. */
export const openTerminal = ({ terminals, month }: Pick<State, "terminals" | "month">, city: string | undefined): Terminal | undefined => terminals.find((each) => each.city === city && each.ready <= month);
export const terminalAt = (state: Pick<State, "terminals" | "month">, city: string): boolean => Boolean(openTerminal(state, city));
const at = (state: Pick<State, "terminals" | "month">, city: string | undefined, what: "draw" | "saves"): number => { const open = openTerminal(state, city); return open ? TERMINALS[sizeOfTerminal(open)][what] : 0; };
export const drawAt = (state: Pick<State, "terminals" | "month">, city: string | undefined): number => at(state, city, "draw");
export const savesAt = (state: Pick<State, "terminals" | "month">, city: string | undefined): number => at(state, city, "saves");
/** How much of the building stands: 1 once it is open. */
export const builtOf = ({ month }: Pick<State, "month">, { ready, small }: Terminal): number => (ready <= month ? 1 : Math.max(0, 1 - (ready - month) / TERMINALS[small ? "small" : "large"].months));
/** How much of the other half stands while a small one is made large. */
export const grownOf = ({ month }: Pick<State, "month">, { grows }: Terminal): number => (grows === undefined ? 0 : Math.max(0, 1 - (grows - month) / GROW_MONTHS));

/** People who pass through a city's terminal in a month: those who leave and those who arrive. */
export const passingAt = (home: Place, state: State, city: string): number =>
  state.routes.reduce((sum, route) => sum + (route.to === city || startOf(home, route).id === city ? resultOf(home, state, route).passengers : 0), 0);
export const flightsAt = (home: Place, state: State, city: string): number => state.routes.reduce((sum, route) => sum + (route.to === city || startOf(home, route).id === city ? route.flights : 0), 0);
/** What the shops of a city's terminal take in a month; of a size, if there were some. */
export const shopsTake = (home: Place, state: State, city: string, size: Size): number => (passingAt(home, state, city) * TERMINALS[size].takes * eraOf(yearNow(state)).fare) / 1e6;
/** What all of them take. */
export const shopsIncome = (home: Place, state: State): number =>
  state.terminals.reduce((sum, each) => sum + (each.shops && each.ready <= state.month ? shopsTake(home, state, each.city, sizeOfTerminal(each)) : 0), 0);

/** A month on: what was being built on is large now. */
export const grownNow = (terminals: Terminal[], month: number): Terminal[] =>
  terminals.some(({ grows }) => grows === month) ? terminals.map(({ small, grows, ...each }) => (grows === month ? each : { ...each, ...(small ? { small } : {}), ...(grows === undefined ? {} : { grows }) })) : terminals;

/** Reads saved ones; those from before there were sizes are large. */
export function soundTerminals(saved: unknown, cities: string[]): Terminal[] {
  if (!Array.isArray(saved)) return [];
  const fine = (each: unknown): each is number => typeof each === "number" && Number.isFinite(each);
  return (saved as (Partial<Terminal> | null)[]).flatMap((each, at, every): Terminal[] => {
    if (!each || !each.city || !cities.includes(each.city) || !fine(each.ready) || !fine(each.paid) || every.findIndex((other) => other?.city === each.city) !== at) return [];
    const small = each.small === true;
    return [{ city: each.city, ready: each.ready, paid: each.paid, ...(small ? { small } : {}), ...(small && fine(each.grows) ? { grows: each.grows } : {}), ...(each.shops === true ? { shops: true } : {}) }];
  });
}
