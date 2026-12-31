import assert from "node:assert/strict";
import { test } from "vitest";
import { HOURS, fly, marketIn, marketOf } from "../../src/aviation/airline/economy.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { NO_WORK, buyOut, buyOutOf, busy, countOf, forSale, keepRoute, managerCost, office, onceKnown, plan, rent, soundState, type State } from "../../src/aviation/airline/game.ts";
import { begin } from "./all-open.ts";
import { rivalCost } from "../../src/aviation/airline/grand.ts";
import { manage, reply } from "../../src/aviation/airline/manager.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { LOW } from "../../src/aviation/airline/rivals.ts";
import { TODAY, homeLater, laterOf } from "../../src/aviation/airline/years.ts";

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
  // At home it is not so.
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

test("China is smaller from within too in the early years, and the hard countries are left as they are", () => {
  const [shanghai, beijing] = ["sha", "bjs"].map((id) => placeOf(id)!);
  const [warsaw, krakow] = ["waw", "krk"].map((id) => placeOf(id)!);
  const part = (from: typeof shanghai, to: typeof shanghai, year: number): number => marketIn(from!, to!, year).people / marketOf(from!, to!).people;
  assert.ok(part(shanghai, beijing, 2000) < part(warsaw, krakow, 2000) * 0.7);
  for (let year = 1961; year <= TODAY; year += 1) assert.ok(homeLater("cn", year) >= homeLater("cn", year - 1));
  assert.equal(homeLater("cn", TODAY), 1);
  assert.equal(homeLater("pl", 1960), 1);
});

test("tickets far above the usual price drive people away, cheaper ones are as before", () => {
  const [from, to] = ["sha", "bjs"].map((id) => placeOf(id)!);
  const market = marketOf(from!, to!);
  const at = (price: number): number => fly(from!, to!, market, { model: modelOf("ax180"), flights: 7, price }).passengers;
  assert.ok(at(1.45) < at(1) * 0.65, `${at(1.45)} of ${at(1)}`);
  assert.ok(at(0.8) > at(1) && at(1.1) > at(1) * 0.85);
});

const offered = (weary = 0, mine = false): State => {
  const state = careless();
  const { rival } = forSale(founding, home, state)[0]!;
  return { ...state, manager: { ...NO_WORK, shares: "yes" }, routes: state.routes.map((route, at) => (at ? route : { ...route, foe: { rival: rival.name, since: 10, weary }, ...(mine ? { mine } : {}) })), ask: { kind: "share", sum: 0.1, place: "lhr", rival: rival.name } };
};
test("the manager answers sharing offers by the player's rule", () => {
  const shared = reply(offered());
  assert.ok(shared.ask === null && shared.routes[0]!.foe!.deal && shared.manager!.answered === 1);
  const refused = reply({ ...offered(), manager: { ...NO_WORK, shares: "no" } });
  assert.ok(refused.ask === null && !refused.routes[0]!.foe!.deal);
  // Without a rule, in a fight, or on a route of the player's own, the player is asked.
  for (const state of [{ ...offered(), manager: NO_WORK }, { ...offered(), manager: null }, offered(2), offered(0, true)]) assert.equal(reply(state), state);
  const asked = decide(founding, home, { ...careless() }, { do: "shares", rule: "no" }).state!;
  assert.equal(soundState(home, JSON.parse(JSON.stringify(asked)))!.manager!.shares, "no");
  assert.equal(decide(founding, home, asked, { do: "shares", rule: "ask" }).state!.manager!.shares, undefined);
  assert.equal(decide(founding, home, asked, { do: "shares", rule: "no" }).refused, "nothing");
  // The rule lasts into the next year.
  assert.equal(manage(home, { ...asked, month: 36 }).manager!.shares, "no");
});

test("idle money can buy the aircraft that are rented", () => {
  const state = { ...careless(), cash: 900 };
  const idle = buyOutOf(state)!;
  assert.ok(idle.model === "ax180" && idle.cost <= state.cash / 2 && idle.saves > 0);
  const got = decide(founding, home, state, { do: "buyOut", model: idle.model, count: idle.count }).state!;
  assert.equal(countOf(got, idle.model), countOf(state, idle.model));
  assert.ok(Math.abs(state.cash - got.cash - idle.cost) < 1e-9);
  assert.ok(Math.abs(onceKnown(founding, home, got) - onceKnown(founding, home, state) - idle.saves) < 0.02);
  assert.equal(buyOut(state, idle.model, 99).refused, "nothing");
  assert.equal(buyOut({ ...state, cash: 1 }, idle.model, 1).refused, "noMoney");
  assert.equal(buyOutOf({ ...state, cash: 5 }), null);
});
