import { BRIEFS, forBrief, mark } from "../design/briefs.js";
import { costOf } from "../design/cost.js";
import { fuelled } from "../design/fuel.js";
import { evaluate } from "../design/performance.js";
import { appealIn, effectOf } from "../design/pieces.js";
import type { Design } from "../design/types.js";
import { bareOf } from "./cabins.js";
import { ZONES, type Zone } from "./brand.js";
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

// ---------------------------------------------------------------- The airline's own company

/** An airline's own company builds in a new way. Fuel its aircraft burn, and what one costs
 *  to build and to buy, against the same drawing built by anybody else. */
export const NEW_WAY = { fuel: 0.78, unit: 0.88, price: 0.94, /** It draws and tests for less, and sooner. */ work: 0.7, months: 0.8 } as const;
/** The same with shapes and engines of tomorrow. */
const BOLD = { fuel: 0.7, unit: 0.82, price: 0.86 } as const;
/** Every state pays this part of a development, or more. */
export const HELPED = 0.15;
export const helpIn = (country: string): number => Math.max(HELPED, makingIn(country)?.helped ?? 0);

// ---------------------------------------------------------------- Your own aircraft

/** Whether a design could be built by now: one drawn with the parts of a later year can't. */
export const isKnown = ({ year = TODAY }: Pick<Design, "year">, now: number): boolean => year <= now;

export const PARTS = [2, 5, 10, 20, 40] as const;
/** The one who drew it gets half as much again of what sales bring as it paid for, but never
 *  more than so many points on top, percent. */
const LEAD = 1.5;
const MOST_LEAD = 5;
export const getsOf = (part: number): number => Math.min(part * LEAD, part + MOST_LEAD);
/** Paid at the start; the rest month by month. */
export const START = 0.2;
/** Aircraft the development is shared between, whatever the designer was told. */
const SHARED = 500;
/** Airlines use a little more fuel than a drawing says. */
const REAL_FUEL = 1.06;
/** How many others buy in a month when it is as good as the best like it, and how many more
 *  for each part it is better: an aircraft that saves more sells more, without an end. */
const SOLD = 7;
const SOLD_BETTER = 20;
const MOST_SOLD = 40;
/** How fast fewer buy an aircraft that is larger than most routes need. */
const LARGE_SELLS = 3;
const soldFor = (better: number): number => Math.min(MOST_SOLD, better <= 1 ? SOLD * better ** 5 : SOLD + SOLD_BETTER * (better - 1));
/** Airlines pay more for an aircraft that saves them money: this part of how much better it is. */
const PAID_BETTER = 0.5;
/** What others are asked for one, against its usual price, and how many more or fewer then want it. */
export const ASKED = { low: { price: 0.88, buyers: 1.9 }, usual: { price: 1, buyers: 1 }, high: { price: 1.2, buyers: 0.55 } } as const;
export type Asked = keyof typeof ASKED;
export const ASKING = Object.keys(ASKED) as Asked[];
export const askedFor = ({ asks }: Pick<Line, "asks">): (typeof ASKED)[Asked] => ASKED[asks ?? "usual"];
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
export interface Line { design: Design; model: string; part: number; since: number; unit: number; sold: number;
  /** What others pay, when it isn't the usual price. */
  asks?: "low" | "high" }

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
  /** What others pay on top of the price of a usual one, because it is better: a part of it. */
  more: number;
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
  const making = makingIn(country) ?? { sells: 1, orders: 0 };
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
  // The price before what airlines pay on top for a better aircraft.
  const fair = cost.price * PROFIT * way.price;
  const spec: Spec = {
    id: "", maker: "", name: (design.year ? [...EARLIER, ...STANDARD, ...COMING] : [...sold, ...COMING]).some(({ name }) => name === design.name) ? `${design.name} 2` : design.name, country, seats: cabin.seats, business: cabin.business,
    range: Math.floor(result.range / 10) * 10, runway: Math.ceil((result.runway * parts.runway) / 10) * 10, speed: Math.round(result.cruiseSpeed), weight: result.takeoffWeight / 1000,
    fuel: result.fuelPerSeat * REAL_FUEL * way.fuel * parts.fuel, price: fair, length: design.length, width: design.diameter, span: design.span,
    engines: design.engines, power: blended || design.place !== "wing" ? "tail" : "wing"
  };
  const like = sold.filter(({ seats, range }) => seats > spec.seats * 0.7 && seats < spec.seats * 1.4 && range > spec.range * 0.7);
  const others = like.length ? like : sold.filter(({ seats }) => seats > spec.seats * 0.5 && seats < spec.seats * 2);
  const litre = fuelIn(year);
  // Fewer people fly in earlier years, so fewer aircraft are bought.
  const market = eraOf(year).people ** 0.6;
  const best = others.length ? Math.min(...others.map((each) => seatCost(each, litre))) : 2.6;
  const better = best / seatCost(spec, litre);
  const more = PAID_BETTER * Math.max(0, better - 1);
  const model = draw({ ...spec, price: fair * (1 + more) }, design, cabin.aisles);
  const fields = others.length ? others.reduce((sum, { runway }) => sum + runway, 0) / others.length : spec.runway;
  const size = Math.min(1.1, Math.max(0.2, (190 / spec.seats) ** (spec.seats > 190 ? LARGE_SELLS : 0.8))) * (spec.seats < 90 ? 0.8 : 1);
  const warnings = result.findings.filter(({ severity }) => severity === "warning").length;
  const rate = market * making.sells * soldFor(better) * (1 + 2 * appealIn(design)) * size * Math.min(1, Math.max(0.7, 1 - 2 * (spec.runway / fields - 1.15))) * 0.8 ** warnings;
  const briefs = year < TODAY ? [] : BRIEFS.filter((brief) => { const asked = forBrief(brief, design); return (mark(brief, asked, evaluate(asked)).score ?? 0) >= ENOUGH; });
  return {
    model, cost: (cost.airframe + (design.parts?.engines === "own" ? 0 : cost.engine)) * NEW_WAY.work, months: Math.round((20 + 20 * Math.min(1, cost.airframe / 20000) + (risky ? 8 : 0)) * NEW_WAY.months),
    unit: (cost.body + cost.power) * way.unit * parts.unit, rate, briefs: briefs.map(({ id }) => id), first: briefs.reduce((sum, { fleet }) => sum + Math.round(fleet / 10), 0), state: Math.round(making.orders * size * market), helped: helpIn(country), better, more, risky
  };
}

