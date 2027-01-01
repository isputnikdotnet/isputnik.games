import { cabinOf, type Cabin } from "./cabins.js";
import { chance, seedOf } from "./chance.js";
import type { Model } from "./market.js";
import type { Rival } from "./rivals.js";
import { isThere } from "./times.js";
import { TODAY } from "./years.js";

// What passengers get aboard, and what they pay for. A plan says it for every class:
// not offered, free, or for a price. The player makes plans and says on which flights
// each is used. Without a plan everything the cabin has is free, as it always was, so
// all figures here are against that. Dollars.

export const CLASSES = ["economy", "business", "first"] as const;
export type Class = (typeof CLASSES)[number];
export const ITEMS = ["snack", "meal", "drinks", "alcohol", "films", "wifi", "gifts"] as const;
export type Item = (typeof ITEMS)[number];
/** Not offered, or what it costs: 0 is free. */
export type Menu = Record<Item, number | null>;
export type Menus = Record<Class, Menu>;
export interface ServicePlan { name: string; menus: Menus }
/** Flights inside a country, short ones abroad, and long ones. */
export const FLIGHTS = ["home", "short", "long"] as const;
export type Flight = (typeof FLIGHTS)[number];
export interface Service {
  plans: ServicePlan[];
  /** The plan of each sort of flight, by name. */
  use: Record<Flight, string | null>;
}
export const NO_SERVICE: Service = { plans: [], use: { home: null, short: null, long: null } };
export const MOST_PLANS = 8;
export const MOST_ASKED = 99;
/** Hours in the air from which a flight is long. */
export const LONG_FLIGHT = 5;
export const flightOf = (far: string, near: string, hours: number): Flight => (far === near ? "home" : hours >= LONG_FLIGHT ? "long" : "short");

/** What one of each is worth to somebody in economy who wants it, and what it costs the airline. */
const VALUE: Record<Item, number> = { snack: 4, meal: 8, drinks: 2.5, alcohol: 6, films: 4, wifi: 7, gifts: 22 };
const COST: Record<Item, number> = { snack: 1.5, meal: 4.5, drinks: 0.6, alcohol: 2.2, films: 0.2, wifi: 1.2, gifts: 11 };
const FINER: Record<Class, { value: number; cost: number; wants: number }> = {
  economy: { value: 1, cost: 1, wants: 1 }, business: { value: 1.6, cost: 1.5, wants: 1.15 }, first: { value: 2.5, cost: 2.4, wants: 1.25 }
};
const upTo = (most: number, value: number): number => Math.min(most, Math.max(0, value));
/** The part of the passengers who would take one that is free: more on a longer flight. */
const WANTS: Record<Item, (hours: number) => number> = {
  snack: (hours) => upTo(0.75, 0.3 + 0.25 * hours), meal: (hours) => upTo(0.85, 0.14 * hours), drinks: (hours) => upTo(0.9, 0.45 + 0.15 * hours),
  alcohol: (hours) => upTo(0.42, 0.08 + 0.05 * hours), films: (hours) => upTo(0.8, 0.2 * hours - 0.1), wifi: (hours) => upTo(0.6, 0.1 + 0.08 * hours), gifts: (hours) => upTo(0.12, 0.03 + 0.01 * hours)
};
/** How much it counts when they choose an airline, against the same money in the ticket:
 *  in economy nobody thinks of the wifi before the flight, but paying for a glass of water
 *  makes everybody angry, and so does a long flight without a meal. In front all of it is
 *  what they paid for. */
const COUNTS: Record<Item, number> = { snack: 1.6, meal: 0.5, drinks: 2.6, alcohol: 0.5, films: 1.5, wifi: 0.5, gifts: 0.15 };
const countsFor = (item: Item, kind: Class, hours: number): number =>
  (item === "gifts" && kind !== "first" ? COUNTS.gifts : kind === "first" ? 3 : kind === "business" ? 2.6 : item === "meal" ? COUNTS.meal + 1.7 * Math.min(1, hours / 8) : COUNTS[item]);

