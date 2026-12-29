import assert from "node:assert/strict";
import { test } from "vitest";
import { HOURS, hoursOf, knownAt, marketOf } from "../../src/aviation/airline/economy.ts";
import { answer, barred, begin, fightOf, hints, ordinary, pass, plan, rent, resultOf, rentOf, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { PLACES, placeOf } from "../../src/aviation/airline/places.ts";
import { LOW, PEACE, rivalsOf } from "../../src/aviation/airline/rivals.ts";

test("some rivals are worth fighting and some are not", () => {
  let all = 0;
  let worth = 0;
  for (const [country, city] of [["nz", "akl"], ["fi", "hel"], ["us", "nyc"], ["es", "mad"]] as const) {
    const { home, state } = begin({ country, city, backer: "investors", extras: [] })!;
    for (const model of ["ax145", "pr296"]) for (const to of PLACES) {
      if (to === home || barred(home, to, model)) continue;
      const flights = Math.min(7, Math.floor(HOURS / hoursOf(modelOf(model), marketOf(home, to).distance)));
      for (const { name } of flights ? rivalsOf(country) : []) {
        const route = { to: to.id, model, flights, price: 1, opened: 0, foe: { rival: name, since: 0, weary: 0 } };
        const now: State = { ...state, month: 30, fleet: [{ model, owned: 0, rented: 1 }], routes: [route] };
        if (Math.max(...[0.8, 0.9, 1, 1.15, 1.3].map((price) => resultOf(home, { ...now, routes: [] }, { ...route, price }, 1).profit)) / 1e6 < rentOf(home, now, route) + 0.1) continue;
        const { cost, gain, months } = fightOf(home, now, route)!;
        assert.ok(months >= 4 && cost >= 0 && gain > 0, JSON.stringify({ route, months, cost, gain }));
        all += 1;
        if (gain * PEACE > cost) worth += 1;
      }
    }
  }
  assert.ok(all > 60 && worth / all > 0.25 && worth / all < 0.8, `${worth} of ${all}`);
});

test("a fight costs what was said, and the route is quiet afterwards", () => {
  const { founding, home, state } = begin({ country: "nz", city: "akl", backer: "investors", extras: [] }, 4)!;
  const flown = plan(home, rent(state, "ax145").state!, { to: "chc", model: "ax145", flights: 7, price: 1 }).state!;
  let now: State = { ...flown, routes: flown.routes.map((route) => ({ ...route, opened: -6, foe: { rival: rivalsOf("nz")[0]!.name, since: 0, weary: 0 } })) };
  const { months } = fightOf(home, now, now.routes[0]!)!;
  now = plan(home, now, { to: "chc", model: "ax145", flights: 7, price: LOW }).state!;
  for (let month = 0; month < months; month += 1) { assert.ok(now.routes[0]!.foe, `left after ${month}`); now = pass(founding, home, { ...now, ask: null }); }
  assert.equal(now.routes[0]!.foe, undefined);
  assert.equal(now.routes[0]!.safe, now.month + PEACE);
});

test("suggestions don't follow good or bad times", () => {
  const { home, state } = begin({ country: "nz", city: "akl", backer: "investors", extras: [] })!;
  const good: State = { ...state, sponsor: 9, events: [{ kind: "boom", until: 9 }, { kind: "visitors", until: 9 }, { kind: "cheapFuel", until: 9 }] };
  assert.deepEqual(hints(home, good), hints(home, state));
  assert.deepEqual(ordinary(good).events, []);
});

test("advertising covers the routes there were when it was offered", () => {
  const { home, state } = begin({ country: "nz", city: "akl", backer: "investors", extras: [] })!;
  const early = plan(home, rent(state, "ax145", 2).state!, { to: "chc", model: "ax145", flights: 7, price: 1 }).state!;
  const late = plan(home, { ...early, month: 2, ask: { kind: "launch", sum: 0.65 } }, { to: "wlg", model: "ax145", flights: 7, price: 1 }).state!;
  const { routes, month } = answer(late, true).state!;
  assert.deepEqual(routes.map(({ opened }) => knownAt(month - opened)), [1, knownAt(0)]);
  assert.equal(placeOf("wlg")!.country, "nz");
});
