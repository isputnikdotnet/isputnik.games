import assert from "node:assert/strict";
import { test } from "vitest";
import { begin, most, pass, plan, rent, rentOf, resultOf } from "../../src/aviation/airline/game.ts";
import { leaseOf } from "../../src/aviation/airline/makers.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { prospectOf } from "../../src/aviation/airline/prospect.ts";

const { founding, home, state } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] } as never, 5)!;
const one = rent({ ...state, cash: 500 }, "ax180", 1).state!;
const to = placeOf("fco")!;

test("the forecast is what the route really brings once it is known, and in its first month", () => {
  const { model, flights, price, profit, first, passengers, rents } = prospectOf(home, one, to)!;
  assert.deepEqual([model, rents], ["ax180", 0]);
  const open = plan(home, one, { to: "fco", model, flights, price }).state!;
  const made = (known: number) => resultOf(home, open, open.routes[0]!, known);
  assert.ok(Math.abs(made(1).profit / 1e6 - rentOf(home, open, open.routes[0]!) - profit) < 1e-9);
  assert.equal(made(1).passengers, passengers);
  assert.ok(first < profit);
  assert.ok(flights <= most(home, one, to, model));
  assert.ok(Number.isFinite(pass(founding, home, open).cash));
});

test("without an aircraft that has time, one is rented, and all of its rent is counted", () => {
  const none = prospectOf(home, state, to)!;
  assert.equal(none.rents, 1);
  const { profit } = resultOf(home, state, { to: "fco", model: none.model, flights: none.flights, price: none.price, opened: 0 }, 1);
  assert.ok(Math.abs(profit / 1e6 - leaseOf(state, none.model) - none.profit) < 1e-9);
  assert.equal(prospectOf(home, state, to, home, { model: "ax180" }), null);
});

test("a contract's flights and business seats are kept to", () => {
  const firm = prospectOf(home, one, placeOf("lhr")!, home, { flights: 12, business: true })!;
  assert.ok(firm.flights >= 12 && modelOf(firm.model).business >= 8);
  const many = prospectOf(home, state, placeOf("lhr")!, home, { flights: 60 })!;
  assert.ok(many.rents >= 2 && many.flights === 60);
});
