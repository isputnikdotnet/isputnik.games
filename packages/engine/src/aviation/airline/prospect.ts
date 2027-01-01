/** What a route could bring before it is opened: the plan that earns the most there, with an aircraft the
 *  airline has, or with one it would have to rent for it. */
import { BUSINESS_SEATS } from "./contracts.js";
import { HOURS, WEEKS, hoursOf, knownAt, type Market } from "./economy.js";
import { barred, marketNow, most, resultOf, routeTo } from "./game.js";
import type { State } from "./game.js";
import { leaseOf } from "./makers.js";
import { modelOf, soldNow } from "./market.js";
import type { Place } from "./places.js";
import { TEMPTING, rivalsNow } from "./rivals.js";

export interface Need { /** Return flights a week, at least. */ flights?: number; /** Seats for companies are asked for. */ business?: boolean; /** Only with this model. */ model?: string }
export interface Prospect { model: string; flights: number; price: number;
  /** How many aircraft must be rented for it first; 0 when one the airline has can fly it. */
  rents: number;
  /** Millions a month after aircraft rent: once people know the route, and in the first month. */
  profit: number; first: number;
  /** What the first months bring less than the later ones, all together. */
  early: number;
  /** Passengers a month both ways, the part of the seats they fill, and their part of all who want to fly there. */
  passengers: number; load: number; share: number;
  market: Market;
  /** Airlines that may come to so good a route later. */
  others: string[] }

const TICKETS = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4];
/** More flights than that are not looked at, except when a contract asks for them. */
const OFTEN = 21;
const KNOWN_MONTHS = 6;

export function prospectOf(home: Place, state: State, to: Place, from: Place = home, { flights: least = 1, business = false, model: only }: Need = {}): Prospect | null {
  const now = routeTo(home, state, to, from);
  const second = from === home ? {} : { from: from.id };
  const fits = (id: string): boolean => (!only || id === only) && !barred(home, to, id, from) && (!business || modelOf(id).business >= BUSINESS_SEATS);
  const best = (id: string, limit: number, rents: number): Prospect | null => {
    const each = hoursOf(modelOf(id), marketNow(home, state, to, from).distance);
    const had = state.fleet.find(({ model }) => model === id);
    const hired = had ? had.rented / Math.max(1, had.rented + had.owned) : 0;
    // An aircraft rented for this route alone is paid for whole; one of the airline's for its time.
    const rentFor = (flights: number): number => leaseOf(state, id) * (rents || (hired * flights * each) / HOURS);
    let found: { flights: number; price: number; profit: number } | null = null;
    for (let flights = least; flights <= Math.min(limit, Math.max(least, OFTEN)); flights += 1) {
      for (const price of TICKETS) {
        const profit = resultOf(home, state, { to: to.id, ...second, model: id, flights, price, opened: state.month }, 1).profit / 1e6 - rentFor(flights);
        if (!found || profit > found.profit) found = { flights, price, profit };
      }
    }
    if (!found) return null;
    const { flights, price, profit } = found;
    const at = (known: number) => resultOf(home, state, { to: to.id, ...second, model: id, flights, price, opened: state.month }, known);
    const rent = rentFor(flights);
    const full = at(1);
    const month = Array.from({ length: KNOWN_MONTHS }, (_, age) => at(knownAt(age)).profit / 1e6 - rent);
    const market = marketNow(home, state, to, from, price);
    const later = full.profit > TEMPTING && !now?.foe ? rivalsNow(home.country, state.gone, state.month, state.began).map(({ name }) => name) : [];
    return { model: id, flights, price, rents, profit, first: month[0]!, early: month.reduce((sum, each) => sum + profit - each, 0),
      passengers: full.passengers, load: full.load, share: Math.min(1, full.passengers / (2 * WEEKS) / market.people), market, others: later };
  };
  const pick = (all: (Prospect | null)[]): Prospect | null => all.reduce((top, each) => (each && (!top || each.profit > top.profit) ? each : top), null);
  const own = pick(state.fleet.filter(({ model }) => fits(model)).map(({ model }) => best(model, most(home, state, to, model, from), 0)));
  if (own || only) return own;
  const far = marketNow(home, state, to, from).distance;
  return pick(soldNow(state).filter(({ id }) => fits(id)).map((model) => {
    const week = Math.floor(HOURS / hoursOf(model, far) + 1e-6);
    const rents = week ? Math.ceil(least / week) : 0;
    return rents ? best(model.id, week * rents, rents) : null;
  }));
}
