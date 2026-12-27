import { chance, seedOf } from "./chance.ts";
import { CONTRACT_MONTHS, RAISE, SPONSOR_MONTHS, conditionsOf, flying as flyingPart, happen, question, soundEvent, supportOf, worldNow, type Ask, type EventKind, type Happening } from "./events.ts";
import { found, type Choice, type Founding } from "./founding.ts";
import { HOURS, fly, hoursOf, knownAt, marketOf, type Market, type RouteResult } from "./economy.ts";
import { DEPOSIT, MODELS, followed, isModel, modelOf } from "./market.ts";
import { PLACES, mayFly, placeOf, type Place } from "./places.ts";
import { PEACE, TEMPTING, WEARY, joined, losing, rivalOf, rivalsOf, seeker, type Foe } from "./rivals.ts";
import type { Pledge } from "./world.ts";

// The airline as months pass. Money is in millions of dollars. Every order gives a
// new state or says why not. Chance comes from the airline's seed, so a test can play it.

export interface Fleet { model: string; owned: number; rented: number }
export interface Route { to: string; model: string; flights: number; price: number; opened: number;
  /** The rival that came to take its passengers. */
  foe?: Foe;
  /** Until this month no rival dares to come. */
  safe?: number }
export interface Month {
  month: number;
  income: number;
  /** Fuel, crew, upkeep, fees and service of all flights. */
  flying: number;
  rent: number;
  office: number;
  interest: number;
  /** Support from the government and from cities. */
  aid: number;
  /** Money going back to the backers after a broken promise. */
  back: number;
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
  seed: number;
  events: Happening[];
  news: News[];
  /** Promises whose year is over, kept or not, by `keyOf`. */
  judged: Record<string, boolean>;
  /** What the backers still want back, millions. */
  claim: number;
  /** Crew pay against the usual. */
  wages: number;
  /** Months in which each ends: the crews' strike, the fuel contract, the sponsoring. */
  strike: number;
  contract: number;
  sponsor: number;
  ask: Ask | null;
}

/** Something worth telling the player. */
export interface News {
  month: number;
  kind: EventKind | "over" | "came" | "left" | "bankrupt" | "kept" | "broken";
  /** Which event is over. */
  what?: EventKind;
  place?: string;
  model?: string;
  rival?: string;
  pledge?: Pledge;
  /** Millions: put in when a promise is kept, asked back when it is broken. */
  sum?: number;
}
const NEWS = 80;

/** The bank waits this many months for a debt to go away. */
export const PATIENCE = 3;
/** An owned aircraft sells for this much of its price at once, and less each month. */
const RESALE = 0.85;
const AGEING = 0.004;
/** What closing a route's desk and telling people costs; opening one costs more. */
export const OPENING = 0.25;

export type Refusal = "noMoney" | "noHours" | "tooFar" | "runway" | "shut" | "already" | "nothing" | "inUse" | "closed";
export type Outcome = { state: State; refused?: undefined } | { state?: undefined; refused: Refusal };

export const start = ({ cash, loan }: Founding, seed: number): State => ({
  month: 0, cash, loan, fleet: [], routes: [], history: [], red: 0, closed: false,
  seed, events: [], news: [], judged: {}, claim: 0, wages: 1, strike: 0, contract: 0, sponsor: 0, ask: null
});

/** A kept promise brings this part of the backer's first money again. */
const REWARD = 0.12;
/** What a fund asks back of its money after a broken promise. */
const FUND_BACK = 0.25;
/** The claim is paid back over this many months. */
const BACK_MONTHS = 36;
/** What the government pays a national airline each month, of its first money. */
const SUPPORT = 0.0015;
export const keyOf = ({ kind, count, year }: Pledge): string => `${kind}-${count}-${year}`;
export const brokenOf = (state: State): boolean => Object.values(state.judged).includes(false);
export const stateAid = ({ backer, cash }: Founding, state: State): number => (backer.kind === "state" && !brokenOf(state) ? cash * SUPPORT : 0);
/** What keeping a promise brings: nothing any more once one was broken. */
export const rewardOf = ({ backer, cash }: Founding, state: State): number => (backer.kind === "own" || brokenOf(state) ? 0 : Math.round(cash * REWARD));
/** What breaking one costs: the money paid for it, and a fund asks for more. */
export function penaltyOf({ backer, cash, extras }: Founding, pledge: Pledge): number {
  const paid = extras.filter((each) => keyOf(each.pledge) === keyOf(pledge)).reduce((sum, { money }) => sum + money, 0);
  return paid + (backer.kind === "fund" ? Math.round(cash * FUND_BACK) : 0);
}

