import assert from "node:assert/strict";
import { test } from "vitest";
import { assetsOf, flowsOf, ownedWorth } from "../../src/aviation/airline/assets.js";
import { begin, buy, pass, plan, rent, resale, worth } from "../../src/aviation/airline/game.js";

const { founding, home, state: first } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] } as never, 5)!;
const rich = { ...first, cash: 2000 };

test("what the airline owns, its money and what it owes make up what it is worth", () => {
  const state = { ...rent(buy(rich, "ax180", 2).state!, "ax180", 3).state!, loan: 40, claim: 5, terminals: [{ city: "hel", ready: 9, paid: 200 }], bought: [{ name: "Gone Air", paid: 300 }] };
  const assets = assetsOf(state, "fi");
  assert.deepEqual(assets.map(({ kind }) => kind), ["aircraft", "terminal", "airline"]);
  // Rented aircraft are not its own.
  assert.ok(Math.abs(assets[0]!.worth - 2 * resale(state, "ax180")) < 1e-9);
  assert.ok(Math.abs(state.cash + ownedWorth(state, "fi") - 45 - worth(state, "fi")) < 1e-6);
});

test("the months' money and what was paid once explain every change in the bank", () => {
  assert.equal(flowsOf(rich, 12, rich.cash), null);
  let state = plan(home, rent(rich, "ax180", 1).state!, { to: "lhr", model: "ax180", flights: 5, price: 1 }).state!;
  const paid = rich.cash - state.cash;
  for (let month = 0; month < 3; month++) state = { ...pass(founding, home, state), ask: null };
  const all = flowsOf(state, 12, rich.cash)!;
  assert.equal(all.months, 3);
  assert.ok(Math.abs(all.change - (state.history.at(-1)!.cash - rich.cash)) < 1e-9);
  assert.ok(all.once <= -paid + 1e-6);
  const before = state.history.at(-1)!.cash;
  state = { ...pass(founding, home, buy(state, "ax180", 1).state!), ask: null };
  const last = flowsOf(state, 1, rich.cash)!;
  assert.ok(last.once < -20);
  const { income, aid, makers, flying, rent: hire, office, brand, staff, models, rush, shops, airlines, interest, back, tax, develop } = last.total;
  assert.ok(Math.abs(before + income + aid + makers + shops + airlines - flying - hire - office - brand - staff - models - rush - interest - back - tax - develop + last.once - state.history.at(-1)!.cash) < 1e-6);
});
