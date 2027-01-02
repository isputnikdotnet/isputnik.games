import { chance } from "./chance.js";
import { HOURS, marketIn, type Market } from "./economy.js";
import type { State } from "./game.js";
import { bareOf } from "./cabins.js";
import type { Service } from "./service.js";
import { dealOf, drawOf, partnerTo } from "./brand.js";
import { richAt } from "./lounges.js";
import { contractPay } from "./contracts.js";
import { fameOf } from "./goals.js";
import { CREWS_SAVE, has } from "./progress.js";
import { GROUNDED_SAVED, WEATHER_SAVED, modest, patience, schoolOpen, staffSaves } from "./staff.js";
import { campaignDraw } from "./adverts.js";
import { BOUGHT_DRAW } from "./grand.js";
import { drawAt, savesAt } from "./terminals.js";
import { rivalOf } from "./rivals.js";
import { isOwn } from "./makers.js";
import { isModel, modelOf, soldNow } from "./market.js";
import { fuelIn, trainsIn } from "./times.js";
import { TODAY, yearNow } from "./years.js";
import { PLACES, distance, mayFly, placeOf, type Place } from "./places.js";
import type { Pledge } from "./world.js";

// What happens in the world. Every country has its own mix. An event begins between
// two months, never inside one, so the forecast for the coming month is always true.

export type EventKind = "dearFuel" | "cheapFuel" | "slump" | "boom" | "festival" | "strike" | "support" | "weather" | "train" | "visitors" | "pilgrims" | "grounded" | "charter";
export interface Happening {
  kind: EventKind;
  /** The first month it is over. */
  until: number;
  /** The city it is about. */
  place?: string;
  model?: string;
  /** Millions a month, from a city or a travel company. */
  sum?: number;
}

/** Questions the player answers before the next month. */
export type AskKind = "pay" | "fuel" | "sponsor" | "share" | "goal" | Offer;
/** What a young airline is offered, each once in its first year. */
export const OFFERS = ["launch", "charter", "school", "used"] as const;
export type Offer = (typeof OFFERS)[number];
export const ASKS: readonly AskKind[] = ["pay", "fuel", "sponsor", "share", "goal", ...OFFERS];
/** Millions: paid now, or by a travel company each month. */
export interface Ask { kind: AskKind; sum: number; model?: string;
  /** The route a rival offers to share, and the rival. */
  place?: string; from?: string; rival?: string;
  /** How much more the crews want: 0.05 is 5%. */
  raise?: number;
  /** The goals to choose from. */
  goals?: Pledge[] }

const FOREVER = 100000;
export const lasts = ({ until }: Happening): boolean => until < FOREVER;
const LENGTH: Record<EventKind, number> = { dearFuel: 8, cheapFuel: 8, slump: 9, boom: 9, festival: 3, strike: 1, support: 18, weather: 1, train: FOREVER, visitors: 6, pilgrims: 2, grounded: 2, charter: 6 };
export const FEWEST_FLIGHTS = 3;

/** Countries that sell oil or gas: when fuel is dear, more people there can fly. */
export const OIL = ["ae", "qa", "sa", "ru", "no"];
const WEIGHT: Partial<Record<EventKind, Record<string, number>>> = {
  weather: { ca: 4, no: 4, fi: 3, se: 3, ru: 3, us: 2, jp: 3, cn: 1, nz: 3, dk: 2, au: 2, ch: 2, de: 1, ae: 1, qa: 1, sa: 1, by: 1, pl: 1, es: 1, fr: 1 },
  train: { fr: 3, de: 3, es: 3, jp: 3, cn: 4, sa: 1, ch: 1, pl: 1 },
  visitors: { es: 4, fr: 3, nz: 4, au: 3, no: 3, jp: 3, ch: 3, fi: 2, ca: 2, ae: 2, us: 1, qa: 1 },
  pilgrims: { sa: 6 },
  strike: { fr: 4, de: 3, es: 2, fi: 2, ch: 1, dk: 1, no: 1, se: 1, us: 1, ca: 1, au: 1, nz: 1, pl: 1 },
  support: { us: 2, ca: 3, ru: 3, cn: 3, au: 2, nz: 2, no: 2, se: 2, fi: 2, by: 3, pl: 3, sa: 2, jp: 2, es: 1, fr: 1, de: 1, dk: 1, ch: 1, ae: 2, qa: 2 }
};
const COMMON: Partial<Record<EventKind, number>> = { dearFuel: 2, cheapFuel: 2, slump: 2, boom: 2, festival: 3, grounded: 2 };
const KINDS: EventKind[] = ["dearFuel", "cheapFuel", "slump", "boom", "festival", "strike", "support", "weather", "train", "visitors", "pilgrims", "grounded", "charter"];

