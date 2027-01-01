import assert from "node:assert/strict";
import { test } from "vitest";
import { knownAt } from "../../src/aviation/airline/economy.ts";
import { CHARTER_HOURS, SCHOOL, type Ask } from "../../src/aviation/airline/events.ts";
import { answer, barred, begin, busy, forecast, hints, idleRent, pass, plan, rent, rentOf, resultOf, soundState, type State } from "../../src/aviation/airline/game.ts";
import { DEPOSIT, modelOf } from "../../src/aviation/airline/market.ts";
import { leaseOf } from "../../src/aviation/airline/makers.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { COUNTRIES } from "../../src/aviation/airline/world.ts";

const { founding, home, state: first } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] }, 5)!;
const flown = plan(home, rent(first, "ax180", 2).state!, { to: "bcn", model: "ax180", flights: 7, price: 1 }).state!;
const asked = (ask: Ask): State => ({ ...flown, month: 2, ask });
const yes = (ask: Ask): State => answer(asked(ask), true).state!;

test("the first year brings offers, each once, and a city that pays", () => {
  for (const seed of [1, 2, 3, 4]) {
    let state: State = { ...flown, seed };
    const kinds: string[] = [];
    let invited = 0;
    for (let month = 0; month < 12; month += 1) {
      state = pass(founding, home, state);
      if (state.news.some((each) => each.kind === "support" && each.month === state.month)) invited += 1;
      if (state.ask) { kinds.push(state.ask.kind); state = answer(state, state.ask.kind === "pay").state!; }
    }
    const offers = kinds.filter((kind) => ["launch", "charter", "school", "used"].includes(kind));
    assert.ok(offers.length >= 3 && new Set(offers).size === offers.length, offers.join());
    assert.equal(offers[0], "launch");
    assert.ok(invited >= 1);
    for (let month = 0; month < 24; month += 1) { state = pass(founding, home, state); assert.ok(!state.ask || !offers.includes(state.ask.kind)); if (state.ask) state = answer(state, false).state!; }
  }
  assert.equal(pass(founding, home, pass(founding, home, first)).ask, null, "nothing for an airline without routes");
});

test("offers do what they say", () => {
  const told = yes({ kind: "launch", sum: 0.65 });
  assert.equal(knownAt(told.month - told.routes[0]!.opened), 1);
  assert.equal(told.cash, flown.cash - 0.65);
  assert.equal(yes({ kind: "school", sum: 1.2 }).wages, SCHOOL);
  const used = yes({ kind: "used", model: "ax180", sum: 40 });
  assert.deepEqual([used.fleet[0]!.owned, used.fleet[0]!.rented, used.cash], [1, 2, flown.cash - 40]);
  assert.equal(answer({ ...asked({ kind: "used", model: "ax180", sum: 40 }), cash: 10 }, true).refused, "noMoney");
  for (const kind of ["launch", "charter", "school", "used"] as const) { const { ask: _, ...rest } = answer(asked({ kind, model: "ax180", sum: 1 }), false).state!; assert.deepEqual({ ...rest }, (({ ask: __, ...all }) => all)(asked({ kind, sum: 1 }))); }
});

test("a travel company takes time, pays, and leaves again", () => {
  let state = yes({ kind: "charter", model: "ax180", sum: 0.3 });
  assert.equal(busy(home, state, "ax180"), busy(home, flown, "ax180") + CHARTER_HOURS);
  assert.ok(Math.abs(forecast(founding, home, state).aid - forecast(founding, home, { ...flown, month: 2 }).aid - 0.3) < 1e-9);
  const month = forecast(founding, home, state);
  const routes = state.routes.reduce((sum, route) => sum + resultOf(home, state, route).profit / 1e6 - rentOf(home, state, route), 0);
  assert.ok(routes - idleRent(home, state) + month.aid - month.office >= month.profit, "its rent is not called idle");
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(state)))!.events, state.events);
  for (let count = 0; count < 7; count += 1) state = pass(founding, home, { ...state, ask: null });
  assert.ok(!state.events.some(({ kind }) => kind === "charter"));
  assert.equal(busy(home, state, "ax180"), busy(home, flown, "ax180"));
});

test("an airline kept before there were offers opens as it was", () => {
  const { offered: _, ...old } = flown;
  assert.deepEqual(soundState(home, old)!.offered, []);
});

test("an aircraft that takes much of the money is suggested only with a warning, and when it earns clearly more", () => {
  const start = begin({ country: "by", city: "msq", backer: "own", extras: [] }, 5)!;
  // A new airline hears of cheap first steps; one with a few aircraft also of a bold one.
  const few = rent({ ...start.state, cash: 500 }, "ax145", 3).state!;
  let warned = 0;
  for (const cash of [10, 16, 22, 30, 45, 5000]) {
    const list = hints(start.home, { ...few, cash });
    const safe = Math.max(0, ...list.filter(({ risky }) => !risky).map(({ profit }) => profit));
    const bold = list.filter(({ risky }) => risky);
    warned += bold.length;
    assert.ok(bold.length <= 1);
    for (const { profit, needs } of bold) assert.ok(profit > safe && needs > cash * 0.3 && needs <= cash * 0.55);
    for (const { needs, risky } of list) assert.ok(risky || needs <= cash * 0.3);
    if (cash === 5000) assert.equal(bold.length, 0);
  }
  assert.ok(warned >= 2, `${warned} warnings`);
});

let without = 0;
for (const country of COUNTRIES) test(`the aircraft suggested for a start can be paid for and earn money: ${country.id}`, () => {
  for (const { id } of country.cities) {
    const game = begin({ country: country.id, city: id, backer: "own", extras: [] });
    if (!game) continue;
    const list = hints(game.home, game.state);
    if (!list.length) without += 1;
    assert.ok(list.length <= 3 && new Set(list.map(({ model }) => model)).size === list.length);
    for (const { model, profit, to, pays, start } of list) {
      assert.ok(start > 0 && start <= profit * 12);
      assert.ok(profit > 0 && pays >= to.length && to.length > 0 && modelOf(model).runway <= game.home.runway);
      assert.ok(leaseOf(game.state, model) * DEPOSIT < game.state.cash / 3);
      assert.ok(to.every((city) => !barred(game.home, placeOf(city)!, model)));
    }
  }
});
test("hardly any city is without a suggestion", () => assert.ok(without < 15, `${without} cities without a suggestion`));
