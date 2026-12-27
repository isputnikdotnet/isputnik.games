import { begin, busy, countOf, forecast, most, pass, plan, rent, barred, yearOf, sizeOf, worth, progress, type State } from "../src/airline/game.ts";
import { HOURS, fly, hoursOf, marketOf } from "../src/airline/economy.ts";
import { MODELS, modelOf } from "../src/airline/market.ts";
import { PLACES, mayFly, type Place } from "../src/airline/places.ts";
import type { Choice } from "../src/airline/founding.ts";

// Two computer players. The sensible one compares routes and keeps money back; the
// careless one opens what it fancies.

interface Idea { to: Place; model: string; flights: number; price: number; gain: number }

/** The best use of one more aircraft of each model, or of the free hours of one. */
function ideas(home: Place, state: State, only: (to: Place) => boolean): Idea[] {
  const out: Idea[] = [];
  const flown = new Set(state.routes.map(({ to }) => to));
  for (const to of PLACES) {
    if (to.id === home.id || flown.has(to.id) || !mayFly(home.country, to.country) || !only(to)) continue;
    const market = marketOf(home, to);
    for (const model of MODELS) {
      if (barred(home, to, model.id)) continue;
      const hours = hoursOf(model, market.distance);
      const free = Math.max(0, HOURS * countOf(state, model.id) - busy(home, state, model.id));
      const spare = Math.floor(free / hours);
      for (const flights of new Set([2, 4, 7, 14, 21, 28, Math.floor(HOURS / hours)])) {
        if (flights < 1 || flights * hours > HOURS) continue;
        for (const price of [0.85, 1, 1.15]) {
          const made = fly(home, to, market, { model, flights, price }).profit / 1e6;
          // Free hours cost nothing more; new ones their share of the rent and office.
          const share = flights <= spare ? 0 : (model.lease + 0.045) * Math.max(0.5, (flights * hours) / HOURS);
          out.push({ to, model: model.id, flights, price, gain: made - 0.012 - share });
        }
      }
    }
  }
  return out;
}

export interface Played { state: State; years: number[]; low: number; kept: boolean }

export function sensible(choice: Choice, years: number): Played {
  const { founding, home, state: first } = begin(choice)!;
  let state = first;
  let low = state.cash;
  for (let month = 0; month < years * 12 && !state.closed; month += 1) {
    const owed = founding.pledges.filter((pledge) => { const { now, of } = progress(home, state, pledge); return (pledge.kind === "homeCities" || pledge.kind === "abroad") && now < of; });
    const countries = new Set(state.routes.map(({ to }) => PLACES.find(({ id }) => id === to)!.country));
    const wanted = (to: Place): boolean => owed.some(({ kind }) => (kind === "homeCities" ? to.country === home.country : to.country !== home.country && !countries.has(to.country)));
    // A few new things a month, and half a year's rent always kept back.
    for (let round = 0; round < 3; round += 1) {
      const all = ideas(home, state, () => true).map((idea) => ({ ...idea, score: idea.gain / Math.max(0.4, idea.flights * hoursOf(modelOf(idea.model), marketOf(home, idea.to).distance) / HOURS) + (wanted(idea.to) ? 0.5 : 0) }));
      const burn = Math.max(0, -forecast(founding, home, state).profit);
      const pays = ({ model, flights, to }: Idea): boolean => flights <= most(home, state, to, model) || state.cash >= modelOf(model).lease * 9 + burn * 8 + 1.5;
      const best = all.filter(pays).filter(({ gain, to }) => gain > (wanted(to) ? -0.5 : 0.02)).sort((one, two) => two.score - one.score)[0];
      if (!best) break;
      let next = state;
      if (best.flights > most(home, state, best.to, best.model)) {
        const got = rent(state, best.model);
        if (!got.state) break;
        next = got.state;
      }
      const made = plan(home, next, { to: best.to.id, model: best.model, flights: best.flights, price: best.price });
      if (!made.state) break;
      state = made.state;
    }
    state = pass(founding, home, state);
    low = Math.min(low, state.cash);
  }
  const at = Array.from({ length: years }, (_, year) => yearOf(state, year + 1));
  return { state, years: at, low, kept: founding.pledges.filter(({ kind }) => kind !== "profit" && kind !== "fleet" && kind !== "homeBuilt").every((pledge) => { const { now, of } = progress(home, state, pledge); return now >= of; }) };
}

export function careless(choice: Choice, years: number, seed: number): Played {
  const { founding, home, state: first } = begin(choice)!;
  let state = first;
  let low = state.cash;
  let roll = seed;
  const random = (): number => { roll = (roll * 1103515245 + 12345) % 2147483648; return roll / 2147483648; };
  for (let month = 0; month < years * 12 && !state.closed; month += 1) {
    const model = MODELS[Math.floor(random() * MODELS.length)]!;
    const to = PLACES[Math.floor(random() * PLACES.length)]!;
    if (to.id !== home.id && !barred(home, to, model.id) && !state.routes.some((route) => route.to === to.id)) {
      const got = countOf(state, model.id) ? { state } : rent(state, model.id);
      if (got.state) {
        const can = most(home, got.state, to, model.id);
        const made = can ? plan(home, got.state, { to: to.id, model: model.id, flights: Math.max(1, Math.ceil(can * random())), price: 0.6 + random() * 0.9 }) : null;
        if (made?.state) state = made.state;
      }
    }
    state = pass(founding, home, state);
    low = Math.min(low, state.cash);
  }
  return { state, years: Array.from({ length: years }, (_, year) => yearOf(state, year + 1)), low, kept: false };
}
export { sizeOf, worth };