export interface Conditions {
  /** Times the usual price. */
  fuel: number;
  crew: number;
  /** Business passengers, times the usual: more where the airline has a lounge. */
  rich: number;
  /** Landing fees where the flight starts, times the usual: less at a terminal of its own. */
  fees: number;
  /** What is offered aboard. */
  service: Service;
}

/** `from` is the city a route starts at, `to` the one it goes to. */
export const conditionsOf = (state: State, from?: string, to?: string): Conditions => {
  const on = (kind: EventKind): boolean => state.events.some((each) => each.kind === kind);
  // A contract keeps the price of the year it was signed in.
  const price = fuelIn(yearNow(state.contract > state.month ? { began: state.began, month: state.contract - CONTRACT_MONTHS } : state));
  return { fuel: price * (state.contract > state.month ? CONTRACT : on("dearFuel") ? DEAR_FUEL : on("cheapFuel") ? CHEAP_FUEL : 1), crew: state.wages * (has(state, "crews") ? 1 - CREWS_SAVE : 1) * (1 - staffSaves(state)), rich: richAt(state, from, to), fees: 1 - savesAt(state, from), service: state.service };
};
/** What the world does to every airline: enough to feel, not so much that luck decides more than the player. */
const [DEAR_FUEL, CHEAP_FUEL, SLUMP, BOOM] = [1.2, 0.88, 0.93, 1.07];
/** Times the usual fuel price in a contract, and its months. */
export const CONTRACT = 1.05;
export const CONTRACT_MONTHS = 18;
/** What crews ask for: a little is best paid, a lot is worth a strike. */
export const RAISES = [0.02, 0.04, 0.07] as const;
/** Months before they ask again. */
const CREWS_WAIT = 12;
/** Crews that were refused look after passengers badly: fewer come, for so many months. */
export const SOUR = 0.02;
export const SOUR_MONTHS = 18;
export const SPONSOR_MONTHS = 12;

/** How many people want to fly there now, against the usual. */
export function wish(home: Place, state: State, to: Place, from: Place = home): number {
  let times = (state.sponsor > state.month ? 1.07 : 1) * (state.sour > state.month ? 1 - SOUR : 1) * (1 + fameOf(state)) * drawOf(state) * (1 + drawAt(state, from.id)) * (1 + campaignDraw(home.country, state, to));
  for (const { name, own } of state.bought) if (!own) times *= 1 + BOUGHT_DRAW[rivalOf(home.country, name)?.kind ?? "cheap"];
  // Visitors come to the airline's country: a second base elsewhere gets them only from there.
  const abroad = (to.country === home.country) !== (from.country === home.country);
  for (const { kind, place } of state.events) {
    if (kind === "slump") times *= SLUMP;
    else if (kind === "boom") times *= BOOM;
    else if (kind === "dearFuel" && OIL.includes(home.country)) times *= BOOM;
    else if (kind === "visitors" && abroad) times *= 1.2;
    else if (kind === "pilgrims" && abroad) times *= 1.45;
    else if (kind === "festival" && place === to.id) times *= 1.6;
    else if (kind === "train" && place === to.id && from === home) times *= 0.6;
  }
  return times;
}

/** The part of the planned flights that can go. */
export function flying(state: State, to: string, model: string): number {
  let part = state.strike > state.month ? 0.5 : 1;
  for (const { kind, place, model: which } of state.events) {
    if (kind === "weather") part *= 1 - 0.25 * (schoolOpen(state, "pilots") ? WEATHER_SAVED : 1);
    else if (kind === "strike" && place === to) part *= 0.25;
    else if (kind === "grounded" && which === bareOf(model)) part *= 1 - 0.4 * (schoolOpen(state, "mechanics") ? GROUNDED_SAVED : 1);
  }
  return part;
}

/** A month's money from cities that pay to be flown to, and from a travel company. */
export const supportOf = (state: State): number => contractPay(state) + state.events
  .filter(({ kind, place }) => kind === "charter" || kind === "support" && state.routes.some(({ to, flights }) => to === place && flights >= FEWEST_FLIGHTS))
  .reduce((all, { sum }) => all + (sum ?? 0), 0);