/** What other airlines ask for it, more or less. */
export const askedFor = (item: Item, kind: Class): number => VALUE[item] * FINER[kind].value * 1.2;
/** Above this part of it people feel cheated, and far fewer buy. */
const CHEATED = 1.25;
/** The part of a class that takes one at a price. */
export function takers(item: Item, kind: Class, price: number, hours: number): number {
  const worth = VALUE[item] * FINER[kind].value;
  const most = askedFor(item, kind) * CHEATED;
  return Math.min(0.95, WANTS[item](hours) * FINER[kind].wants) * Math.exp(-price / worth) * (price > most ? Math.exp(-2.5 * (price / most - 1)) : 1);
}
export const costOf = (item: Item, kind: Class): number => COST[item] * FINER[kind].cost;

/** What the cabin itself allows: a kitchen for anything to eat or drink, with an
 *  oven for hot meals, aerials for the wifi, films. */
export const possible = (item: Item, { food, screens, wifi }: Cabin): boolean => (item === "meal" ? food === 2 : item === "films" ? screens > 0 : item === "wifi" ? wifi : item === "gifts" || food > 0);
/** What there was to offer in a year: films and wifi came later than food. */
export const itemsIn = (year: number): Item[] => ITEMS.filter((item) => (item !== "films" && item !== "wifi") || isThere(item, year));
/** What passengers get without a plan: all the cabin has, free. */
export function freeMenu({ food, screens, wifi }: Cabin, kind: Class): Menu {
  const free = (is: boolean): number | null => (is ? 0 : null);
  return { snack: free(food === 1), meal: free(food === 2), drinks: free(food > 0), alcohol: free(food > 0 && kind !== "economy"), films: free(screens > 0), wifi: free(wifi), gifts: free(kind === "first") };
}

export interface Aboard {
  /** What people think the flight is worth more, dollars. */
  liked: number;
  /** For each passenger, dollars: what they pay aboard, and what serving them costs more. */
  sales: number; cost: number;
}
function sumOf(menu: Menu, cabin: Cabin, kind: Class, hours: number): Aboard & { sells: boolean } {
  const all = { liked: 0, sales: 0, cost: 0, sells: false };
  for (const item of ITEMS) {
    const price = menu[item];
    if (price === null || !possible(item, cabin)) continue;
    const part = takers(item, kind, price, hours);
    all.liked += part * VALUE[item] * FINER[kind].value * countsFor(item, kind, hours);
    all.sales += part * price;
    all.cost += part * costOf(item, kind);
    if (price > 0) all.sells = true;
  }
  return all;
}
/** What a plan changes for each passenger of a class. */
export function aboard(plan: ServicePlan, model: Model, kind: Class, hours: number): Aboard & { sells: boolean } {
  const cabin = cabinOf(model);
  const [now, before] = [sumOf(plan.menus[kind], cabin, kind, hours), sumOf(freeMenu(cabin, kind), cabin, kind, hours)];
  return { liked: now.liked - before.liked, sales: now.sales, cost: now.cost - before.cost, sells: now.sells };
}
/** A flight that sells anything carries stock and somebody who counts it, dollars. */
export const TROLLEY = 55;

/** The plan of a flight: the route's own, or the one for flights of its sort. */
export const planOf = ({ plans, use }: Service, flight: Flight, own?: string | null): ServicePlan | null => {
  const name = own === undefined ? use[flight] : own;
  return plans.find((each) => each.name === name) ?? null;
};

