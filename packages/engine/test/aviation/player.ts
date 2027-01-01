import { DESK, fightOf, baseCost, BASE_ROUTES, openBase, routeTo, startOf, prospects, buy, develop, order, answer, begin, drop, openMore, marketNow, part, resultOf, busy, countOf, forecast, most, pass, plan, rent, barred, yearOf, sizeOf, worth, progress, type State } from "../../src/aviation/airline/game.ts";
import { newModelCost } from "../../src/aviation/airline/variety.ts";
import { HOURS, fly, hoursOf, marketIn, marketOf } from "../../src/aviation/airline/economy.ts";
import { modelOf, soldIn, soldNow, type Model } from "../../src/aviation/airline/market.ts";
import { TODAY, yearNow } from "../../src/aviation/airline/years.ts";
import { fuelIn } from "../../src/aviation/airline/times.ts";
import { PLACES, mayFly, type Place } from "../../src/aviation/airline/places.ts";
import { LOW, PEACE } from "../../src/aviation/airline/rivals.ts";
import { leaseOf, orderPrice, lineNow, buildsNow, placesOf } from "../../src/aviation/airline/makers.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";
import type { Design } from "../../src/aviation/design/types.ts";
import { has, buildLock } from "../../src/aviation/airline/progress.ts";
import { study } from "../../src/aviation/airline/makers.ts";
import { growCost, growFactory, buildFactory, pieceCost } from "../../src/aviation/airline/factory.ts";
import { drawPlane } from "../../src/aviation/airline/planner.ts";
import { PIECES, type Piece } from "../../src/aviation/design/pieces.ts";
import { openGoal } from "../../src/aviation/airline/goals.ts";
import { mayBase } from "../../src/aviation/airline/world.ts";
import type { Choice, Founding } from "../../src/aviation/airline/founding.ts";

// Two computer players. The sensible one compares routes and keeps money back; the
// careless one opens what it fancies.

interface Idea { from: Place; to: Place; model: string; flights: number; price: number; gain: number }

/** The airline as it would be in ordinary times: nobody sensible plans by a boom. */
const usual = (state: State): State => ({ ...state, strike: 0, contract: 0, sponsor: 0, events: state.events.filter(({ kind }) => kind === "train") });

/** The aircraft worth looking at from a city: the best on some route in ordinary times. */
const liked = new Map<string, readonly Model[]>();
export function keen(home: Place, year = TODAY): readonly Model[] {
  const sold = soldIn(year);
  const key = `${home.id} ${Math.min(year, TODAY)} ${sold[0]!.id} ${sold.length}`;
  const had = liked.get(key);
  if (had) return had;
  const wins = new Map<Model, number>();
  for (const to of PLACES) {
    if (to.id === home.id || !mayFly(home.country, to.country)) continue;
    const market = marketIn(home, to, year);
    const ranked = sold.filter(({ id }) => !barred(home, to, id)).map((model) => {
      const full = Math.floor(HOURS / hoursOf(model, market.distance));
      return { model, gain: Math.max(...[2, 7, full].filter((flights) => flights > 0 && flights <= full).map((flights) => fly(home, to, market, { model, flights, price: 1 }, 1, { fuel: fuelIn(year), crew: 1 }).profit / 1e6 - (model.lease * flights) / full)) };
    }).sort((one, two) => two.gain - one.gain);
    if (ranked[0]) wins.set(ranked[0].model, (wins.get(ranked[0].model) ?? 0) + 1);
  }
  const best = [...wins].sort((one, two) => two[1] - one[1]).slice(0, 9).map(([model]) => model);
  liked.set(key, best);
  return best;
}

/** The best use of one more aircraft of each model, or of the free hours of one. */
function ideas(home: Place, state: State, from: Place = home): Idea[] {
  const models = [...keen(from, yearNow(state)), ...state.lines.map(({ model }) => modelOf(model))];
  const out: Idea[] = [];
  // A model it doesn't fly yet needs pilots and parts of its own: the shop says so.
  const fresh = new Map(models.map(({ id }) => [id, newModelCost(state, id)]));
  for (const to of PLACES) {
    if (to.id === home.id || to === from || routeTo(home, state, to, from) || !mayFly(home.country, to.country)) continue;
    const market = marketNow(home, usual(state), to, from);
    for (const model of models) {
      if (barred(home, to, model.id, from)) continue;
      const hours = hoursOf(model, market.distance);
      const free = Math.max(0, HOURS * countOf(state, model.id) - busy(home, state, model.id));
      const spare = Math.floor(free / hours);
      for (const flights of new Set([2, 4, 7, 14, 21, 28, Math.floor(HOURS / hours)])) {
        if (flights < 1 || flights * hours > HOURS) continue;
        for (const price of [0.8, 1, 1.25]) {
          const made = fly(from, to, market, { model, flights, price }, 1, { fuel: fuelIn(yearNow(state)), crew: state.wages }).profit / 1e6;
          // Free hours cost nothing more; new ones their share of the rent and office.
          const share = flights <= spare ? 0 : (leaseOf(state, model.id) + 0.045) * Math.max(0.5, (flights * hours) / HOURS) + fresh.get(model.id)!;
          out.push({ from, to, model: model.id, flights, price, gain: made - DESK - share });
        }
      }
    }
  }
  return out;
}