/** At a second base people know the airline less, and more of them choose another. */
export const STRANGER = 0.6;
/** After so many months they know it there as well as they ever will; sooner once the airline is well known. */
export const LOCAL_MONTHS = 24;
export const SOONER_MONTHS = 12;
/** In another country its own airlines always keep a part of the passengers. */
export const ABROAD = 0.85;
export const familiar = ({ month, since, steps, third }: Pick<State, "month" | "since" | "steps" | "third">, city: string, home: string): number =>
  (STRANGER + (1 - STRANGER) * Math.min(1, Math.max(0, month - (third?.city === city ? third.since : since)) / (steps.includes("local") ? SOONER_MONTHS : LOCAL_MONTHS))) * (placeOf(city)?.country === home ? 1 : ABROAD);

export const worldNow = (home: Place, state: State, to: Place, from: Place = home): Market => {
  const market = marketIn(from, to, yearNow(state));
  const times = wish(home, state, to, from) * (from === home ? 1 : familiar(state, from.id, home.country));
  // A partner sends its own passengers on, and keeps a part of the tickets.
  const zone = partnerTo(home, state, to);
  if (!zone) return { ...market, people: market.people * times };
  const { draw, cut } = dealOf(state, zone);
  return { ...market, people: market.people * times * (1 + draw), fare: market.fare * (1 - cut) };
};

const pick = <Item>(from: Item[], at: number): Item | undefined => from[Math.floor(at * from.length)];

const INVITED = 3;
const INVITED_MONTHS = 12;
/** What begins this month, if anything: about one thing in five months. */
export function happen(home: Place, state: State): Happening | null {
  const { seed, month } = state;
  // In its first spring one city it can reach asks a young airline to come.
  if (month === INVITED) {
    const to = pick(PLACES.filter((each) => each.id !== home.id && mayFly(home.country, each.country) && !state.routes.some((route) => route.to === each.id)
      && state.fleet.some(({ model }) => { const { range, runway } = modelOf(model); return range >= distance(home, each) && runway <= Math.min(home.runway, each.runway); })
      && distance(home, each) > 350 && distance(home, each) < 3000 && each.travellers <= 3), chance(seed, month, 5));
    return to ? { kind: "support", until: month + INVITED_MONTHS, place: to.id, sum: 0.15 + 0.05 * Math.round(chance(seed, month, 6) * 3) } : null;
  }
  if (month < 5 || chance(seed, month, 3) > 0.2) return null;
  const on = new Set(state.events.map(({ kind }) => kind));
  const flown = state.routes.map(({ to }) => placeOf(to)!);
  const year = yearNow(state);
  const blocked = (kind: EventKind): boolean => {
    if (kind === "train") return !trainsIn(home.country, year) || state.events.filter((each) => each.kind === "train").length >= 4;
    if (on.has(kind) || state.news.some((each) => each.kind === kind && month - each.month < 11)) return true;
    // In earlier years fuel costs what it did then.
    if (kind === "dearFuel" || kind === "cheapFuel") return year < TODAY || on.has("dearFuel") || on.has("cheapFuel");
    if (kind === "slump" || kind === "boom") return on.has("slump") || on.has("boom");
    return kind === "grounded" && state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0) < 4;
  };
  const able = KINDS.map((kind) => ({ kind, weight: blocked(kind) ? 0 : (COMMON[kind] ?? WEIGHT[kind]?.[home.country] ?? 0) }));
  let left = chance(seed, month, 4) * able.reduce((sum, { weight }) => sum + weight, 0);
  const kind = able.find(({ weight }) => (left -= weight) < 0)?.kind;
  if (!kind) return null;
  const until = kind === "train" ? FOREVER : month + LENGTH[kind];
  const at = chance(seed, month, 5);
  switch (kind) {
    case "festival": case "strike": {
      const to = pick(flown, at);
      return to ? { kind, until, place: to.id } : null;
    }
    case "train": {
      const hit = state.events.filter((each) => each.kind === "train").map(({ place }) => place);
      const to = pick(PLACES.filter((each) => each.id !== home.id && each.country === home.country && !hit.includes(each.id) && distance(home, each) < 900), at);
      return to ? { kind, until, place: to.id } : null;
    }
    case "support": {
      const to = pick(PLACES.filter((each) => each.id !== home.id && mayFly(home.country, each.country) && !flown.includes(each) && distance(home, each) < 4000 && (each.country === home.country || each.travellers <= 3)
        && soldNow(state).some(({ range, runway }) => range >= distance(home, each) && runway <= Math.min(home.runway, each.runway))), at);
      return to ? { kind, until, place: to.id, sum: 0.15 + 0.05 * Math.round(chance(seed, month, 6) * 4) } : null;
    }
    case "grounded": return { kind, until, model: bareOf(pick(state.fleet, at)!.model) };
    default: return { kind, until };
  }
}

