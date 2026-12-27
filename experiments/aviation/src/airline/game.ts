import { found, type Choice, type Founding } from "./founding.ts";
import { HOURS, fly, hoursOf, knownAt, marketOf, type RouteResult } from "./economy.ts";
import { DEPOSIT, MODELS, modelOf } from "./market.ts";
import { PLACES, mayFly, placeOf, type Place } from "./places.ts";
import type { Pledge } from "./world.ts";

// The airline as months pass. Money is in millions of dollars. Every order gives a
// new state or says why not; nothing here is random, so a test can play it.

export interface Fleet { model: string; owned: number; rented: number }
export interface Route { to: string; model: string; flights: number; price: number; opened: number }
export interface Month {
  month: number;
  income: number;
  /** Fuel, crew, upkeep, fees and service of all flights. */
  flying: number;
  rent: number;
  office: number;
  interest: number;
  profit: number;
  cash: number;
  passengers: number;
}
export interface State {
  /** Months gone by: 0 on the first day. */
  month: number;
  cash: number;
  loan: number;
  fleet: Fleet[];
  routes: Route[];
  history: Month[];
  /** Months in a row with less than nothing in the bank. */
  red: number;
  closed: boolean;
}

/** The bank waits this many months for a debt to go away. */
export const PATIENCE = 3;
/** An owned aircraft sells for this much of its price at once, and less each month. */
const RESALE = 0.85;
const AGEING = 0.004;
/** What closing a route's desk and telling people costs; opening one costs more. */
export const OPENING = 0.25;

export type Refusal = "noMoney" | "noHours" | "tooFar" | "runway" | "shut" | "already" | "nothing" | "inUse" | "closed";
export type Outcome = { state: State; refused?: undefined } | { state?: undefined; refused: Refusal };

export const start = ({ cash, loan }: Founding): State => ({ month: 0, cash, loan, fleet: [], routes: [], history: [], red: 0, closed: false });

export const countOf = (state: State, model: string): number => state.fleet.filter((each) => each.model === model).reduce((sum, { owned, rented }) => sum + owned + rented, 0);
export const sizeOf = (state: State): number => state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);

/** Hours a week the model's aircraft are busy. */
export function busy(home: Place, state: State, model: string, without?: string): number {
  return state.routes.filter((route) => route.model === model && route.to !== without)
    .reduce((sum, route) => sum + route.flights * hoursOf(modelOf(model), marketOf(home, placeOf(route.to)!).distance), 0);
}

const change = (state: State, id: string, owned: number, rented: number): Fleet[] => {
  const now = state.fleet.find(({ model }) => model === id) ?? { model: id, owned: 0, rented: 0 };
  const next = { model: id, owned: now.owned + owned, rented: now.rented + rented };
  return MODELS.flatMap(({ id: each }) => (each === id ? [next] : state.fleet.filter(({ model }) => model === each))).filter((each) => each.owned + each.rented > 0);
};

export function buy(state: State, id: string): Outcome {
  const { price } = modelOf(id);
  if (state.closed) return { refused: "closed" };
  if (state.cash < price) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - price, fleet: change(state, id, 1, 0) } };
}

export function rent(state: State, id: string): Outcome {
  const deposit = modelOf(id).lease * DEPOSIT;
  if (state.closed) return { refused: "closed" };
  if (state.cash < deposit) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - deposit, fleet: change(state, id, 0, 1) } };
}

/** What an owned aircraft sells for now. All of a model age alike. */
export const resale = (state: State, id: string): number => modelOf(id).price * RESALE * Math.max(0.3, 1 - AGEING * state.month);

/** Sells an owned aircraft or gives a rented one back. */
export function part(home: Place, state: State, id: string, how: "sell" | "return"): Outcome {
  const now = state.fleet.find(({ model }) => model === id);
  if (!now || (how === "sell" ? now.owned : now.rented) < 1) return { refused: "nothing" };
  if (busy(home, state, id) > HOURS * (countOf(state, id) - 1) + 1e-6) return { refused: "inUse" };
  return { state: { ...state, cash: state.cash + (how === "sell" ? resale(state, id) : 0), fleet: change(state, id, how === "sell" ? -1 : 0, how === "sell" ? 0 : -1) } };
}

/** Why a model can't fly there at all, if it can't. */
export function barred(home: Place, to: Place, id: string): Refusal | null {
  const { range, runway } = modelOf(id);
  if (!mayFly(home.country, to.country)) return "shut";
  if (marketOf(home, to).distance > range) return "tooFar";
  return runway > Math.min(home.runway, to.runway) ? "runway" : null;
}

/** The most return flights a week the model's free aircraft could make there. */
export function most(home: Place, state: State, to: Place, id: string): number {
  const free = HOURS * countOf(state, id) - busy(home, state, id, to.id);
  return Math.max(0, Math.floor(free / hoursOf(modelOf(id), marketOf(home, to).distance) + 1e-6));
}

/** Opens a route, or changes one already flown. */
export function plan(home: Place, state: State, route: Omit<Route, "opened">): Outcome {
  const to = placeOf(route.to);
  if (state.closed) return { refused: "closed" };
  if (!to || to.id === home.id || route.flights < 1) return { refused: "nothing" };
  const bar = barred(home, to, route.model);
  if (bar) return { refused: bar };
  if (route.flights > most(home, state, to, route.model)) return { refused: "noHours" };
  const now = state.routes.find((each) => each.to === route.to);
  if (!now && state.cash < OPENING) return { refused: "noMoney" };
  const next: Route = { ...route, flights: Math.floor(route.flights), opened: now?.opened ?? state.month };
  return { state: { ...state, cash: state.cash - (now ? 0 : OPENING), routes: now ? state.routes.map((each) => (each === now ? next : each)) : [...state.routes, next] } };
}

