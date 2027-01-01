import assert from "node:assert/strict";
import { test } from "vitest";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { fly, marketIn, marketOf } from "../../src/aviation/airline/economy.ts";
import { STRANGER, worldNow } from "../../src/aviation/airline/events.ts";
import { aircraftAt, BASE_COST, BASE_MONTHLY, BASE_ROUTES, basesOf, busy, develop, drop, forecast, leaveBase, most, office, openBase, plan, progress, rent, resultOf, soundState, type State } from "../../src/aviation/airline/game.ts";
import { begin } from "./all-open.ts";
import { HELPED, costFor, leaseOf, salesOf, study, type Study } from "../../src/aviation/airline/makers.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { PLACES, mayFly, placeOf } from "../../src/aviation/airline/places.ts";
import { yearNow } from "../../src/aviation/airline/years.ts";
import { COUNTRIES, cheapFuel, makingIn, mayBase } from "../../src/aviation/airline/world.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";

// What sets one part of the world apart from another: fuel, second bases and who
// may build aircraft.

const at = (id: string) => placeOf(id)!;
const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "fund", extras: [] }, 5)!;
const ready = (): State => {
  let state: State = { ...first, cash: 2000 };
  for (let more = 0; more < 6; more += 1) state = rent(state, "ax180").state!;
  for (const to of ["lhr", "par", "mad", "fco", "ber"].slice(0, BASE_ROUTES)) state = plan(home, state, { to, model: "ax180", flights: 3, price: 1 }).state!;
  return state;
};
const design = suggest({ kind: "any", passengers: 180, distance: 4500, airport: "most", comfort: "standard" }, "thrifty").design;

test("fuel is cheaper at home where the country sells it, on half of every return flight", () => {
  const home = at("dxb");
  const to = at("lhr");
  const market = marketOf(home, to);
  const cost = (from: typeof home): number => fly(from, to, market, { model: modelOf("ax325"), flights: 7, price: 1 }).fuel;
  assert.ok(Math.abs(cost(home) / cost({ ...home, country: "jp" }) - (1 - cheapFuel("ae") / 2)) < 0.01);
  for (const id of ["ae", "qa", "sa", "ru", "by", "cn"]) assert.ok(cheapFuel(id) >= 0.1 && cheapFuel(id) <= 0.25, id);
  for (const id of ["us", "de", "jp", "au"]) assert.equal(cheapFuel(id), 0, id);
});

test("every airline may have a second base at home or in friendly countries, and no further", () => {
  assert.ok(mayBase("pl", "es") && mayBase("fi", "Italy") && mayBase("us", "us") && mayBase("ca", "ca"));
  assert.ok(!mayBase("pl", "United Kingdom") && !mayBase("us", "ca") && !mayBase("pl", "us"));
  for (const { id } of COUNTRIES) {
    const at = PLACES.filter(({ country }) => mayBase(id, country));
    assert.ok(at.length > 2, id);
    // A friendly country can be flown to as well.
    assert.ok(at.every(({ country }) => mayFly(id, country)), id);
  }
  assert.ok(mayBase("au", "nz") && !mayBase("au", "Fiji") && !mayBase("ru", "Turkey"));
});

test("a second base opens after some routes, costs money, and closes with its routes", () => {
  const state = ready();
  assert.equal(openBase(home, { ...state, routes: state.routes.slice(1) }, "bcn").refused, "tooSoon");
  assert.equal(openBase(home, { ...state, cash: BASE_COST - 1 }, "bcn").refused, "noMoney");
  for (const id of ["waw", "lhr", "nyc", "nowhere"]) assert.equal(openBase(home, state, id).refused, "nothing", id);
  const open = openBase(home, state, "bcn").state!;
  assert.ok(Math.abs(state.cash - open.cash - BASE_COST) < 1e-9);
  assert.ok(Math.abs(office(open) - office(state) - BASE_MONTHLY) < 1e-9);
  assert.equal(openBase(home, open, "bcn").refused, "nothing");
  const flown = plan(home, open, { to: "lhr", from: "bcn", model: "ax180", flights: 5, price: 1 }).state!;
  assert.equal(flown.routes.length, state.routes.length + 1);
  assert.equal(leaveBase(flown).routes.length, state.routes.length);
  assert.equal(leaveBase(flown).base, null);
});