export interface Played { state: State; years: number[]; low: number; kept: boolean }

/** Looks after what it has: the best price against a rival, and no lost causes. */
function tend(home: Place, state: State): State {
  let next = state;
  for (const route of state.routes) {
    if (!route.foe && !state.events.some(({ place }) => place === route.to) && state.month % 6) continue;
    const by = (price: number): number => resultOf(home, next, { ...route, price }).profit;
    const best = [0.75, 0.85, 1, 1.15, 1.3].filter((price) => !route.foe?.deal || price > LOW).sort((one, two) => by(two) - by(one))[0]!;
    // A rival is driven away when the quiet year after it is worth the fight.
    const fight = route.foe?.deal ? null : fightOf(home, usual(next), route);
    const price = fight && fight.cost < fight.gain * PEACE && state.cash > 5 + fight.cost * 2 ? LOW : best;
    next = { ...next, routes: next.routes.map((each) => (each.to === route.to && each.from === route.from ? { ...each, price } : each)) };
    const plain = resultOf(home, usual(next), { ...route, price: 1 }).profit / 1e6;
    const rent = (leaseOf(state, route.model) * route.flights * hoursOf(modelOf(route.model), marketOf(startOf(home, route), PLACES.find(({ id }) => id === route.to)!).distance)) / HOURS;
    if (state.month - route.opened > 6 && plain < rent * 0.8 && !route.foe) next = drop(next, route.to, route.from);
  }
  for (const { model } of next.fleet) next = part(home, next, model, "return").state ?? next;
  return next;
}

/** Short of money and losing more, or in a year that must end in profit: stop the worst routes, give their aircraft back. */
function save(founding: Founding, home: Place, state: State, careful: boolean): State {
  let next = state;
  for (let cut = 0; cut < 4; cut += 1) {
    const { profit } = forecast(founding, home, next);
    if (!careful && (profit >= 0 || next.cash > -profit * 7)) break;
    const worst = next.routes.map((route) => {
      const { lease } = modelOf(route.model);
      const hours = route.flights * hoursOf(modelOf(route.model), marketOf(startOf(home, route), PLACES.find(({ id }) => id === route.to)!).distance);
      return { route, net: resultOf(home, next, route, 1).profit / 1e6 - (lease * hours) / HOURS };
    }).sort((one, two) => one.net - two.net)[0];
    if (!worst || worst.net > 0) break;
    next = drop(next, worst.route.to, worst.route.from);
    next = part(home, next, worst.route.model, "return").state ?? next;
  }
  return next;
}

/** What a rich airline does besides flying. */
export type Way = "none" | "early" | "maker";
const drawings = new Map<string, Design>();
/** An aircraft in place of what the airline flies most. */
function drawing(state: State): Design {
  const top = [...state.fleet].sort((one, two) => (two.owned + two.rented) * modelOf(two.model).price - (one.owned + one.rented) * modelOf(one.model).price)[0]!.model;
  const { seats, range, runway } = modelOf(top);
  const now = yearNow(state);
  const key = `${top} ${now}`;
  const made = drawings.get(key) ?? suggest({ year: now, kind: "any", passengers: seats, distance: Math.round(range / 100) * 100, airport: runway > 2300 ? "large" : "most", comfort: "standard" }, "thrifty").design;
  drawings.set(key, made);
  return made;
}
/** Its first is a small one, as for every new company; then what it flies most. Parts of its own as money allows. */
function nextOf(state: State, keep: number): Design {
  const small = drawPlane({ size: "small", seats: 100, distance: 2500, shape: "classic", comfort: "standard" }, yearNow(state))!;
  const design = state.lines.length ? drawing(state) : { ...small, name: "First 100" };
  let left = state.cash - keep * 2;
  const parts: { [piece in Piece]?: "own" } = {};
  for (const piece of PIECES) { const cost = state.factory?.own.includes(piece) ? 0 : pieceCost(state, piece); if (left > cost) { parts[piece] = "own"; left -= cost; } }
  return { ...design, parts };
}

