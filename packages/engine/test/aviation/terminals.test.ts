import assert from "node:assert/strict";
import { test } from "vitest";
import { addToTerminal, begin, buildTerminal, forecast, pass, plan, rent, soundState, usesOf, type State } from "../../src/aviation/airline/game.ts";
import { GROW_MONTHS, TERMINALS, builtOf, drawAt, growCost, grownOf, passingAt, savesAt, shopsCost, shopsTake, terminalAt, terminalCost } from "../../src/aviation/airline/terminals.ts";
import { OPEN } from "./all-open.ts";

const { founding, home, state: bare } = begin({ country: "pl", city: "waw", backer: "own", extras: [] }, 5)!;
let flown = rent({ ...bare, steps: OPEN, cash: 3000 }, "ax180", 6).state!;
for (const to of ["lhr", "par", "mad", "fco", "ber"]) flown = plan(home, flown, { to, model: "ax180", flights: 14, price: 1 }).state!;
const state: State = { ...flown, month: 30, routes: flown.routes.map((route) => ({ ...route, opened: 0 })) };
const on = (from: State, months: number): State => { let next = from; for (let at = 0; at < months; at += 1) next = pass(founding, home, { ...next, ask: null, cash: 3000 }); return next; };
const near = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-9, `${one} and ${two}`);

test("a small terminal costs less, opens sooner and brings less", () => {
  assert.ok(terminalCost(state, "small") < terminalCost(state) / 2);
  const small = buildTerminal(home, state, home.id, "small").state!;
  near(state.cash - small.cash, terminalCost(state, "small"));
  assert.equal(builtOf(small, small.terminals[0]!), 0);
  const open = { ...small, month: small.month + TERMINALS.small.months };
  assert.ok(terminalAt(open, home.id) && !terminalAt({ ...open, month: open.month - 1 }, home.id));
  assert.deepEqual([drawAt(open, home.id), savesAt(open, home.id), builtOf(open, open.terminals[0]!)], [TERMINALS.small.draw, TERMINALS.small.saves, 1]);
});

test("a small one stays open while it is made large", () => {
  const ready = on(buildTerminal(home, state, home.id, "small").state!, TERMINALS.small.months);
  assert.equal(addToTerminal(state, home.id, "large").refused, "nothing");
  const building = addToTerminal(ready, home.id, "large").state!;
  near(ready.cash - building.cash, growCost(ready, ready.terminals[0]!));
  // To build it large at once is cheaper.
  assert.ok(terminalCost(state, "small") + growCost(ready, ready.terminals[0]!) > terminalCost(state));
  assert.equal(addToTerminal(building, home.id, "large").refused, "nothing");
  const half = on(building, GROW_MONTHS - 1);
  assert.equal(drawAt(half, home.id), TERMINALS.small.draw);
  assert.ok(grownOf(half, half.terminals[0]!) > 0.9);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(half)))!.terminals, half.terminals);
  const large = on(half, 1);
  assert.equal(drawAt(large, home.id), TERMINALS.large.draw);
  assert.deepEqual(Object.keys(large.terminals[0]!).sort(), ["city", "paid", "ready"]);
  assert.ok(large.news.some(({ kind }) => kind === "terminalGrew"));
});

test("shops take something from everybody who passes, once the terminal is open", () => {
  const soon = buildTerminal(home, state, home.id).state!;
  assert.equal(addToTerminal(soon, home.id, "shops").refused, "nothing");
  const open: State = { ...soon, terminals: soon.terminals.map((each) => ({ ...each, ready: 0 })) };
  assert.equal(forecast(founding, home, open).shops, 0);
  assert.equal(addToTerminal({ ...open, cash: 1 }, home.id, "shops").refused, "noMoney");
  const shops = addToTerminal(open, home.id, "shops").state!;
  near(open.cash - shops.cash, shopsCost(open, "large"));
  near(shops.terminals[0]!.paid - open.terminals[0]!.paid, shopsCost(open, "large"));
  const takes = forecast(founding, home, shops).shops;
  assert.ok(takes > 0 && passingAt(home, shops, home.id) > 0);
  near(takes, shopsTake(home, shops, home.id, "large"));
  assert.equal(addToTerminal(shops, home.id, "shops").refused, "nothing");
  assert.ok(forecast(founding, home, shops).profit > forecast(founding, home, open).profit);
  assert.ok(!usesOf(founding, home, shops).some(({ kind }) => kind === "shops"));
});

test("terminals saved before there were sizes are large", () => {
  const old = { ...state, terminals: [{ city: home.id, ready: 3, paid: 200 }, { city: "nowhere", ready: 3, paid: 1 }, { city: home.id, ready: 1, paid: 1 }] };
  const read = soundState(home, JSON.parse(JSON.stringify(old)))!;
  assert.deepEqual(read.terminals, [old.terminals[0]]);
  assert.equal(drawAt(read, home.id), TERMINALS.large.draw);
});