/** A route's market as it is now: the world's events, and the rival on the route. */
export function marketNow(home: Place, state: State, to: Place): Market {
  const market = worldNow(home, state, to);
  const foe = state.routes.find((route) => route.to === to.id)?.foe;
  const rival = foe && rivalOf(home.country, foe.rival);
  return rival ? joined(market, rival) : market;
}

export const countOf = (state: State, model: string): number => state.fleet.filter((each) => each.model === model).reduce((sum, { owned, rented }) => sum + owned + rented, 0);
export const sizeOf = (state: State): number => state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);

/** Hours a week the model's aircraft are busy. */
export function busy(home: Place, state: State, model: string, without?: string): number {
  return state.routes.filter((route) => route.model === model && route.to !== without)
    .reduce((sum, route) => sum + route.flights * hoursOf(modelOf(model), marketOf(home, placeOf(route.to)!).distance), 0);
}

const change = (state: State, id: string, owned: number, rented: number): Fleet[] => {
  const now = state.fleet.find(({ model }) => model === id) ?? { model: id, owned: 0, rented: 0 };
  const place = ({ model }: Fleet): number => modelOf(model).seats;
  const next = { model: id, owned: now.owned + owned, rented: now.rented + rented };
  return [...state.fleet.filter(({ model }) => model !== id), next].filter((each) => each.owned + each.rented > 0).sort((one, two) => place(one) - place(two) || one.model.localeCompare(two.model));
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
export function plan(home: Place, state: State, route: Pick<Route, "to" | "model" | "flights" | "price">): Outcome {
  const to = placeOf(route.to);
  if (state.closed) return { refused: "closed" };
  if (!to || to.id === home.id || route.flights < 1) return { refused: "nothing" };
  const bar = barred(home, to, route.model);
  if (bar) return { refused: bar };
  if (route.flights > most(home, state, to, route.model)) return { refused: "noHours" };
  const now = state.routes.find((each) => each.to === route.to);
  if (!now && state.cash < OPENING) return { refused: "noMoney" };
  const next: Route = { ...now, ...route, flights: Math.floor(route.flights), opened: now?.opened ?? state.month };
  return { state: { ...state, cash: state.cash - (now ? 0 : OPENING), routes: now ? state.routes.map((each) => (each === now ? next : each)) : [...state.routes, next] } };
}

export const drop = (state: State, to: string): State => ({ ...state, routes: state.routes.filter((route) => route.to !== to) });

export const resultOf = (home: Place, state: State, route: Route, known = knownAt(state.month - route.opened)): RouteResult => {
  const to = placeOf(route.to)!;
  const flights = route.flights * flyingPart(state, route.to, route.model);
  return fly(home, to, marketNow(home, state, to), { model: modelOf(route.model), flights, price: route.price }, known, conditionsOf(state));
};

/** Desks, managers and computers, millions a month: they grow with the airline. */
export const office = (state: State): number => 0.18 + 0.05 * sizeOf(state) + 0.0018 * sizeOf(state) ** 2 + 0.012 * state.routes.length;

/** All that broken promises have cost so far. */
const claimed = (founding: Founding, state: State): number => founding.pledges.filter((pledge) => state.judged[keyOf(pledge)] === false).reduce((sum, pledge) => sum + penaltyOf(founding, pledge), 0);

/** What the coming month will bring as things stand. */
export function forecast(founding: Founding, home: Place, state: State): Month {
  const results = state.routes.map((route) => resultOf(home, state, route));
  const income = results.reduce((sum, each) => sum + each.income, 0) / 1e6;
  const flying = results.reduce((sum, each) => sum + each.income - each.profit, 0) / 1e6;
  const rented = state.fleet.reduce((sum, each) => sum + each.rented * modelOf(each.model).lease, 0);
  const interest = (state.loan * founding.backer.interest) / 1200;
  const desk = office(state);
  const aid = stateAid(founding, state) + supportOf(state);
  const back = Math.min(state.claim, state.claim > 0 ? Math.max(0.2, claimed(founding, state) / BACK_MONTHS) : 0);
  const profit = income + aid - flying - rented - desk - interest - back;
  return { month: state.month + 1, income, flying, rent: rented, office: desk, interest, aid, back, profit, cash: state.cash + profit, passengers: results.reduce((sum, each) => sum + each.passengers, 0) };
}

export function pass(founding: Founding, home: Place, state: State): State {
  if (state.closed || state.ask) return state;
  const month = forecast(founding, home, state);
  const red = month.cash < 0 ? state.red + 1 : 0;
  let next: State = { ...state, month: month.month, cash: month.cash, claim: Math.max(0, state.claim - month.back), history: [...state.history, month], red, closed: red >= PATIENCE };
  if (next.closed) return next;
  const news: News[] = [];
  const tell = (item: Omit<News, "month">): void => { news.push({ month: next.month, ...item }); };

  const over = next.events.filter(({ until }) => until <= next.month);
  for (const { kind, until: _, sum: __, ...about } of over) if (kind !== "weather" && kind !== "strike") tell({ kind: "over", what: kind, ...about });
  next = { ...next, events: next.events.filter((each) => !over.includes(each)) };
  next = judge(founding, home, next, tell);
  next = compete(home, next, tell);
  const event = happen(home, next);
  if (event) {
    next = { ...next, events: [...next.events, event] };
    const { until: _, ...about } = event;
    tell(about);
  }
  const crew = next.routes.reduce((sum, route) => sum + resultOf(home, next, route).crew, 0) / 1e6;
  return { ...next, ask: question(next, crew), news: [...next.news, ...news].slice(-NEWS) };
}

type Tell = (item: Omit<News, "month">) => void;

/** Looks at the promises whose year is over. */
function judge(founding: Founding, home: Place, state: State, tell: Tell): State {
  let next = state;
  for (const pledge of founding.pledges) {
    const key = keyOf(pledge);
    if (key in next.judged || next.month < pledge.year * 12) continue;
    const { now, of } = progress(home, next, pledge);
    const kept = now >= of;
    const sum = kept ? rewardOf(founding, next) : penaltyOf(founding, pledge);
    next = { ...next, judged: { ...next.judged, [key]: kept }, cash: next.cash + (kept ? sum : 0), claim: next.claim + (kept ? 0 : sum) };
    tell({ kind: kept ? "kept" : "broken", pledge, sum });
  }
  return next;
}

/** Rivals grow tired and leave, or find a route worth coming to. */
function compete(home: Place, state: State, tell: Tell): State {
  const { month, seed } = state;
  let routes = state.routes.map((route): Route => {
    const rival = route.foe && rivalOf(home.country, route.foe.rival);
    if (!route.foe || !rival) return route;
    const hurt = losing(rival, worldNow(home, state, placeOf(route.to)!), { ...route, seats: modelOf(route.model).seats });
    const weary = hurt ? route.foe.weary + 1 : Math.max(0, route.foe.weary - 1);
    if (weary < WEARY) return { ...route, foe: { ...route.foe, weary } };
    tell({ kind: "left", place: route.to, rival: rival.name });
    return { ...route, foe: undefined, safe: month + PEACE };
  });
  // Now and then a rival that fights on many routes goes bankrupt.
  const names = rivalsOf(home.country).map(({ name }) => name).filter((name) => routes.filter(({ foe }) => foe?.rival === name).length >= 2);
  if (names.length && chance(seed, month, 9) < 0.02) {
    const name = names[0]!;
    tell({ kind: "bankrupt", rival: name });
    routes = routes.map((route) => (route.foe?.rival === name ? { ...route, foe: undefined, safe: month + PEACE } : route));
  }
  const rival = seeker(home, routes.length, seed, month);
  if (rival && routes.filter(({ foe }) => foe).length < Math.ceil(routes.length * 0.3)) {
    // Nobody comes to a route where the player would beat it from the first day.
    const open = (route: Route): boolean => !losing(rival, marketOf(home, placeOf(route.to)!), { ...route, seats: modelOf(route.model).seats });
    const best = routes.filter((route) => !route.foe && (route.safe ?? 0) <= month && month - route.opened >= 6 && open(route))
      .map((route) => ({ route, profit: resultOf(home, state, route).profit })).filter(({ profit }) => profit > TEMPTING)
      .sort((one, two) => two.profit - one.profit)[0]?.route;
    if (best) {
      tell({ kind: "came", place: best.to, rival: rival.name });
      routes = routes.map((route) => (route === best ? { ...route, foe: { rival: rival.name, since: month, weary: 0 } } : route));
    }
  }
  return { ...state, routes };
}

/** Answers the question that is waiting. */
export function answer(state: State, yes: boolean): Outcome {
  const { ask, month } = state;
  if (!ask) return { refused: "nothing" };
  const next = { ...state, ask: null };
  if (ask.kind === "pay") return { state: yes ? { ...next, wages: state.wages * RAISE } : { ...next, strike: month + 1 } };
  if (!yes) return { state: next };
  if (ask.kind === "fuel") return { state: { ...next, contract: month + CONTRACT_MONTHS } };
  return state.cash < ask.sum ? { refused: "noMoney" } : { state: { ...next, cash: state.cash - ask.sum, sponsor: month + SPONSOR_MONTHS } };
}

export function repay(state: State, sum: number): Outcome {
  const paid = Math.min(sum, state.loan);
  if (paid <= 0) return { refused: "nothing" };
  return state.cash < paid ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - paid, loan: state.loan - paid } };
}