const buildFactoryWith = (home: Place, state: State): State => { const next = buildFactory(state, home.country, true, "Testwing"); return typeof next === "string" ? state : next; };
function invest(founding: Founding, home: Place, state: State, way: Way): State {
  if (!has(state, way === "early" ? "order" : "company")) return state;
  const keep = 25 + 8 * Math.max(0, -forecast(founding, home, state).profit);
  if (way === "early") {
    // One more of what it rents most, in place of a rented one later.
    const top = [...state.fleet].sort((one, two) => two.rented - one.rented)[0];
    if (!top || top.rented < 3 || state.orders.length) return state;
    const count = [6, 3].find((each) => each <= top.rented && state.cash - orderPrice(state, top.model, each) * each > keep);
    return count ? order(state, top.model, count).state ?? state : state;
  }
  const own = state.lines[0]?.model;
  if (own) {
    // Its own aircraft takes the place of others where it earns more.
    for (const route of state.routes) {
      if (route.model === own || barred(home, PLACES.find(({ id }) => id === route.to)!, own, startOf(home, route))) continue;
      const flights = Math.max(1, Math.round((route.flights * modelOf(route.model).seats) / modelOf(own).seats));
      const got = rent(drop(state, route.to, route.from), own).state;
      const made = got && plan(home, got, { to: route.to, from: route.from, model: own, flights, price: route.price }).state;
      if (!made) continue;
      const next = part(home, { ...made, routes: made.routes.map((each) => (each.to === route.to && each.from === route.from ? { ...route, model: own, flights } : each)) }, route.model, "return").state;
      if (next && forecast(founding, home, next).profit > forecast(founding, home, state).profit + 0.05) return next;
    }
  }
  // Others wait for its aircraft: a bigger factory.
  const wide = growCost(state, home.country);
  if (wide !== null && state.lines.length && !state.factory!.bigger && state.cash > keep + wide * 2 && state.lines.reduce((sum, line) => sum + lineNow(state, line, home.country).wanted * placesOf(line.model), 0) > buildsNow(state)) { const next = growFactory(state, home.country); if (typeof next !== "string") return next; }
  if (way === "maker" && !state.factory && state.fleet.length) return buildFactoryWith(home, state);
  if (way === "maker" && !state.project && state.lines.length < 2 && state.fleet.length) for (const some of [40, 20, 10, 5, 2]) {
    const design = nextOf(state, keep);
    const made = study(design, home.country, yearNow(state));
    if (typeof made === "string" || buildLock(state, made)) break;
    const next = develop(home, state, design, some).state;
    // All of it, a setback too, from the bank and half of what it earns now.
    const earns = state.history.slice(-12).reduce((sum, { profit }) => sum + profit, 0) / 24;
    if (next && next.cash - (next.project!.monthly - earns) * (next.project!.until - next.month + 6) > keep) return next;
  }
  return state;
}

/** Works towards the goal it chose, where money alone can do it: buys what it rents most. */
function reach(home: Place, state: State): State {
  const top = openGoal(state)?.kind === "bought" ? [...state.fleet].filter(({ rented }) => rented).sort((one, two) => two.rented - one.rented)[0] : undefined;
  if (!top || state.cash < modelOf(top.model).price + 40) return state;
  const bought = buy(state, top.model).state;
  return (bought && part(home, bought, top.model, "return").state) ?? state;
}

/** The best second base of the ten largest cities it may have. */
const seconds = new Map<string, Place | null>();
export function secondFor(home: Place, year = TODAY): Place | null {
  const key = `${home.id} ${Math.min(year, TODAY)}`;
  const had = seconds.get(key);
  if (had !== undefined) return had;
  const best = PLACES.filter((at) => at.id !== home.id && mayBase(home.country, at.country, year)).sort((one, two) => two.travellers - one.travellers || two.people - one.people).slice(0, 10)
    .map((at) => ({ at, gain: prospects(at, year) })).sort((one, two) => two.gain - one.gain)[0]?.at ?? null;
  seconds.set(key, best);
  return best;
}

