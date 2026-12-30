import { BRIEFS, forBrief, mark } from "../design/briefs.js";
import { costOf } from "../design/cost.js";
import { fuelled } from "../design/fuel.js";
import { evaluate } from "../design/performance.js";
import type { Design } from "../design/types.js";
import { bareOf } from "./cabins.js";
import { chance, seedOf } from "./chance.js";
import type { State } from "./game.js";
import { makingIn } from "./world.js";
import { fuelIn } from "./times.js";
import { TODAY, eraOf, yearNow } from "./years.js";
import { COMING, EARLIER, LEASE, STANDARD, draw, isDrawn, modelOf, soldIn, soldNow, type Model, type Spec } from "./market.js";

// Three ways to do more with a maker than buy what is in the shop: order early, own
// a part of one, and build an aircraft of your own. An airline can win without any.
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
const SOONEST = 12;
export const cheaper = (count: number): number => (count >= 6 ? 0.25 : count >= 3 ? 0.21 : 0.16);
export const waits = (state: State, model: string): number => SOONEST - 2 * Math.floor(partOf(state, modelOf(model).maker) / 10);
export const orderPrice = (state: State, model: string, count: number): number => priceOf(state, model) * (1 - cheaper(count));

// ---------------------------------------------------------------- Part of a maker

/** Percent of a maker, and what all of it is worth in usual times. */
export interface Stake { maker: string; part: number; base: number }
export const STEP = 5;
export const MOST_PART = 30;
/** Paid out each month, of the maker's worth. */
const PAYOUT = 0.005;
/** Off the price and rent for each percent owned. */
const OFF = 0.004;
/** What is left of the price when a part is sold. */
export const SOLD = 0.97;
const ODDS = 1 / 70;
/** Months without a payout after a failure. */
const LEAN = 12;

export const makersNow = (state: Pick<State, "began" | "month">): string[] => [...new Set(soldNow(state).map(({ maker }) => maker))].filter(Boolean).sort();
/** A maker with more and larger aircraft is worth more. */
const baseOf = (state: State, maker: string): number => Math.round(16 * soldNow(state).filter((model) => model.maker === maker).reduce((all, { price }) => all + price, 0) ** 0.8);
export const partOf = (state: State, maker: string): number => (maker && state.stakes.find((stake) => stake.maker === maker)?.part) || 0;

export interface Fortune {
  /** Times the usual worth. */
  worth: number;
  /** What happened this month. */
  turn: "flop" | "hit" | null;
  /** It earns nothing to pay out. */
  lean: boolean;
}
/** How a maker is doing: the same airline always meets the same future. */
export function fortuneOf(seed: number, maker: string, month: number): Fortune {
  const own = seedOf(maker) ^ seed;
  let log = 0;
  let failed = -LEAN;
  let turn: Fortune["turn"] = null;
  for (let at = 1; at <= month; at += 1) {
    const luck = chance(own, at, 21);
    turn = luck < ODDS ? "flop" : luck > 1 - ODDS ? "hit" : null;
    if (turn === "flop") failed = at;
    log += 0.006 + (chance(own, at, 22) - 0.5) * 0.06 + (turn === "flop" ? Math.log(0.55) : turn === "hit" ? Math.log(1.3) : 0);
    // Nobody grows for ever.
    log *= 0.985;
  }
  return { worth: Math.exp(log), turn, lean: month - failed < LEAN };
}
export const makerWorth = (state: State, maker: string): number => (state.stakes.find((stake) => stake.maker === maker)?.base ?? baseOf(state, maker)) * fortuneOf(state.seed, maker, state.month).worth;
export const stakeWorth = (state: State, { maker, part }: Stake): number => (makerWorth(state, maker) * part) / 100;
export const payout = (state: State, { maker, part }: Stake): number => (fortuneOf(state.seed, maker, state.month).lean ? 0 : (makerWorth(state, maker) * part * PAYOUT) / 100);

export const newStakes = (state: State, maker: string, by: number): Stake[] => {
  const now = state.stakes.find((stake) => stake.maker === maker) ?? { maker, part: 0, base: baseOf(state, maker) };
  return [...state.stakes.filter((stake) => stake !== now && stake.maker !== maker), { ...now, part: now.part + by }].filter(({ part }) => part > 0);
};

export const discount = (state: State, model: Model): number => partOf(state, model.maker) * OFF;
/** What the airline pays for one: less from a maker it owns a part of, and what it
 *  costs to build for an aircraft of its own. */
export function priceOf(state: State, id: string): number {
  const model = modelOf(id);
  const line = state.lines.find((each) => each.model === bareOf(id));
  // Its own aircraft at what it costs to build, with the cabin it asks for.
  return line ? line.unit + model.price - modelOf(bareOf(id)).price : model.price * (1 - discount(state, model));
}
export const leaseOf = (state: State, id: string): number => priceOf(state, id) * LEASE;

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
  const blended = design.body === "blended";
  const spec: Spec = {
    id: "", maker: "", name: (design.year ? [...EARLIER, ...STANDARD, ...COMING] : [...sold, ...COMING]).some(({ name }) => name === design.name) ? `${design.name} 2` : design.name, country, seats: cabin.seats, business: cabin.business,
    range: Math.floor(result.range / 10) * 10, runway: Math.ceil(result.runway / 10) * 10, speed: Math.round(result.cruiseSpeed), weight: result.takeoffWeight / 1000,
    fuel: result.fuelPerSeat * REAL_FUEL, price: cost.price * PROFIT, length: design.length, width: design.diameter, span: design.span,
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
  const risky = blended || design.strut || design.place === "buried" || design.engine === "own";
  return {
    model, cost: cost.airframe + cost.engine, months: Math.round(20 + 20 * Math.min(1, cost.airframe / 20000) + (risky ? 8 : 0)),
    unit: cost.body + cost.power, rate, briefs: briefs.map(({ id }) => id), first: briefs.reduce((sum, { fleet }) => sum + Math.round(fleet / 10), 0), state: Math.round(making.orders * size * market), helped: making.helped, better, risky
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