const same = (price: number | null): Menu => Object.fromEntries(ITEMS.map((item) => [item, price])) as Menu;
const round = (price: number): number => Math.max(1, Math.round(price));
const paid = (kind: Class): Menu => Object.fromEntries(ITEMS.map((item) => [item, round(askedFor(item, kind) * 0.95)])) as Menu;
/** To begin with: what many airlines do, everything free, and everything for money. */
export const READY_PLANS = ["usual", "far", "free", "paid"] as const;
export function readyMenus(kind: (typeof READY_PLANS)[number]): Menus {
  const front = { ...same(0), gifts: round(askedFor("gifts", "business")) };
  if (kind === "free") return { economy: { ...same(0), gifts: null }, business: front, first: same(0) };
  const economy = paid("economy");
  // Far from home people want to eat too.
  if (kind === "far") return { economy: { ...economy, snack: 0, meal: 0, drinks: 0, films: 0 }, business: front, first: same(0) };
  return { economy: kind === "paid" ? economy : { ...economy, snack: 0, drinks: 0, films: 0 }, business: front, first: same(0) };
}

/** Until then everything but strong drinks came with the ticket. */
const ALL_IN = 1990;
/** What a rival does on such flights: null for a class it doesn't have. */
export function rivalMenus({ name, kind }: Rival, flight: Flight, year = TODAY): Record<Class, Menu | null> {
  const luck = (question: number): number => chance(seedOf(name), 0, question);
  const asks = (item: Item, of: Class, times: number): number => round(askedFor(item, of) * (times + 0.4 * luck(ITEMS.indexOf(item) + (of === "economy" ? 20 : 30))));
  if (kind === "cheap") return {
    economy: { ...(Object.fromEntries(ITEMS.map((item) => [item, asks(item, "economy", 0.7)])) as Menu), meal: flight === "long" ? asks("meal", "economy", 0.7) : null, films: null, wifi: luck(1) < 0.5 ? null : asks("wifi", "economy", 0.7) },
    business: null, first: null
  };
  return {
    economy: { snack: 0, meal: flight === "long" ? 0 : flight === "home" ? null : year < ALL_IN ? 0 : asks("meal", "economy", 0.85), drinks: 0, alcohol: flight === "long" ? 0 : asks("alcohol", "economy", 0.85), films: flight === "home" && luck(2) < 0.5 ? null : 0, wifi: asks("wifi", "economy", 0.9), gifts: flight === "home" ? null : asks("gifts", "economy", 0.9) },
    business: { ...same(0), wifi: luck(3) < 0.6 ? 0 : asks("wifi", "business", 0.8), gifts: flight === "home" ? null : asks("gifts", "business", 0.9) },
    first: flight === "long" ? same(0) : null
  };
}

export const planName = (name: unknown): string => (typeof name === "string" ? name.trim().slice(0, 24) : "");
const soundPrice = (price: unknown): price is number | null => price === null || (typeof price === "number" && price >= 0 && price <= MOST_ASKED && Number.isInteger(price * 2));
export function soundMenus(value: unknown): Menus | null {
  const had = value as Partial<Record<Class, Partial<Menu>>> | null;
  if (typeof had !== "object" || !had) return null;
  if (!CLASSES.every((kind) => typeof had[kind] === "object" && had[kind] && ITEMS.every((item) => soundPrice(had[kind]![item])))) return null;
  return Object.fromEntries(CLASSES.map((kind) => [kind, Object.fromEntries(ITEMS.map((item) => [item, had[kind]![item]!]))])) as unknown as Menus;
}
/** Kept values made safe. */
export function soundService(value: unknown): Service {
  const had = (typeof value === "object" && value ? value : {}) as Partial<Service>;
  const plans = (Array.isArray(had.plans) ? had.plans : []).flatMap((each) => { const menus = soundMenus(each?.menus); return menus && each.name && planName(each.name) === each.name ? [{ name: each.name, menus }] : []; })
    .filter(({ name }, at, all) => all.findIndex((each) => each.name === name) === at).slice(0, MOST_PLANS);
  return { plans, use: Object.fromEntries(FLIGHTS.map((flight) => [flight, plans.some(({ name }) => name === had.use?.[flight]) ? had.use![flight] : null])) as Service["use"] };
}