export function sensible(choice: Choice, years: number, seed?: number, way: Way = "none", base = true): Played {
  const { founding, home, state: first } = begin(choice, seed)!;
  let state = first;
  let low = state.cash;
  for (let month = 0; month < years * 12 && !state.closed; month += 1) {
    const aim = openGoal(state);
    const owed = [...founding.pledges, ...(aim ? [aim] : [])].filter((pledge) => { const { now, of } = progress(home, state, pledge); return (pledge.kind === "homeCities" || pledge.kind === "abroad") && now < of; });
    const countries = new Set(state.routes.map(({ to }) => PLACES.find(({ id }) => id === to)!.country));
    const wanted = (to: Place): boolean => owed.some(({ kind }) => (kind === "homeCities" ? to.country === home.country : to.country !== home.country && !countries.has(to.country)));
    // Good offers are taken when there is money to spare; a used aircraft only when there is plenty.
    if (state.ask) state = answer(state, state.ask.kind !== "fuel" && (state.ask.kind === "pay" || state.cash > (state.ask.kind === "used" ? state.ask.sum * 2 + 20 : 15))).state ?? answer(state, false).state!;
    if (month % 3 === 2) state = tend(home, state);
    state = reach(home, state);
    // In a year that must end in profit, nothing new until the profit is safe.
    const year = Math.floor(month / 12) + 1;
    const careful = founding.pledges.some((pledge) => pledge.kind === "profit" && pledge.year === year) && yearOf(state, year) < 12;
    state = save(founding, home, state, careful);
    // A few new things a month, and half a year's rent always kept back.
    for (let round = 0; round < (careful ? 0 : 3); round += 1) {
      const from = state.base ? PLACES.find(({ id }) => id === state.base)! : null;
      const all = [...ideas(home, state), ...(from ? ideas(home, state, from) : [])].map((idea) => ({ ...idea, score: idea.gain / Math.max(0.4, idea.flights * hoursOf(modelOf(idea.model), marketOf(idea.from, idea.to).distance) / HOURS) + (wanted(idea.to) ? 0.5 : 0) }));
      const burn = Math.max(0, -forecast(founding, home, state).profit);
      const pays = ({ model, flights, to, from }: Idea): boolean => flights <= most(home, state, to, model, from) || state.cash >= leaseOf(state, model) * 9 + burn * 8 + 1.5;
      const best = all.filter(pays).filter(({ gain, to, model }) => gain > (wanted(to) ? -0.5 - newModelCost(state, model) : 0.06)).sort((one, two) => two.score - one.score)[0];
      if (!best) break;
      let next = state;
      if (best.flights > most(home, state, best.to, best.model, best.from)) {
        const got = rent(state, best.model);
        if (!got.state) break;
        next = got.state;
      }
      const made = plan(home, next, { to: best.to.id, ...(best.from === home ? {} : { from: best.from.id }), model: best.model, flights: best.flights, price: best.price });
      if (!made.state) break;
      state = made.state;
    }
    if (base && !owed.length && !careful && !state.base && has(state, "base") && state.routes.length >= BASE_ROUTES + 3 && month >= 12 && state.cash > baseCost(state) * 4) {
      const at = secondFor(home, yearNow(state));
      if (at) state = openBase(home, state, at.id).state ?? state;
    }
    state = openMore(home, state);
    state = invest(founding, home, state, way);
    state = pass(founding, home, state);
    low = Math.min(low, state.cash);
  }
  const at = Array.from({ length: years }, (_, year) => yearOf(state, year + 1));
  return { state, years: at, low, kept: !Object.values(state.judged).includes(false) };
}

export function careless(choice: Choice, years: number, seed: number): Played {
  const { founding, home, state: first } = begin(choice, seed)!;
  let state = first;
  let low = state.cash;
  let roll = seed;
  const random = (): number => { roll = (roll * 1103515245 + 12345) % 2147483648; return roll / 2147483648; };
  for (let month = 0; month < years * 12 && !state.closed; month += 1) {
    const sold = soldNow(state);
    const model = sold[Math.floor(random() * sold.length)]!;
    const to = PLACES[Math.floor(random() * PLACES.length)]!;
    if (to.id !== home.id && !barred(home, to, model.id) && !state.routes.some((route) => route.to === to.id)) {
      const got = countOf(state, model.id) ? { state } : rent(state, model.id);
      if (got.state) {
        const can = most(home, got.state, to, model.id);
        const made = can ? plan(home, got.state, { to: to.id, model: model.id, flights: Math.max(1, Math.ceil(can * random())), price: 0.6 + random() * 0.9 }) : null;
        if (made?.state) state = made.state;
      }
    }
    if (state.ask) state = answer(state, false).state!;
    state = pass(founding, home, state);
    low = Math.min(low, state.cash);
  }
  return { state, years: Array.from({ length: years }, (_, year) => yearOf(state, year + 1)), low, kept: false };
}
export { sizeOf, worth };