export const drop = (state: State, to: string): State => ({ ...state, routes: state.routes.filter((route) => route.to !== to) });

export const resultOf = (home: Place, state: State, route: Route, known = knownAt(state.month - route.opened)): RouteResult => {
  const to = placeOf(route.to)!;
  return fly(home, to, marketOf(home, to), { ...route, model: modelOf(route.model) }, known);
};

/** Desks, managers and computers, millions a month: they grow with the airline. */
export const office = (state: State): number => 0.18 + 0.05 * sizeOf(state) + 0.0018 * sizeOf(state) ** 2 + 0.012 * state.routes.length;

/** What the coming month would bring as things stand. */
export function forecast(founding: Founding, home: Place, state: State): Month {
  const results = state.routes.map((route) => resultOf(home, state, route));
  const income = results.reduce((sum, each) => sum + each.income, 0) / 1e6;
  const flying = results.reduce((sum, each) => sum + each.income - each.profit, 0) / 1e6;
  const rented = state.fleet.reduce((sum, each) => sum + each.rented * modelOf(each.model).lease, 0);
  const interest = (state.loan * founding.backer.interest) / 1200;
  const desk = office(state);
  const profit = income - flying - rented - desk - interest;
  return { month: state.month + 1, income, flying, rent: rented, office: desk, interest, profit, cash: state.cash + profit, passengers: results.reduce((sum, each) => sum + each.passengers, 0) };
}

export function pass(founding: Founding, home: Place, state: State): State {
  if (state.closed) return state;
  const month = forecast(founding, home, state);
  const red = month.cash < 0 ? state.red + 1 : 0;
  return { ...state, month: month.month, cash: month.cash, history: [...state.history, month], red, closed: red >= PATIENCE };
}

export function repay(state: State, sum: number): Outcome {
  const paid = Math.min(sum, state.loan);
  if (paid <= 0) return { refused: "nothing" };
  return state.cash < paid ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - paid, loan: state.loan - paid } };
}

/** Cash and aircraft, less what is owed. */
export const worth = (state: State): number => state.cash - state.loan + state.fleet.reduce((sum, { model, owned }) => sum + owned * resale(state, model), 0);

/** The year's profit so far or in a year gone by. Years start at 1. */
export const yearOf = (state: State, year: number): number => state.history.filter(({ month }) => Math.ceil(month / 12) === year).reduce((sum, { profit }) => sum + profit, 0);

/** How far a promise has come: what there is now of what was promised. */
export function progress(home: Place, state: State, { kind, count, year }: Pledge): { now: number; of: number } {
  const places = state.routes.map(({ to }) => placeOf(to)!);
  switch (kind) {
    case "profit": return { now: state.month >= year * 12 && yearOf(state, year) > 0 ? 1 : 0, of: 1 };
    case "fleet": return { now: sizeOf(state), of: count };
    case "homeCities": return { now: places.filter(({ country }) => country === home.country).length, of: count };
    case "abroad": return { now: new Set(places.filter(({ country }) => country !== home.country).map(({ country }) => country)).size, of: count };
    case "homeBuilt": return { now: state.fleet.filter(({ model }) => modelOf(model).country === home.country).reduce((sum, { owned, rented }) => sum + owned + rented, 0), of: count };
  }
}

export type Outlook = "good" | "thin" | "poor";
const GOOD = 1;
const POOR = 0.3;
/** Whether a home city has routes that pay: its five best, each with a rented
 *  aircraft that has nothing else to do. Millions a month. */
export function prospects(home: Place): number {
  const gains = PLACES.flatMap((to) => {
    if (to.id === home.id || !mayFly(home.country, to.country)) return [];
    const market = marketOf(home, to);
    let best = -Infinity;
    for (const model of MODELS) {
      if (barred(home, to, model.id)) continue;
      const full = Math.floor(HOURS / hoursOf(model, market.distance));
      for (const flights of [Math.ceil(full / 2), full]) for (const price of [0.85, 1, 1.15]) best = Math.max(best, fly(home, to, market, { model, flights, price }).profit / 1e6 - (model.lease * flights) / full);
    }
    return best === -Infinity ? [] : [best];
  }).sort((one, two) => two - one).slice(0, 5);
  return gains.reduce((sum, each) => sum + each, 0);
}
export const outlook = (home: Place): Outlook => { const gain = prospects(home); return gain > GOOD ? "good" : gain > POOR ? "thin" : "poor"; };

/** A kept state made safe, or null when it can't be used. */
export function soundState(home: Place, value: unknown): State | null {
  if (typeof value !== "object" || value === null) return null;
  const { month, cash, loan, fleet, routes, history, red, closed } = value as Partial<State>;
  const fine = (each: unknown): each is number => typeof each === "number" && Number.isFinite(each);
  if (![month, cash, loan, red].every(fine) || !Array.isArray(fleet) || !Array.isArray(routes) || !Array.isArray(history)) return null;
  if (!fleet.every((each) => MODELS.some(({ id }) => id === each?.model) && fine(each.owned) && fine(each.rented))) return null;
  if (!history.every((each) => each && Object.values(each).every(fine))) return null;
  const flown = routes.filter((each) => each && fine(each.flights) && fine(each.price) && fine(each.opened) && MODELS.some(({ id }) => id === each.model) && placeOf(each.to) && each.to !== home.id);
  return { month: month!, cash: cash!, loan: loan!, fleet, routes: flown, history, red: red!, closed: closed === true };
}

export function begin(choice: Choice): { founding: Founding; home: Place; state: State } | null {
  const founding = found(choice);
  return founding && { founding, home: placeOf(founding.city.id)!, state: start(founding) };
}
