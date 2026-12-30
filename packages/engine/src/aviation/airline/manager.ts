import { cabinIn, couldHave, withCabin } from "./cabins.js";
import { HOURS, hoursOf, marketOf } from "./economy.js";
import { CHARTER_HOURS, FEWEST_FLIGHTS } from "./events.js";
import { NO_WORK, ageOf, answer, barred, busy, countOf, drop, ordinary, part, rent, resultOf, staffEach, startOf, type Fleet, type Manager, type Route, type State } from "./game.js";
import { leaseOf } from "./makers.js";
import { DEPOSIT, modelOf, soldNow } from "./market.js";
import { placeOf, type Place } from "./places.js";
import { LOW } from "./rivals.js";
import { yearNow } from "./years.js";

// The route manager. Each month it looks at a third of the routes and at one kind of
// aircraft. It sets flights and tickets, rents and gives back aircraft, and puts better ones
// in the place of old ones. It does what a careful player would, opens and closes no
// routes, buys nothing, and leaves fights with rivals to the player.

const TURN = 3;
const TICKETS = [0.85, 0.95, 1, 1.1, 1.2, 1.3, 1.45];
/** A change must bring this much a month, millions, and pay for its deposits within a year. */
const WORTH = 0.03;
const PAID_IN = 12;
/** Other aircraft must bring more: changing them is much work. */
const WORTH_SWAP = 0.1;
/** Months of all the rent that must stay in the bank. */
const RESERVE = 3;
/** An aircraft of the airline's own is sold only when it is this old and has nothing to do. */
const OLD = 10;
const LONGEST = 40;

/** A route under a fight, a young one, and one the player keeps are none of its business. */
const leaves = (state: State, { mine, foe, price, opened }: Route): boolean => mine === true || (foe !== undefined && (price <= LOW || foe.weary > 0)) || state.month - opened < TURN;

/** What the aircraft cost a month: rent, and people in the office. */
const keeping = (state: State, each: number): number => state.fleet.reduce((sum, { model, owned, rented }) => sum + rented * leaseOf(state, model) + (owned + rented) * each, 0);
const hoursFor = (home: Place, { to, from, flights }: Route, id: string): number => flights * hoursOf(modelOf(id), marketOf(startOf(home, { from }), placeOf(to)!).distance);
const rentAll = (state: State): number => state.fleet.reduce((sum, { model, rented }) => sum + rented * leaseOf(state, model), 0);

/** Gives back rented aircraft of a model with nothing to do, and sells old ones. */
function spare(home: Place, given: State, id: string): { state: State; returned: number; sold: number } {
  let state = given;
  let [returned, sold] = [0, 0];
  for (;;) {
    const had = state.fleet.find(({ model }) => model === id);
    const how = had?.rented ? "return" : had?.owned && ageOf(state, id) >= OLD ? "sell" : null;
    const next = how && part(home, state, id, how).state;
    if (!next) return { state, returned, sold };
    state = next;
    if (how === "sell") sold += 1; else returned += 1;
  }
}
/** Rents as many as the model's flights need. */
function enough(home: Place, state: State, id: string): { state: State; rented: number } | null {
  const lacks = Math.max(0, Math.ceil(busy(home, state, id) / HOURS - countOf(state, id) - 1e-6));
  if (!lacks) return { state, rented: 0 };
  const next = rent(state, id, lacks).state;
  return next && next.cash >= RESERVE * rentAll(next) ? { state: next, rented: lacks } : null;
}

const same = (one: Route, two: Route): boolean => one.to === two.to && one.from === two.from;
const profitOf = (home: Place, state: State, route: Route): number => resultOf(home, { ...state, routes: state.routes.map((each) => (same(each, route) ? route : each)) }, route, 1).profit / 1e6;

type Step = { state: State; rented: number; returned: number; sold: number };
/** The airline with some routes flown another way, and the aircraft that takes. */
function become(home: Place, state: State, routes: readonly Route[], models: readonly string[]): Step | null {
  let next: State = { ...state, routes: state.routes.map((each) => routes.find((route) => same(route, each)) ?? each) };
  let [rented, returned, sold] = [0, 0, 0];
  for (const id of models) {
    const got = enough(home, next, id);
    if (!got) return null;
    const left = spare(home, got.state, id);
    next = left.state;
    rented += got.rented; returned += left.returned; sold += left.sold;
  }
  return { state: next, rented, returned, sold };
}

