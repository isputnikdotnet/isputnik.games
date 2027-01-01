import assert from "node:assert/strict";
import { test } from "vitest";
import { ABROAD, LOCAL_MONTHS, SOONER_MONTHS, STRANGER, familiar } from "../../src/aviation/airline/events.ts";
import { baseCost, begin, bestBase, forecast, hints, usesOf, pass, plan, rent, type State } from "../../src/aviation/airline/game.ts";
import { bareOf } from "../../src/aviation/airline/cabins.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { OPEN } from "./all-open.ts";

const close = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-9, `${one} ${two}`);

test("people get to know a new base over time, and abroad some always stay with their own airlines", () => {
  const at = (month: number, steps: State["steps"]) => ({ month, since: 0, steps });
  close(familiar(at(0, []), "fco", "fi"), STRANGER * ABROAD);
  close(familiar(at(0, ["local"]), "fco", "fi"), STRANGER * ABROAD);
  assert.ok(familiar(at(6, ["local"]), "fco", "fi") > familiar(at(6, []), "fco", "fi"));
  close(familiar(at(SOONER_MONTHS, ["local"]), "fco", "fi"), ABROAD);
  close(familiar(at(LOCAL_MONTHS, []), "fco", "fi"), ABROAD);
  close(familiar(at(LOCAL_MONTHS, []), "oul", "fi"), 1);
});

test("a young airline gets three different ideas, none of them far away", () => {
  for (const [country, city] of [["fi", "hel"], ["no", "osl"], ["dk", "cph"], ["us", "chi"], ["jp", "hnd"]]) {
    const { home, state } = begin({ country, city, backer: "investors", extras: [] } as never, 5)!;
    const list = hints(home, state);
    assert.equal(list.length, 3, city);
    assert.equal(new Set(list.map(({ model }) => bareOf(model))).size, 3);
    const cities = list.flatMap(({ to }) => to);
    assert.equal(new Set(cities).size, cities.length, city);
    assert.ok(!cities.some((id) => ["dac", "los"].includes(id)), city);
    for (const { start, profit } of list) assert.ok(start / profit <= 12);
  }
});

test("a base is advised with what its first aircraft cost, and leaves money for rent and the office", () => {
  const { founding, home, state } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] } as never, 5)!;
  let flying = rent({ ...state, cash: 500, steps: OPEN }, "ax220", 4).state!;
  for (const to of ["lhr", "par", "fco", "bcn", "ist"]) flying = plan(home, flying, { to, model: "ax220", flights: 7, price: 1 }).state!;
  flying = { ...flying, month: 20, routes: flying.routes.map((route) => ({ ...route, opened: 0 })) };
  const base = (cash: number) => usesOf(founding, home, { ...flying, cash }).find(({ kind }) => kind === "base")!;
  const best = bestBase(home, flying)!;
  assert.ok(best.start > 5 && placeOf(best.at.id));
  const { rent: rents, office } = forecast(founding, home, flying);
  const needs = baseCost(flying) + best.start + 2 * (rents + office);
  assert.ok(base(needs - 1).short > 0.9);
  assert.equal(base(needs * 3).short, 0);
});

test("of an airline that goes bankrupt nothing else is told that month", () => {
  let broke = 0;
  for (let seed = 1; seed <= 12; seed += 1) {
    const { founding, home, state } = begin({ country: "us", city: "chi", backer: "investors", extras: [] } as never, seed)!;
    let next = rent({ ...state, cash: 9000 }, "ax220", 12).state!;
    for (const to of ["lax", "mia", "dfw", "bos", "sea", "den", "atl", "phx"]) next = plan(home, next, { to, model: "ax220", flights: 14, price: 1 }).state ?? next;
    for (let month = 0; month < 90 && !next.closed; month += 1) {
      next = pass(founding, home, { ...next, ask: null, cash: 9000 });
      const now = next.news.filter((each) => each.month === next.month);
      for (const { rival } of now.filter(({ kind }) => kind === "bankrupt")) { broke += 1; assert.equal(now.filter((each) => each.rival === rival).length, 1); assert.notEqual(next.ask?.rival, rival); }
    }
  }
  assert.ok(broke > 0);
});