/** The part of its price that is not needed to build one. */
export const marginOf = ({ model, unit }: Study, asks: Asked = "usual"): number => model.price * ASKED[asks].price - unit;
const FIRST_YEARS = 24;
/** Months until everybody knows a new aircraft. */
export const KNOWN = 10;
const OLD = 96;
/** What the airline and its partners pay between them. */
export const costFor = ({ cost, helped }: Study): number => cost * (1 - helped);
/** How many others buy in a month. */
export function salesOf({ rate, first, state }: Study, age: number, seed: number, month: number): number {
  const known = Math.min(1, (age + 2) / (KNOWN + 2));
  const aged = age > OLD ? 0.98 ** (age - OLD) : 1;
  return (rate * known * aged + (age < FIRST_YEARS ? (first + state) / FIRST_YEARS : 0)) * (0.75 + 0.5 * chance(seed, month, 31));
}
export const lineStudy = (line: Line, country: string, year = TODAY): Study | null => { const made = study(line.design, country, year); return typeof made === "string" ? null : made; };
// All aircraft of one company look for the same buyers: more so those of about the same size.
const SAME_BUYERS = 1;
const OTHER_BUYERS = 0.7;
/** The part of its buyers that an aircraft keeps beside others of the company: the better one keeps more. */
function keeps(made: Study, others: readonly { made: Study; age: number }[]): number {
  return 1 / (1 + others.reduce((sum, { made: other, age }) => {
    const [one, two] = [made.model.seats, other.model.seats];
    const alike = Math.min(one, two) / Math.max(one, two) > 0.7 ? SAME_BUYERS : OTHER_BUYERS;
    return sum + alike * Math.min(2, Math.max(0.5, other.better / made.better)) ** 3 * Math.min(1, (age + 2) / 12);
  }, 0));
}
const linesBeside = (state: State, country: string, but?: string): { model: string; made: Study; age: number; buyers: number }[] => state.lines.flatMap((line) => {
  const made = line.model === but ? null : lineStudy(line, country, yearNow(state));
  return made ? [{ model: line.model, made, age: state.month - line.since, buyers: askedFor(line).buyers }] : [];
});
// The factory builds only so many aircraft a month, whatever they are. The airline's own come
// off the line first; what is left goes to the others, who wait.
/** Aircraft a month in a factory of each size. */
export const BUILDS = [2, 4, 8, 14, 22, 32] as const;
/** The airline may take what is built in so many months at once. */
export const AHEAD_TAKEN = 3;
/** A large aircraft takes the place of three. */
export const LARGE_PLACES = 3;
const placesFor = (seats: number): number => (seats > 250 ? LARGE_PLACES : 1);
export const placesOf = (id: string): number => placesFor(modelOf(bareOf(id)).seats);
export const buildsNow = ({ factory }: Pick<State, "factory">): number => (factory ? BUILDS[factory.size - 1]! : Infinity);
/** How many of an aircraft of its own the airline can have now. */
export const mayTake = (state: State, id: string): number => (state.factory ? Math.max(0, Math.floor((AHEAD_TAKEN * buildsNow(state) - state.factory.queue) / placesOf(id) + 1e-9)) : Infinity);
/** The factory after the airline took some: they are built before those of others. */
export const taken = (state: State, id: string, count: number): Pick<State, "factory"> => ({ factory: state.factory && isOwn(id) ? { ...state.factory, queue: state.factory.queue + count * placesOf(id) } : state.factory });
/** What a new aircraft would do beside those the company builds: the part of its buyers it
 *  gets once it is known, how many of it the factory can build for them, and how many buyers
 *  it takes from each of the others, from 0 to 1. */
