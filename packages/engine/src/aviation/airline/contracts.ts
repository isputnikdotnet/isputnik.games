import { chance, seedOf } from "./chance.js";
import { HOURS, fly, hoursOf, marketIn } from "./economy.js";
import { sizeThen } from "./grand.js";
import type { Route, State } from "./game.js";
import { modelOf, soldNow } from "./market.js";
import { PLACES, distance, mayFly, placeOf, type Place } from "./places.js";
import { has } from "./progress.js";
import { fuelIn } from "./times.js";
import { yearNow } from "./years.js";

// Contracts: the state pays for flights nobody else wants to make, companies pay for seats
// on a busy route, and later the state sends its own people far away. An airline flies as
// often as the contract says and is paid every month. If it stops, the contract is lost.

export const CONTRACT_KINDS = ["region", "business", "official"] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];
export interface Offered { kind: ContractKind; place: string;
  /** Return flights a week, at least. */
  flights: number;
  /** Millions a month. */
  sum: number;
  /** The month it is over; for an offer, the month it is taken back. */
  until: number }
export interface Signed extends Offered { since: number;
  /** Months in a row without enough flights. */
  missed: number }

export const CONTRACT_LASTS: Record<ContractKind, number> = { region: 24, business: 24, official: 30 };
const FLIGHTS: Record<ContractKind, number> = { region: 4, business: 12, official: 3 };
/** What is left of the money once the flights are paid, millions a month: worth the trouble, no more. */
const LEAVES: Record<ContractKind, number> = { region: 0.15, business: 0.3, official: 0.45 };
/** An airline that would earn there anyway is still paid something. */
const LEAST = 0.12;
const MOST_LOSS = 1.2;
/** Business seats an aircraft needs for a contract with companies. */
export const BUSINESS_SEATS = 8;
export const MOST_CONTRACTS = 4;
/** New offers come so often, and wait so long. */
export const OFFER_MONTHS = 4;
/** Months to begin flying, and how many may be missed after that. */
export const BEGIN_MONTHS = 6;
export const MISSED_MOST = 3;
/** What the name wins and loses. */
export const CONTRACT_NAME = { done: 3, lost: 5 } as const;
const FAR = 2500;
/** Millions a month: where one could earn more without a contract, enough people fly and no state pays. */
const WELL = 0.1;
/** Millions of people: a city with more isn't small. One abroad pays by itself, so it is smaller still. */
const SMALL = { home: 1.2, abroad: 0.6 };
/** A small city asks again only after so many rounds of offers. */
const ROUNDS = 5;

/** Whether the airline flies there as the contract asks. */
export const isFlown = ({ kind, place, flights }: Offered, routes: readonly Pick<Route, "to" | "model" | "flights">[]): boolean =>
  routes.filter(({ to, model }) => to === place && (kind !== "business" || modelOf(model).business >= BUSINESS_SEATS)).reduce((sum, route) => sum + route.flights, 0) >= flights;
/** What contracts bring this month. */
export const contractPay = (state: Pick<State, "contracts" | "routes" | "month">): number => state.contracts.reduce((sum, each) => sum + (each.until > state.month && isFlown(each, state.routes) ? each.sum : 0), 0);

/** The best an airline could do there with an aircraft on sale, rent paid, millions a month. */
function bestThere(home: Place, state: State, to: Place, flights: number, business: boolean): number | null {
  const year = yearNow(state);
  const market = marketIn(home, to, year);
  const able = soldNow(state).filter((model) => model.range >= market.distance && model.runway <= Math.min(home.runway, to.runway) && (!business || model.business >= BUSINESS_SEATS));
  if (!able.length) return null;
  return Math.max(...able.map((model) => fly(home, to, market, { model, flights, price: 1 }, 1, { fuel: fuelIn(year), crew: 1 }).profit / 1e6 - (model.lease * flights * hoursOf(model, market.distance)) / HOURS));
}

/** One new offer of each sort the airline is trusted with. */
export function offersNow(home: Place, state: State): Offered[] {
  const open = CONTRACT_KINDS.filter((kind) => has(state, kind));
  if (!open.length || state.closed || state.contracts.length >= MOST_CONTRACTS) return [];
  const taken = new Set([...state.contracts, ...state.tenders].map(({ place }) => place));
  const flown = new Set(state.routes.map(({ to }) => to));
  const near = PLACES.filter((to) => to.id !== home.id && to.id !== state.base && to.id !== state.third?.city && !taken.has(to.id) && mayFly(home.country, to.country) && distance(home, to) > 200);
  return open.flatMap((kind, at): Offered[] => {
    // Another offer of the same sort still waits.
    if (state.tenders.some((each) => each.kind === kind)) return [];
    const quiet = near.filter((to) => to.travellers <= 2 && !flown.has(to.id));
    // The state asks for flights the airline could make, and not for the same ones all the time.
    const turnOf = (to: Place): boolean => state.month === 0 || (Math.floor(state.month / OFFER_MONTHS) + seedOf(to.id)) % ROUNDS === 0;
    // Before it has any, most of those on sale must be able to land there.
    const fleet = state.fleet.map(({ model }) => modelOf(model));
    const all = fleet.length ? fleet : soldNow(state).filter(({ runway }) => runway <= home.runway);
    const could = (to: Place): boolean => all.filter(({ range, runway }) => range >= distance(home, to) && runway <= Math.min(home.runway, to.runway)).length >= (fleet.length ? 1 : all.length / 2);
    const small = quiet.filter((to) => turnOf(to) && could(to) && (bestThere(home, state, to, FLIGHTS.region, false) ?? WELL) < WELL);
    const own = small.filter(({ country, people }) => country === home.country && people <= SMALL.home);
    const from = kind === "region" ? (own.length ? own : small.filter((to) => to.people <= SMALL.abroad && distance(home, to) < 3000))
      : kind === "business" ? near.filter((to) => to.travellers >= 4 && distance(home, to) < 4000)
      : near.filter((to) => to.country !== home.country && !flown.has(to.id) && distance(home, to) > FAR);
    const roll = chance(state.seed ^ seedOf(kind), state.month, 50 + at);
    for (let turn = 0; turn < Math.min(6, from.length); turn += 1) {
      const to = from[(Math.floor(roll * from.length) + turn * 7) % from.length]!;
      const best = bestThere(home, state, to, FLIGHTS[kind], kind === "business");
      if (best === null || best < -MOST_LOSS) continue;
      const sum = Math.max(LEAST, Math.min(0, best) * -1 + LEAVES[kind]) * Math.sqrt(sizeThen(state));
      return [{ kind, place: to.id, flights: FLIGHTS[kind], sum: Math.round(sum * 100) / 100, until: state.month + OFFER_MONTHS }];
    }
    return [];
  });
}

const fine = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export const soundOffer = (value: unknown): value is Offered => {
  const each = value as Partial<Offered> | null;
  return !!each && (CONTRACT_KINDS as readonly unknown[]).includes(each.kind) && !!placeOf(each.place ?? "") && fine(each.flights) && fine(each.sum) && fine(each.until);
};
export const soundSigned = (value: unknown): value is Signed => soundOffer(value) && fine((value as Partial<Signed>).since) && fine((value as Partial<Signed>).missed);