/** Cash and aircraft, less what is owed. */
export const worth = (state: State): number => state.cash - state.loan - state.claim + state.fleet.reduce((sum, { model, owned }) => sum + owned * resale(state, model), 0);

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
  const { month, cash, loan, fleet: had, routes: opened, history, red, closed } = value as Partial<State>;
  const fine = (each: unknown): each is number => typeof each === "number" && Number.isFinite(each);
  if (![month, cash, loan, red].every(fine) || !Array.isArray(had) || !Array.isArray(opened) || !Array.isArray(history)) return null;
  const now = <Item extends { model: string }>(each: Item): Item => (each && typeof each.model === "string" ? { ...each, model: followed(each.model) } : each);
  const fleet = had.map(now);
  const routes = opened.map(now);
  if (!fleet.every((each) => isModel(each?.model) && fine(each.owned) && fine(each.rented))) return null;
  if (!history.every((each) => each && Object.values(each).every(fine))) return null;
  const flown = routes.filter((each) => each && fine(each.flights) && fine(each.price) && fine(each.opened) && isModel(each.model) && placeOf(each.to) && each.to !== home.id);
  // Airlines kept before there were rivals and events have none of the rest yet.
  const more = value as Partial<State>;
  const number = (each: unknown, or: number): number => (fine(each) ? each : or);
  const ask = more.ask && ["pay", "fuel", "sponsor"].includes(more.ask.kind) && fine(more.ask.sum) ? more.ask : null;
  return {
    month: month!, cash: cash!, loan: loan!, fleet, red: red!, closed: closed === true,
    routes: flown.map(({ foe, safe, ...route }) => ({ ...route, ...(foe && rivalOf(home.country, foe.rival) && fine(foe.weary) && fine(foe.since) ? { foe } : {}), ...(fine(safe) ? { safe } : {}) })),
    history: history.map((each) => ({ ...each, aid: each.aid ?? 0, back: each.back ?? 0 })),
    seed: number(more.seed, seedOf(home.id)), claim: number(more.claim, 0), wages: number(more.wages, 1),
    strike: number(more.strike, 0), contract: number(more.contract, 0), sponsor: number(more.sponsor, 0), ask,
    events: Array.isArray(more.events) ? more.events.map((each) => (each?.model ? { ...each, model: followed(each.model) } : each)).filter(soundEvent) : [],
    news: Array.isArray(more.news) ? more.news.filter((each) => each && fine(each.month) && typeof each.kind === "string" && (!each.place || placeOf(each.place)) && (!each.model || isModel(each.model))) : [],
    judged: typeof more.judged === "object" && more.judged ? Object.fromEntries(Object.entries(more.judged).filter(([, kept]) => typeof kept === "boolean")) : {}
  };
}

/** The seed decides what will happen: the same one gives the same years. */
export function begin(choice: Choice, seed = seedOf(`${choice.country}${choice.city}${choice.backer}`)): { founding: Founding; home: Place; state: State } | null {
  const founding = found(choice);
  return founding && { founding, home: placeOf(founding.city.id)!, state: start(founding, seed) };
}