test("the same city can be flown to from both bases, each a route of its own", () => {
  const open = openBase(home, ready(), "bcn").state!;
  assert.equal(plan(home, ready(), { to: "lhr", from: "bcn", model: "ax180", flights: 2, price: 1 }).refused, "nothing");
  for (const to of ["bcn", "waw"]) assert.equal(plan(home, open, { to, from: "bcn", model: "ax180", flights: 2, price: 1 }).refused, "nothing");
  const both = plan(home, open, { to: "lhr", from: "bcn", model: "ax180", flights: 5, price: 1.1 }).state!;
  const [near, far] = both.routes.filter(({ to }) => to === "lhr");
  assert.deepEqual([near!.from, far!.from, near!.flights, far!.flights], [undefined, "bcn", 3, 5]);
  assert.ok(busy(home, both, "ax180") > busy(home, open, "ax180"));
  assert.ok(most(home, both, at("lhr"), "ax180", at("bcn")) >= 5);
  assert.notEqual(resultOf(home, both, near!).income, resultOf(home, both, far!).income);
  assert.equal(drop(both, "lhr", "bcn").routes.filter(({ to }) => to === "lhr")[0]!.from, undefined);
  assert.equal(drop(both, "lhr").routes.filter(({ to }) => to === "lhr")[0]!.from, "bcn");
  // Fewer people know the airline there at first, after two years as many as ever will.
  const strange = { ...both, steps: both.steps.filter((id) => id !== "local") };
  const later = { ...strange, month: both.month + 24 };
  const people = (state: typeof both): number => worldNow(home, state, at("lhr"), at("bcn")).people / marketIn(at("bcn"), at("lhr"), yearNow(state)).people;
  assert.ok(Math.abs(people(later) / people(strange) - 1 / STRANGER) < 1e-9);
  // Its office is its own, and a city counts once for a promise.
  assert.ok(aircraftAt(both) > 0 && aircraftAt(open) === 0);
  assert.ok(worldNow(home, strange, at("lhr"), at("bcn")).people < marketOf(at("bcn"), at("lhr")).people);
  const abroad = { kind: "abroad", count: 9, year: 9 } as const;
  assert.equal(progress(home, both, abroad).now, progress(home, open, abroad).now);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(both))), both);
  assert.ok(forecast(founding, home, both).passengers > forecast(founding, home, open).passengers);
  // A base the airline may not have goes, and its routes with it.
  const wrong = soundState(home, { ...both, base: "nyc" })!;
  assert.deepEqual([wrong.base, wrong.routes.length], [null, open.routes.length]);
});

test("a third base costs half as much again, has its own office and routes, and can become the second", () => {
  const open = openBase(home, { ...ready(), cash: 900 }, "bcn").state!;
  const third = openBase(home, open, "mad").state!;
  assert.deepEqual(basesOf(third), ["bcn", "mad"]);
  assert.ok(Math.abs(open.cash - third.cash - 1.5 * BASE_COST) < 1e-9);
  assert.ok(Math.abs(office(third) - office(open) - BASE_MONTHLY) < 1e-9);
  assert.equal(openBase(home, third, "lis").refused, "enough");
  const go = (to: string, from: string) => ({ to, from, model: "ax180", flights: 2, price: 1 });
  // From the older base to the new one, never the same way back.
  for (const to of ["bcn", "mad", home.id]) assert.equal(plan(home, third, go(to, "mad")).refused, "nothing", to);
  const both = plan(home, plan(home, third, go("mad", "bcn")).state!, go("lhr", "mad")).state!;
  assert.ok(aircraftAt(both, "mad") > 0 && Math.abs(aircraftAt(both) - aircraftAt(both, "mad") - aircraftAt(both, "bcn")) < 1e-9);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(both))), both);
  assert.equal(soundState(home, { ...both, third: { city: "nyc", since: 1 } })!.third, undefined);
  const lost = leaveBase(both, "mad");
  assert.deepEqual([basesOf(lost), lost.routes.at(-1)!.from], [["bcn"], "bcn"]);
  const moved = leaveBase(both, "bcn");
  assert.deepEqual([basesOf(moved), moved.routes.at(-1)!.from, moved.since], [["mad"], "mad", both.month]);
  // It opens later than the second one.
  const shut = { ...open, steps: open.steps.filter((id) => id !== "third") };
  assert.equal(decide(founding, home, shut, { do: "base", city: "mad" }).refused, "locked");
  assert.equal(decide(founding, home, both, { do: "leaveBase", city: "lis" }).refused, "nothing");
});

test("a base is a decision like any other", () => {
  const open = decide(founding, home, ready(), { do: "base", city: "bcn" }).state!;
  const flown = decide(founding, home, open, { do: "plan", to: "lis", from: "bcn", model: "ax180", flights: 3, price: 1 }).state!;
  assert.equal(flown.routes.at(-1)!.from, "bcn");
  assert.equal(decide(founding, home, flown, { do: "drop", to: "lis", from: "bcn" }).state!.routes.length, open.routes.length);
  assert.equal(decide(founding, home, flown, { do: "leaveBase" }).state!.base, null);
  assert.equal(decide(founding, home, ready(), { do: "leaveBase" }).refused, "nothing");
});

test("the west, Russia, Belarus and China each help with aircraft in their own way, and every other state a little", () => {
  const west = ["us", "ca", "de", "fr", "es", "pl", "ch", "se", "no", "dk", "fi"];
  assert.deepEqual(COUNTRIES.map(({ id }) => id).filter((id) => makingIn(id)).sort(), [...west, "ru", "by", "cn"].sort());
  const from = (country: string, city: string) => { const made = begin({ country, city, backer: "own", extras: [] }, 5)!; return develop(made.home, { ...made.state, cash: 9000 }, design, 10); };
  assert.ok(from("qa", "doh").state && from("jp", "hnd").state);
  const jp = study(design, "jp") as Study;
  assert.deepEqual([jp.helped, jp.state], [HELPED, 0]);
  const [pl, us, ru] = ["pl", "us", "ru"].map((country) => study(design, country) as Study);
  assert.ok(jp.rate < pl!.rate);
  assert.ok(us!.rate > pl!.rate && ru!.rate < pl!.rate);
  assert.ok(Math.abs(9000 - from("ru", "mow").state!.cash - costFor(ru!) * 0.1 * 0.2) < 1e-6);
  assert.ok(costFor(ru!) < costFor(pl!) * 0.85);
  // The state buys at first, the world for longer.
  assert.ok(ru!.state > 20 && pl!.state === 0);
  assert.ok(salesOf(ru!, 0, 5, 3) > salesOf(pl!, 0, 5, 3) && salesOf(ru!, 40, 5, 40) < salesOf(pl!, 40, 5, 40));
  assert.ok(leaseOf(first, "ax180") > 0);
});
