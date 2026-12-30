import assert from "node:assert/strict";
import { test } from "vitest";
import { HOURS, marketIn, marketOf } from "../../src/aviation/airline/economy.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { NO_WORK, begin, busy, countOf, forSale, keepRoute, managerCost, office, onceKnown, plan, rent, soundState, type State } from "../../src/aviation/airline/game.ts";
import { rivalCost } from "../../src/aviation/airline/grand.ts";
import { manage } from "../../src/aviation/airline/manager.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { LOW } from "../../src/aviation/airline/rivals.ts";
import { TODAY, laterOf } from "../../src/aviation/airline/years.ts";

// The route manager, countries that grow at their own pace, and what other airlines cost.

const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "own", extras: [] }, 5)!;
const TO = ["lhr", "par", "mad", "fco", "ber"];
/** Routes flown badly on purpose: dear tickets, and aircraft that stand still. */
function careless(): State {
  let state = rent({ ...first, cash: 500 }, "ax180", 9).state!;
  for (const to of TO) state = plan(home, state, { to, model: "ax180", flights: 5, price: 1.6 }).state!;
  return { ...state, cash: 100, month: 24, manager: NO_WORK, routes: state.routes.map((route) => ({ ...route, opened: 0 })) };
}
const months = (state: State, count: number): State => { let next = state; for (let at = 0; at < count; at += 1) next = { ...manage(home, next), month: next.month + 1 }; return next; };

test("the manager earns more than a careless player, and its wage", () => {
  const before = careless();
  const after = months(before, 9);
  const at = (state: State): number => onceKnown(founding, home, { ...state, month: before.month });
  assert.ok(at(after) > at(before) + managerCost(before), `${at(before)} to ${at(after)}`);
  assert.deepEqual(after.routes.map(({ to }) => to), before.routes.map(({ to }) => to));
  assert.ok(after.manager!.changed > 0 && after.manager!.returned > 0);
  for (const { model } of after.fleet) assert.ok(busy(home, after, model) <= HOURS * countOf(after, model) + 1e-6);
});

test("it leaves the player's own routes, young ones and fights alone", () => {
  const state = careless();
  const routes = state.routes.map((route, at) => (at === 0 ? { ...route, mine: true } : at === 1 ? { ...route, foe: { rival: "X", since: 20, weary: 1 } } : at === 2 ? { ...route, price: LOW, foe: { rival: "X", since: 20, weary: 0 } } : at === 3 ? { ...route, opened: 23 } : route));
  const after = manage(home, manage(home, { ...state, routes }));
  for (const at of [0, 1, 2, 3]) assert.deepEqual(after.routes[at], routes[at]);
});

test("a route the player changes is the player's until it is handed back", () => {
  const state = careless();
  const changed = plan(home, state, { to: "lhr", model: "ax180", flights: 4, price: 1 }).state!;
  assert.equal(changed.routes[0]!.mine, true);
  assert.equal(plan(home, { ...state, manager: null }, { to: "lhr", model: "ax180", flights: 4, price: 1 }).state!.routes[0]!.mine, undefined);
  assert.equal(keepRoute(changed, "lhr", undefined, true).refused, "nothing");
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(changed)))!.routes[0], changed.routes[0]);
  assert.equal(keepRoute(changed, "lhr", undefined, false).state!.routes[0]!.mine, undefined);
});

test("a manager is hired, paid and let go, and older airlines have none", () => {
  const state = { ...careless(), manager: null };
  const hired = decide(founding, home, state, { do: "manager", on: true }).state!;
  assert.ok(Math.abs(office(hired) - office(state) - managerCost(state)) < 1e-9);
  assert.equal(decide(founding, home, hired, { do: "manager", on: true }).refused, "nothing");
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(hired)))!.manager, NO_WORK);
  assert.equal(decide(founding, home, hired, { do: "manager", on: false }).state!.manager, null);
  const { manager: _, ...old } = state;
  assert.equal(soundState(home, old as State)!.manager, null);
  assert.equal(manage(home, state), state);
});

test("it spends no money that the airline needs", () => {
  const poor = { ...careless(), cash: 1 };
  const after = months(poor, 6);
  assert.ok(after.cash >= 1 - 1e-9 && after.manager!.rented === 0);
});

test("countries that began to fly later have fewer travellers then, and as many today", () => {
  const [madrid, delhi, paris] = ["mad", "del", "par"].map((id) => placeOf(id)!);
  const part = (year: number): number => marketIn(madrid!, delhi!, year).people / marketOf(madrid!, delhi!).people / (marketIn(madrid!, paris!, year).people / marketOf(madrid!, paris!).people);
  assert.ok(part(1985) < 0.3 && part(2000) < 0.5 && Math.abs(part(TODAY) - 1) < 1e-9);
  for (let year = 1961; year <= TODAY; year += 1) assert.ok(laterOf("India", year) >= laterOf("India", year - 1));
  assert.equal(laterOf("fr", 1960), 1);
  // At home it is not so: an airline of the country could not begin there.
  const mumbai = placeOf("bom")!;
  assert.ok(Math.abs(marketIn(delhi!, mumbai, 1985).people / marketOf(delhi!, mumbai).people - marketIn(madrid!, paris!, 1985).people / marketOf(madrid!, paris!).people) < 1e-9);
});

test("another airline costs more when it brings more", () => {
  const small = careless();
  const { rival, strong, cost, brings } = forSale(founding, home, small)[0]!;
  assert.equal(cost, rivalCost(small, rival, strong, brings));
  assert.equal(rivalCost(small, rival, strong, 0), rivalCost(small, rival, strong, -5));
  assert.ok(rivalCost(small, rival, strong, 40) >= 40 * 36);
});
