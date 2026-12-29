import assert from "node:assert/strict";
import { test } from "vitest";
import { HOURS, fly, hoursOf, marketOf, whoFlies } from "../../src/aviation/airline/economy.ts";
import { barred, begin, buy, forecast, idleRent, lasts, order, pass, plan, rent, rentOf, resultOf, type State } from "../../src/aviation/airline/game.ts";
import { leaseOf } from "../../src/aviation/airline/makers.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { PLACES, placeOf } from "../../src/aviation/airline/places.ts";

const near = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-6, `${one} is not ${two}`);
const { founding, home, state: first } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] }, 5)!;

/** The best ticket for a week's flights, on every route worth flying. */
function bests(city: string): { best: number; who: string }[] {
  const from = placeOf(city)!;
  const model = modelOf("ax220");
  return PLACES.filter((to) => to !== from && !barred(from, to, model.id)).flatMap((to) => {
    const market = marketOf(from, to);
    const flights = Math.min(7, Math.floor(HOURS / hoursOf(model, market.distance)));
    const by = (price: number): number => fly(from, to, market, { model, flights, price }).profit;
    const best = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6].sort((one, two) => by(two) - by(one))[0]!;
    return by(best) > (model.lease * 1e6 * flights * hoursOf(model, market.distance)) / HOURS ? [{ best, who: whoFlies(market) }] : [];
  });
}

test("no one ticket price is best everywhere, and the words about the passengers help", () => {
  const all = ["hel", "waw", "nyc", "dxb"].flatMap(bests);
  const part = (is: (best: number) => boolean): number => all.filter(({ best }) => is(best)).length / all.length;
  assert.ok(all.length > 60, `${all.length}`);
  assert.ok(part((best) => best < 0.95) > 0.2 && part((best) => best > 1.05) > 0.2, JSON.stringify(all.map(({ best }) => best)));
  const mean = (who: string): number => { const of = all.filter((each) => each.who === who); return of.reduce((sum, { best }) => sum + best, 0) / of.length; };
  assert.ok(mean("savers") < 0.95 && mean("spenders") > mean("mixed") + 0.05 && mean("mixed") > mean("savers") + 0.05, `${mean("savers")} ${mean("mixed")} ${mean("spenders")}`);
});

const flown = (state: State): State => plan(home, state, { to: "bcn", model: "ax180", flights: 7, price: 1 }).state!;

test("what the routes show, less idle time and the office, is what the month brings", () => {
  const state = plan(home, flown(rent(first, "ax180", 2).state!), { to: "lhr", model: "ax180", flights: 10, price: 1 }).state!;
  const month = forecast(founding, home, state);
  const routes = state.routes.reduce((sum, route) => sum + resultOf(home, state, route).profit / 1e6 - rentOf(home, state, route), 0);
  assert.ok(idleRent(home, state) > 0);
  near(routes - idleRent(home, state) - month.office + month.aid - month.interest, month.profit);
});

test("an aircraft of your own costs a route no rent, and half of them half", () => {
  const rented = flown(rent({ ...first, cash: 500 }, "ax180").state!);
  const route = rented.routes[0]!;
  const both = buy(rented, "ax180").state!;
  near(rentOf(home, both, route), rentOf(home, rented, route) / 2);
  near(rentOf(home, flown(buy({ ...first, cash: 500 }, "ax180").state!), route), 0);
  assert.ok(rentOf(home, rented, route) < leaseOf(rented, "ax180"));
});

test("a warning comes before the money runs out, not at the start", () => {
  assert.equal(lasts(founding, home, first), null);
  assert.equal(lasts(founding, home, rent(first, "ax180").state!), null);
  let state = rent(rent(first, "pr296", 8).state!, "ax220", 4).state!;
  const months = lasts(founding, home, state)!;
  assert.ok(months > 1 && months <= 12, `${months}`);
  for (let month = 0; month < months; month += 1) { assert.ok(state.cash >= 0); state = pass(founding, home, state); }
  assert.ok(state.cash < 0);
});

test("an order that can't be paid is lost, which is no reason to warn", () => {
  const state = order({ ...first, cash: 60 }, "ax180", 6).state;
  if (state) assert.equal(lasts(founding, home, { ...state, loan: 0 }), null);
});