export function besideOwn(state: State, made: Study, country: string): { keeps: number; builds: number; takes: { model: string; part: number }[] } {
  const all = linesBeside(state, country).map((each) => ({ ...each, age: OLD }));
  const left = all.map((each) => { const rest = all.filter((other) => other !== each); return { ...each, before: keeps(each.made, rest), after: keeps(each.made, [...rest, { made, age: OLD }]) }; });
  const kept = keeps(made, all);
  const places = placesFor(made.model.seats);
  const asked = made.rate * kept * places + left.reduce((sum, each) => sum + each.made.rate * each.buyers * each.after * placesOf(each.model), 0);
  return { keeps: kept, builds: made.rate * kept * Math.min(1, buildsNow(state) / asked), takes: left.map(({ model, before, after }) => ({ model, part: 1 - after / before })) };
}
/** Who orders a new aircraft first, and how many each: together what others want in its first year. */
export function firstOrders(state: State, line: Line, country: string): { zone: Zone; count: number }[] {
  const made = lineStudy(line, country, yearNow(state));
  if (!made) return [];
  const part = keeps(made, linesBeside(state, country, line.model));
  const all = Array.from({ length: 12 }, (_, age) => salesOf(made, age, state.seed, line.since + age) * part).reduce((sum, each) => sum + each, 0);
  const from = Math.floor(chance(state.seed, line.since, 35) * ZONES.length);
  return [0.45, 0.33, 0.22].map((share, at) => ({ zone: ZONES[(from + at * 2) % ZONES.length]!, count: Math.round(all * share) })).filter(({ count }) => count > 0);
}
/** How many of it others want this month. */
function wantedOf(state: State, line: Line, country: string): number {
  const made = lineStudy(line, country, yearNow(state));
  return made ? salesOf(made, state.month - line.since, state.seed, state.month) * askedFor(line).buyers * keeps(made, linesBeside(state, country, line.model)) : 0;
}
/** What a line of your own earns the airline this month: how many others want, and how many
 *  of them the factory can build after those the airline took itself. */
export function lineNow(state: State, line: Line, country: string): { wanted: number; sold: number; income: number } {
  const made = lineStudy(line, country, yearNow(state));
  if (!made) return { wanted: 0, sold: 0, income: 0 };
  const wanted = wantedOf(state, line, country);
  const asked = state.lines.reduce((sum, each) => sum + wantedOf(state, each, country) * placesOf(each.model), 0);
  const room = state.factory ? Math.max(0, buildsNow(state) - state.factory.queue) : Infinity;
  const sold = wanted * (asked > room ? room / asked : 1);
  return { wanted, sold, income: (sold * marginOf(made, line.asks) * getsOf(line.part)) / 100 };
}
/** Asks others for less or more for an aircraft it builds. */
export const askFor = (state: State, model: string, asks: Asked): State | null => (state.lines.some((line) => line.model === model && (line.asks ?? "usual") !== asks)
  ? { ...state, lines: state.lines.map((line) => { if (line.model !== model) return line; const { asks: _, ...rest } = line; return asks === "usual" ? rest : { ...rest, asks }; }) } : null);
/** The part of the company that is the airline's, percent: what it paid for the aircraft that are built, those that sell most first. */
export function partOf(state: State, country: string): number {
  const all = state.lines.flatMap((line) => { const made = lineStudy(line, country, yearNow(state)); return made ? [{ part: line.part, places: made.rate * placesOf(line.model) }] : []; });
  const places = all.reduce((sum, each) => sum + each.places, 0);
  return places ? all.reduce((sum, each) => sum + each.part * each.places, 0) / places : state.project?.part ?? 100;
}
/** The airline with nothing of its own left to build: what its company does in a usual month. */
export const nothingTaken = (state: State): State => (state.factory?.queue ? { ...state, factory: { ...state.factory, queue: 0 } } : state);
/** What a line could be sold for: its next two years. */
export const lineWorth = (state: State, line: Line, country: string): number => lineNow(nothingTaken(state), line, country).income * 24;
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
