import { effectOf } from "./factory.js";
import { BRIEFS, forBrief, mark } from "../design/briefs.js";
import { costOf } from "../design/cost.js";
import { fuelled } from "../design/fuel.js";
import { evaluate } from "../design/performance.js";
import { suggest, type Wishes } from "../design/suggest.js";
import type { Design } from "../design/types.js";
import { bareOf } from "./cabins.js";
import { chance, seedOf } from "./chance.js";
import type { State } from "./game.js";
import { makingIn } from "./world.js";
import { fuelIn } from "./times.js";
import { TODAY, eraOf, yearNow } from "./years.js";
import { COMING, EARLIER, LEASE, STANDARD, draw, isDrawn, modelOf, soldIn, soldNow, type Model, type Spec } from "./market.js";

// Two ways to do more than buy what is in the shop: order early, and build better aircraft
// with a new company. An airline can win without any.
// Money is in millions of dollars.

// ---------------------------------------------------------------- Early orders

/** Aircraft ordered now and paid for in two goes. */
export interface Order { model: string; count: number;
  /** The month they come. */
  due: number;
  /** For one, and what is paid already for all. */
  price: number; paid: number;
  /** They came late once: never twice. */
  late?: boolean }
export const FIRST = 0.3;
export const MOST_ORDERED = 20;
/** Months until ordered aircraft come. */
export const WAITS = 12;
export const cheaper = (count: number): number => (count >= 6 ? 0.25 : count >= 3 ? 0.21 : 0.16);
export const orderPrice = (state: State, model: string, count: number): number => priceOf(state, model) * (1 - cheaper(count));

export const makersNow = (state: Pick<State, "began" | "month">): string[] => [...new Set(soldNow(state).map(({ maker }) => maker))].filter(Boolean).sort();

/** What the airline pays for one: for an aircraft of its own, what it costs to build. */
export function priceOf(state: State, id: string): number {
  const model = modelOf(id);
  const line = state.lines.find((each) => each.model === bareOf(id));
  // Its own aircraft at what it costs to build, with the cabin it asks for.
  return line ? line.unit + model.price - modelOf(bareOf(id)).price : model.price;
}
export const leaseOf = (state: State, id: string): number => priceOf(state, id) * LEASE;

// ---------------------------------------------------------------- The new company

/** A young company that builds aircraft in a new way. The airline puts money into it step
 *  by step, and together they build what nobody else can. */
export const COMPANY = "Emberwing";
/** Fuel its aircraft burn, and what one costs to build and to buy, against the same drawing
 *  built by anybody else. */
export const NEW_WAY = { fuel: 0.72, unit: 0.8, price: 0.92, /** It draws and tests for less, and sooner. */ work: 0.7, months: 0.8 } as const;
/** The same with shapes and engines of tomorrow. */
const BOLD = { fuel: 0.62, unit: 0.7, price: 0.8 } as const;

export const READY = ["small", "medium", "large", "future"] as const;
export type Ready = (typeof READY)[number];
const PLANNED: Record<Ready, { name: string; wishes: Omit<Wishes, "distance" | "year" | "comfort">; distances: readonly number[] }> = {
  small: { name: "Ember 100", wishes: { kind: "any", passengers: 100, airport: "most" }, distances: [3500, 2500, 1500] },
  medium: { name: "Flare 190", wishes: { kind: "any", passengers: 190, airport: "most" }, distances: [6000, 4500, 3000] },
  large: { name: "Blaze 320", wishes: { kind: "twin", passengers: 320, airport: "large" }, distances: [12000, 9000, 7000, 5000] },
  future: { name: "Nova 200", wishes: { kind: "strut", passengers: 200, airport: "most" }, distances: [6500, 5000, 3500] }
};
const drawn = new Map<string, Design | null>();
/** An aircraft the company has drawn itself, for a player who doesn't want to draw one. */
export function readyDesign(kind: Ready, year = TODAY): Design | null {
  const key = `${kind} ${year}`;
  const had = drawn.get(key);
  if (had !== undefined) return had;
  const { name, wishes, distances } = PLANNED[kind];
  let found: Design | null = null;
  for (const distance of distances) {
    const design = { ...suggest({ ...wishes, distance, comfort: "standard", year }, "thrifty").design, name };
    if (typeof study(design, "", year) !== "string") { found = design; break; }
  }
  drawn.set(key, found);
  return found;
}