/** The best flights and ticket for one route with the aircraft there are, or some more of them. */
function tend(home: Place, state: State, usual: State, route: Route): Step | null {
  const from = startOf(home, route);
  const to = placeOf(route.to)!;
  const each = staffEach(state);
  const least = state.events.some(({ kind, place }) => kind === "support" && place === route.to) ? Math.min(route.flights, FEWEST_FLIGHTS) : 1;
  const today = profitOf(home, usual, route);
  const costs = keeping(state, each);
  const without = drop(state, route.to, route.from);
  let best: { route: Route; gain: number } | null = null;
  for (const { model, owned, rented } of state.fleet) {
    if (barred(home, to, model, from)) continue;
    const hours = hoursFor(home, { ...route, flights: 1 }, model);
    const taken = busy(home, without, model);
    const near = Math.max(least, Math.round((route.flights * modelOf(route.model).seats) / modelOf(model).seats));
    // How many aircraft of the two kinds it would take.
    const needs = (id: string, had: Fleet | undefined, more: number): number => {
      const count = Math.ceil((busy(home, without, id) + more) / HOURS - 1e-6);
      return Math.max(count, had?.owned ?? 0) * each + Math.max(0, count - (had?.owned ?? 0)) * leaseOf(state, id);
    };
    const old = state.fleet.find((had) => had.model === route.model);
    const rest = state.fleet.reduce((sum, had) => (had.model === model || had.model === route.model ? sum : sum + had.rented * leaseOf(state, had.model) + (had.owned + had.rented) * each), 0);
    const gainOf = (flights: number, price: number): number => profitOf(home, usual, { ...route, model, flights, price }) - today
      - (rest + needs(model, { model, owned, rented }, flights * hours) + (model === route.model ? 0 : needs(route.model, old, 0)) - costs);
    const free = Math.floor((HOURS * (owned + rented) - taken) / hours + 1e-6);
    const tries = new Set([near, Math.round(near * 0.7), Math.round(near * 0.85), near - 1, near + 1, Math.round(near * 1.2), Math.round(near * 1.5), 7, free].filter((flights) => flights >= least && flights <= Math.max(LONGEST, near)));
    for (const flights of tries) for (const price of TICKETS) {
      if (Math.abs(price - route.price) > 0.31) continue;
      const gain = gainOf(flights, price);
      if (gain > (best?.gain ?? WORTH)) best = { route: { ...route, model, flights, price }, gain };
    }
  }
  if (!best) return null;
  const step = become(home, state, [best.route], [...new Set([best.route.model, route.model])]);
  return step && state.cash - step.state.cash <= best.gain * PAID_IN ? step : null;
}

/** Puts a better aircraft in the place of one kind, on all of its routes at once. */
function swap(home: Place, state: State, usual: State, had: Fleet): Step | null {
  if (had.owned && ageOf(state, had.model) < OLD) return null;
  if (state.events.some(({ kind, model }) => kind === "charter" && model === had.model) || busy(home, state, had.model) <= CHARTER_HOURS) return null;
  const routes = state.routes.filter(({ model }) => model === had.model);
  if (!routes.length || routes.some((route) => leaves(state, route))) return null;
  const each = staffEach(state);
  const cabin = cabinIn(had.model);
  const today = routes.reduce((sum, route) => sum + profitOf(home, usual, route), 0) - (had.rented * leaseOf(state, had.model) + (had.owned + had.rented) * each);
  let best: { routes: Route[]; model: string; gain: number } | null = null;
  for (const { id } of [...soldNow(state), ...state.lines.map(({ model }) => ({ id: model }))]) {
    const model = withCabin(id, cabin);
    if (model === had.model || !couldHave(cabin, yearNow(state)) || routes.some((route) => barred(home, placeOf(route.to)!, model, startOf(home, route)))) continue;
    const seats = modelOf(had.model).seats / modelOf(model).seats;
    if (seats > 1.6 || seats < 0.6) continue;
    const next = routes.map((route) => ({ ...route, model, flights: Math.max(1, Math.round(route.flights * seats)) }));
    const there = state.fleet.find((other) => other.model === model);
    const more = Math.max(0, Math.ceil((busy(home, state, model) + next.reduce((sum, route) => sum + hoursFor(home, route, model), 0)) / HOURS - 1e-6) - (there ? there.owned + there.rented : 0));
    const lease = leaseOf(state, model);
    const gain = next.reduce((sum, route) => sum + profitOf(home, usual, route), 0) - more * (lease + each) - today;
    if (gain > (best?.gain ?? WORTH_SWAP) && more * lease * DEPOSIT <= gain * PAID_IN) best = { routes: next, model, gain };
  }
  return best && become(home, state, best.routes, [best.model, had.model]);
}

/** A month of the manager's work, before the month itself is flown. */
export function manage(home: Place, given: State): State {
  if (!given.manager || given.closed || given.ask) return given;
  let state = given;
  const { shares } = given.manager;
  let work: Manager = given.month % 12 === 0 ? { ...NO_WORK, ...(shares ? { shares } : {}) } : given.manager;
  const did = (step: Step | null, routes: number): void => {
    if (!step) return;
    state = step.state;
    work = { ...work, changed: work.changed + routes, rented: work.rented + step.rented, returned: work.returned + step.returned, sold: work.sold + step.sold };
  };
  const kind = state.fleet[state.month % Math.max(1, state.fleet.length)];
  if (kind) did(swap(home, state, ordinary(state), kind), state.routes.filter(({ model }) => model === kind.model).length);
  given.routes.forEach((each, at) => {
    if (at % TURN !== given.month % TURN) return;
    const route = state.routes.find((now) => same(now, each))!;
    if (!leaves(state, route)) did(tend(home, state, ordinary(state), route), 1);
  });
  return { ...state, manager: work };
}

/** Answers a rival that offers to share a route, if the player left that to the manager. A
 *  fight and a route of the player's own are still the player's. */
export function reply(state: State): State {
  const { ask, manager } = state;
  if (!manager?.shares || ask?.kind !== "share") return state;
  const route = state.routes.find(({ to, from }) => to === ask.place && from === ask.from);
  if (!route || route.mine || (route.foe?.weary ?? 0) > 0) return state;
  const next = answer(state, manager.shares === "yes").state;
  return next ? { ...next, manager: { ...manager, answered: (manager.answered ?? 0) + 1 } } : state;
}
