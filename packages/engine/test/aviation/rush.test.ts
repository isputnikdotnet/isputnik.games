import assert from "node:assert/strict";
import { test } from "vitest";
import { begin, fillIdle, forecast, hasTimeFor, hints, idleHint, pass, rent, sign, soundState, usesOf, type State } from "../../src/aviation/airline/game.ts";
import { isFlown, type Offered } from "../../src/aviation/airline/contracts.ts";
import { latePoints, roomFor, rushAhead, rushCost, rushed } from "../../src/aviation/airline/rush.ts";
import { OPEN } from "./all-open.ts";

const { founding, home, state: first } = begin({ country: "ch", city: "zrh", backer: "own", extras: [] } as never, 5)!;
const rich: State = { ...first, cash: 900 };
const after = (state: State, months: number): State => { let next = state; for (let at = 0; at < months; at += 1) next = pass(founding, home, { ...next, ask: null }); return next; };

test("two aircraft to begin with are no trouble, ten at once are", () => {
  assert.equal(roomFor(rich), 2);
  assert.equal(rushCost(rent(rich, "ax220", 2).state!), 0);
  const ten = rent(rich, "ax220", 10).state!;
  assert.equal(rushed(ten), 8);
  assert.ok(latePoints(ten) > 5);
  assert.ok(Math.abs(forecast(founding, home, ten).rush - rushCost(ten)) < 1e-9);
  const ahead = rushAhead(rich, 10);
  let paid = 0;
  let next = ten;
  for (let at = 0; at < ahead.months; at += 1) { paid += forecast(founding, home, next).rush; next = after(next, 1); }
  assert.ok(Math.abs(paid - ahead.cost) < 1e-6);
  assert.equal(rushCost(next), 0);
});

test("the same aircraft one after another cost nothing, and each too many costs more than the one before", () => {
  let state = rich;
  for (let at = 0; at < 10; at += 1) { state = rent(state, "ax220").state!; assert.equal(rushCost(state), 0); state = after(state, 1); }
  assert.ok(rushAhead(rich, 10).cost > 3 * rushAhead(rich, 6).cost);
});

test("an airline from before keeps its crews", () => {
  const ten = rent(rich, "ax220", 10).state!;
  const { trained: _, ...old } = ten;
  assert.equal(soundState(home, old)!.trained, 10);
  assert.equal(soundState(home, ten)!.trained, 0);
});

test("the advice flies a contract that is signed before anything else", () => {
  const offer: Offered = { ...rich.tenders[0]!, place: "oul", kind: "region", flights: 4, sum: 0.26, until: 6 };
  const signed = sign({ ...rich, tenders: [offer] }, "oul").state!;
  const state = rent(signed, "ax220").state!;
  assert.ok(!hasTimeFor(home, signed, offer) && hasTimeFor(home, state, offer));
  const hint = idleHint(home, state, "ax220")!;
  assert.deepEqual(hint.signed, ["oul"]);
  assert.deepEqual(hints(home, signed)[0]!.signed, ["oul"]);
  assert.equal(hint.to[0], "oul");
  assert.ok(hint.flights[0]! >= 4 && hint.to.length > 1);
  const flown = fillIdle(home, state, "ax220").state!;
  assert.ok(isFlown(signed.contracts[0]!, flown.routes));
  assert.ok(!idleHint(home, { ...state, contracts: [] }, "ax220")!.to.includes("oul"));
});

test("spare money is never advised for what isn't open yet", () => {
  // Large enough for a school to be worth its money.
  let flying = rich;
  for (let at = 0; at < 10; at += 1) flying = fillIdle(home, rent(flying, "ax220").state!, "ax220").state!;
  flying = { ...flying, month: 8 };
  const young = usesOf(founding, home, flying).map(({ kind }) => kind);
  assert.ok(!young.some((kind) => ["school", "base", "terminal", "takeOver", "partner"].includes(kind)));
  const open = usesOf(founding, home, { ...flying, steps: OPEN }).map(({ kind }) => kind);
  assert.ok(open.includes("school"));
});