// ---------------------------------------------------------------- Your own aircraft

/** Whether a design could be built by now: one drawn with the parts of a later year can't. */
export const isKnown = ({ year = TODAY }: Pick<Design, "year">, now: number): boolean => year <= now;

export const PARTS = [2, 5, 10, 20, 40] as const;
/** The one who drew it gets more of what sales bring than the part it paid, percent. */
const LEAD = 1.5;
export const getsOf = (part: number): number => part * LEAD;
/** Paid at the start; the rest month by month. */
export const START = 0.2;
/** Aircraft the development is shared between, whatever the designer was told. */
const SHARED = 500;
/** Airlines use a little more fuel than a drawing says. */
const REAL_FUEL = 1.06;
/** Others buy no more than this a month, however good it is. */
const MOST_SOLD = 16;
/** Points a brief needs before its airline orders. */
const ENOUGH = 60;
const PROFIT = 1.05;

export interface Project { design: Design; model: string; part: number;
  /** Paid by the airline at the start, and each month. */
  start: number; monthly: number; since: number; until: number;
  /** Half-way it is known whether all goes well. */
  tested: boolean;
  /** Nobody works on it now: it costs nothing and gets no further. */
  paused?: boolean;
  /** Months it stood still so far. */
  rested?: number }
/** An aircraft of your own that is built and sold. */
export interface Line { design: Design; model: string; part: number; since: number; unit: number; sold: number }

export interface Study {
  model: Model;
  /** All of the development, and the months it takes. */
  cost: number; months: number;
  /** To build one, and what others pay for it. */
  unit: number;
  /** Sold a month once it is known, and the briefs it answers. */
  rate: number; briefs: string[]; first: number;
  /** Taken by the state in the first two years, and the part of the cost others pay. */
  state: number; helped: number;
  /** Cost of a seat against the best like it: over 1 is better. */
  better: number;
  risky: boolean;
}
export type Unfit = "noSeats" | "cannotFly" | "tooFar" | "faults";

const LIFE_FUEL = 0.55;
/** Dollars to fly a seat 100 km: fuel, and the aircraft wearing out. */
const seatCost = ({ fuel, price, speed, seats }: Spec, litre: number): number => fuel * LIFE_FUEL * litre + ((price * 1e6 * 1.6) / (60000 * speed) / seats) * 100;

const studies = new Map<string, Study | Unfit>();
export const forgetStudies = (): void => studies.clear();
/** What a design would be as an aircraft on sale, or why nobody can build it. */
export function study(given: Design, country: string, year = TODAY): Study | Unfit {
  const sold = soldIn(year);
  const list = sold.map(({ id, fuel, price, seats, range, runway, speed }) => [id, fuel, price, seats, range, runway, speed]);
  const key = JSON.stringify([given, country, year, list]);
  const had = studies.get(key);
  if (had) return had;
  const made = work(given, country, sold, year);
  if (studies.size > 60) studies.clear();
  studies.set(key, made);
  return made;
}