/** The months in which a young airline is offered something. */
const OFFERED = [2, 5, 7, 9, 11];
/** Hours a week a travel company takes, and what it pays against the rent for them. */
export const CHARTER_HOURS = 40;
export const CHARTER_MONTHS = LENGTH.charter;
const CHARTER_PAYS = 1.2;
/** What a school for crews takes off their pay, for good. */
export const SCHOOL = 0.95;
/** The part of its price a used aircraft costs. */
export const USED = 0.72;
/** What it costs to tell everybody about routes that are still new. */
const LAUNCH = { first: 0.3, each: 0.35 };
/** Months after which a route is known. */
export const KNOWN = 6;

/** An offer for an airline in its first year, one it hasn't had and can use. */
export function offer(state: State, free: (model: string) => number): Ask | null {
  const { seed, month } = state;
  if (!OFFERED.includes(month) || !state.routes.length) return null;
  const top = [...state.fleet].sort((one, two) => two.owned + two.rented - one.owned - one.rented)[0]!;
  const round = (sum: number): number => Math.round(sum * 100) / 100;
  const made: Record<Offer, () => Ask | null> = {
    launch: () => {
      const young = state.routes.filter(({ opened }) => month - opened < KNOWN - 1).length;
      return young ? { kind: "launch", sum: round(LAUNCH.first + LAUNCH.each * young) } : null;
    },
    charter: () => {
      const { model } = state.fleet.find((each) => free(each.model) >= CHARTER_HOURS) ?? {};
      return model ? { kind: "charter", model, sum: round((modelOf(model).lease * CHARTER_HOURS * CHARTER_PAYS) / HOURS) } : null;
    },
    school: () => ({ kind: "school", sum: 1.2 }),
    used: () => { const sum = Math.round(modelOf(top.model).price * USED); return isOwn(top.model) || state.cash < sum * 1.3 ? null : { kind: "used", model: top.model, sum }; }
  };
  // The first is about being known, when that still helps; the others come in any order.
  const left = OFFERS.filter((kind) => !state.offered.includes(kind));
  const turn = Math.floor(chance(seed, month, 9) * left.length);
  for (const kind of left[0] === "launch" ? left : [...left.slice(turn), ...left.slice(0, turn)]) {
    const ask = made[kind]();
    if (ask) return ask;
  }
  return null;
}

/** A question for the player, about twice in three years. */
export function question(state: State, crew: number): Ask | null {
  const asked = state.crews + CREWS_WAIT * patience(state) > state.month;
  const { seed, month } = state;
  if (month < 8 || state.routes.length < 3 || chance(seed, month, 7) > 0.06) return null;
  const at = chance(seed, month, 8);
  if (at < 0.4 && asked) return null;
  if (at < 0.4) {
    // Strict rules on how they look have a price: every second time those crews ask for a step more.
    const strict = state.style.looks === 2 ? 0.5 / RAISES.length : 0;
    // Those who own a part of the company ask for a step less.
    const raise = pick([...RAISES], Math.min(0.99, Math.max(0, chance(seed, month, 15) + strict - (modest(state) ? 1 / RAISES.length : 0))))!;
    return { kind: "pay", sum: crew * raise, raise };
  }
  if (at < 0.7) return state.contract > month || state.events.some(({ kind }) => kind === "dearFuel" || kind === "cheapFuel") ? null : { kind: "fuel", sum: 0 };
  return state.sponsor > month ? null : { kind: "sponsor", sum: Math.round((0.4 + 0.12 * state.routes.length) * 10) / 10 };
}

export const soundEvent = (each: Partial<Happening> | null): each is Happening => !!each && KINDS.includes(each.kind!) && Number.isFinite(each.until)
  && (each.place === undefined || !!placeOf(each.place)) && (each.model === undefined || isModel(each.model))
  && (!["festival", "strike", "train", "support"].includes(each.kind!) || !!each.place) && (!["grounded", "charter"].includes(each.kind!) || !!each.model) && (each.kind !== "charter" || Number.isFinite(each.sum));