function work(given: Design, country: string, sold: readonly Model[], year: number): Study | Unfit {
  const making = makingIn(country) ?? { helped: 0, sells: 1, orders: 0 };
  const design = fuelled({ ...given, fleet: SHARED }).design;
  const result = evaluate(design);
  if (!result.cabin.seats) return "noSeats";
  const cost = costOf(design, result);
  if (!cost || result.range === null || result.runway === null || result.takeoffWeight === null || result.fuelPerSeat === null) return "cannotFly";
  if (result.range < design.distance * 0.99) return "tooFar";
  if (result.findings.some(({ severity }) => severity === "error")) return "faults";
  const { cabin } = result;
  const risky = design.body === "blended" || design.strut || design.place === "buried" || design.engine === "own";
  const way = risky ? BOLD : NEW_WAY;
  const parts = effectOf(design);
  const blended = design.body === "blended";
  const spec: Spec = {
    id: "", maker: "", name: (design.year ? [...EARLIER, ...STANDARD, ...COMING] : [...sold, ...COMING]).some(({ name }) => name === design.name) ? `${design.name} 2` : design.name, country, seats: cabin.seats, business: cabin.business,
    range: Math.floor(result.range / 10) * 10, runway: Math.ceil(result.runway / 10) * 10, speed: Math.round(result.cruiseSpeed), weight: result.takeoffWeight / 1000,
    fuel: result.fuelPerSeat * REAL_FUEL * way.fuel * parts.fuel, price: cost.price * PROFIT * way.price, length: design.length, width: design.diameter, span: design.span,
    engines: design.engines, power: blended || design.place !== "wing" ? "tail" : "wing"
  };
  const model = draw(spec, design, cabin.aisles);
  const like = sold.filter(({ seats, range }) => seats > spec.seats * 0.7 && seats < spec.seats * 1.4 && range > spec.range * 0.7);
  const others = like.length ? like : sold.filter(({ seats }) => seats > spec.seats * 0.5 && seats < spec.seats * 2);
  const litre = fuelIn(year);
  // Fewer people fly in earlier years, so fewer aircraft are bought.
  const market = eraOf(year).people ** 0.6;
  const best = others.length ? Math.min(...others.map((each) => seatCost(each, litre))) : 2.6;
  const better = best / seatCost(spec, litre);
  const fields = others.length ? others.reduce((sum, { runway }) => sum + runway, 0) / others.length : spec.runway;
  const size = Math.min(1.1, Math.max(0.2, (190 / spec.seats) ** 0.8)) * (spec.seats < 90 ? 0.8 : 1);
  const warnings = result.findings.filter(({ severity }) => severity === "warning").length;
  const rate = market * making.sells * Math.min(MOST_SOLD, 8 * better ** 5) * size * (spec.runway > fields * 1.15 ? 0.7 : 1) * 0.8 ** warnings;
  const briefs = year < TODAY ? [] : BRIEFS.filter((brief) => { const asked = forBrief(brief, design); return (mark(brief, asked, evaluate(asked)).score ?? 0) >= ENOUGH; });
  return {
    model, cost: (cost.airframe + (design.parts?.engines === "own" ? 0 : cost.engine)) * NEW_WAY.work, months: Math.round((20 + 20 * Math.min(1, cost.airframe / 20000) + (risky ? 8 : 0)) * NEW_WAY.months),
    unit: (cost.body + cost.power) * way.unit * parts.unit, rate, briefs: briefs.map(({ id }) => id), first: briefs.reduce((sum, { fleet }) => sum + Math.round(fleet / 10), 0), state: Math.round(making.orders * size * market), helped: making.helped, better, risky
  };
}

/** The part of its price that is not needed to build one. */
export const marginOf = ({ model, unit }: Study): number => model.price - unit;
const FIRST_YEARS = 24;
const OLD = 96;
/** What the airline and its partners pay between them. */
export const costFor = ({ cost, helped }: Study): number => cost * (1 - helped);
/** How many others buy in a month. */
export function salesOf({ rate, first, state }: Study, age: number, seed: number, month: number): number {
  const known = Math.min(1, (age + 2) / 12);
  const aged = age > OLD ? 0.98 ** (age - OLD) : 1;
  return (rate * known * aged + (age < FIRST_YEARS ? (first + state) / FIRST_YEARS : 0)) * (0.75 + 0.5 * chance(seed, month, 31));
}
export const lineStudy = (line: Line, country: string, year = TODAY): Study | null => { const made = study(line.design, country, year); return typeof made === "string" ? null : made; };
/** What a line of your own earns the airline this month, and how many are sold. */
export function lineNow(state: State, line: Line, country: string): { sold: number; income: number } {
  const made = lineStudy(line, country, yearNow(state));
  if (!made) return { sold: 0, income: 0 };
  const sold = salesOf(made, state.month - line.since, state.seed, state.month);
  return { sold, income: (sold * marginOf(made) * getsOf(line.part)) / 100 };
}
/** What a line could be sold for: its next two years. */
export const lineWorth = (state: State, line: Line, country: string): number => lineNow(state, line, country).income * 24;
/** What the airline has paid for a development so far. */
export const spentOn = (state: State, { monthly, since, start, rested = 0 }: Project): number => start + monthly * (state.month - since - rested);
/** How far it is, from 0 to 1. */
export const builtOf = (state: Pick<State, "month">, { since, until, rested = 0 }: Project): number => (state.month - since - rested) / (until - since - rested);
/** Months late when something goes wrong half-way, or 0. */
export function setback(state: State, project: Project, risky: boolean): number {
  const luck = chance(state.seed ^ seedOf(project.model), project.since, 33);
  return luck < (risky ? 0.55 : 0.3) ? 3 + Math.floor(chance(state.seed, project.since, 34) * 6) : 0;
}
export const isOwn = isDrawn;
