import assert from "node:assert/strict";
import { test } from "vitest";
import { LEGROOM, MOST_SAVED, PRESETS, SHARES, bareOf, cabinIn, cabinOf, codeOf, comfortOf, mostSeats, readCabin, refitCost, withCabin, type Cabin } from "../../src/aviation/airline/cabins.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { fly, marketOf } from "../../src/aviation/airline/economy.ts";
import { flying } from "../../src/aviation/airline/events.ts";
import { buy, countOf, develop, order, part, pass, plan, refit, rent, resale, saveCabin, soundState, tryOut, worth, type State } from "../../src/aviation/airline/game.ts";
import { begin } from "./all-open.ts";
import { isOwn, priceOf } from "../../src/aviation/airline/makers.ts";
import { STANDARD, isModel, modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";

const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "fund", extras: [] }, 5)!;
const rich: State = { ...first, cash: 5000 };
const HOLIDAY = withCabin("ax180", PRESETS[0].code);
const BUSINESS = withCabin("ax180", PRESETS[1].code);
const all = (): Cabin[] => LEGROOM.flatMap((legroom) => SHARES.flatMap((share) => [false, true].flatMap((beds) => ([0, 1, 2] as const).flatMap((screens) => [false, true].flatMap((wifi) => ([0, 1, 2] as const).map((food) => ({ legroom, share, beds, screens, wifi, food })))))));

test("a cabin is written as a code and read again; nonsense is not", () => {
  for (const cabin of all()) assert.deepEqual(readCabin(codeOf(cabin)), cabin);
  for (const code of ["", "30-10r-11", "33-10r-111", "30-11r-111", "30-05r-111", "30-10x-111", "30-10r-311", null, 7]) assert.equal(readCabin(code), null, String(code));
  assert.deepEqual([bareOf(HOLIDAY), cabinIn(HOLIDAY), cabinIn("ax180"), withCabin(HOLIDAY, null)], ["ax180", PRESETS[0].code, null, "ax180"]);
  assert.ok(isModel(HOLIDAY) && !isModel("ax180~") && !isModel("ax180~x") && !isModel(`nothing~${PRESETS[0].code}`));
  assert.equal(modelOf(HOLIDAY), modelOf(HOLIDAY));
});

test("every cabin fits every aircraft: seats within the limit, prices and fuel in reason", () => {
  for (const bare of STANDARD) for (const cabin of all().filter((_, at) => at % 7 === 0)) {
    const model = modelOf(withCabin(bare.id, codeOf(cabin)));
    const name = `${bare.id} ${codeOf(cabin)}`;
    assert.equal(model.seats, model.economy + model.business, name);
    assert.ok(model.seats > bare.seats * 0.3 && model.seats <= mostSeats(bare), `${name}: ${model.seats}`);
    assert.ok(model.price > bare.price * 0.8 && model.price < bare.price * 1.25, `${name}: ${model.price}`);
    const burn = (model.fuel * model.seats) / (bare.fuel * bare.seats);
    assert.ok(burn > 0.8 && burn < 1.1, `${name}: ${burn}`);
    assert.ok(refitCost(model) > 0.2);
  }
});

test("more legroom means fewer seats and more comfort, most of all on long flights", () => {
  const at = (legroom: number) => modelOf(withCabin("ax325", codeOf({ ...readCabin("30-10r-111")!, legroom })));
  for (let step = 1; step < LEGROOM.length; step += 1) {
    const [less, more] = [at(LEGROOM[step - 1]!), at(LEGROOM[step]!)];
    assert.ok(more.seats <= less.seats && comfortOf(more, 8) > comfortOf(less, 8));
  }
  assert.ok(comfortOf(at(34), 8) - comfortOf(at(28), 8) > comfortOf(at(34), 2) - comfortOf(at(28), 2));
  assert.equal(cabinOf(modelOf("ax325")).beds, true);
});

test("no cabin is the best everywhere", () => {
  const best = (from: string, to: string, id: string): string => {
    const at = placeOf(from)!;
    return [null, ...PRESETS.map(({ code }) => code)].map((code) => ({ code, profit: fly(at, placeOf(to)!, marketOf(at, placeOf(to)!), { model: modelOf(withCabin(id, code)), flights: 14, price: 1 }).profit }))
      .sort((one, two) => two.profit - one.profit)[0]!.code ?? "makers";
  };
  const winners = new Set([best("waw", "ber", "ax180"), best("waw", "lhr", "ax180"), best("waw", "mad", "ax180"), best("doh", "nyc", "ax325"), best("nyc", "bos", "ax325")]);
  assert.ok(winners.size >= 3, [...winners].join(", "));
  // The right one is worth having, and doesn't change what a route is.
  for (const [to, id] of [["lhr", "ax180"], ["mad", "ax180"], ["dxb", "ax180"]] as const) {
    const makers = tryOut(home, first, placeOf(to)!, id)!.profit;
    const most = Math.max(...all().filter((_, at) => at % 5 === 0).map((cabin) => tryOut(home, first, placeOf(to)!, withCabin(id, codeOf(cabin)))!.profit));
    assert.ok(most > makers && most - makers < 0.4, `${to}: ${makers} ${most}`);
  }
});

test("aircraft with different cabins are kept, flown and grounded side by side", () => {
  let state = rent(rich, HOLIDAY, 3).state!;
  state = buy(state, BUSINESS, 2).state!;
  assert.deepEqual([countOf(state, HOLIDAY), countOf(state, BUSINESS), countOf(state, "ax180")], [3, 2, 0]);
  assert.ok(Math.abs(rich.cash - state.cash - priceOf(state, BUSINESS) * 2 - modelOf(HOLIDAY).lease * 9) < 1e-9);
  state = plan(home, state, { to: "lhr", model: BUSINESS, flights: 7, price: 1 }).state!;
  assert.equal(plan(home, state, { to: "par", model: "ax180", flights: 1, price: 1 }).refused, "noHours");
  const grounded: State = { ...state, events: [{ kind: "grounded", until: 9, model: "ax180" }] };
  assert.ok(flying(grounded, "lhr", BUSINESS) < 1);
  const ordered = order(state, HOLIDAY, 3).state!;
  let later = ordered;
  for (let at = 0; at < 20; at += 1) later = pass(founding, home, { ...later, ask: null });
  assert.equal(countOf(later, HOLIDAY), 6);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(ordered))), ordered);
});

test("a new cabin takes the routes along, costs its price and brings no gain when sold", () => {
  let state = plan(home, buy(rich, "ax180", 2).state!, { to: "lhr", model: "ax180", flights: 20, price: 1 }).state!;
  state = { ...state, month: 40 };
  const cost = refitCost(modelOf(BUSINESS));
  const done = refit(home, state, "ax180", PRESETS[1].code, 2).state!;
  assert.ok(Math.abs(state.cash - done.cash - 2 * cost) < 1e-9);
  assert.deepEqual([done.routes[0]!.model, done.fleet.length, countOf(done, BUSINESS)], [BUSINESS, 1, 2]);
  // As old as before, and worth no more than was put in.
  assert.ok(worth(done) < worth(state) && resale(done, BUSINESS) < resale(state, "ax180") + cost);
  // Back and forth only costs money.
  assert.ok(worth(refit(home, done, BUSINESS, null, 2).state!) < worth(done));
  assert.equal(refit(home, { ...state, cash: 0 }, "ax180", PRESETS[1].code, 1).refused, "noMoney");
  for (const [code, count] of [[null, 1], ["x", 1], [PRESETS[1].code, 3]] as const) assert.equal(refit(home, state, "ax180", code, count).refused, "nothing");
  // One alone can't do the flights of two.
  const full = plan(home, state, { to: "lhr", model: "ax180", flights: 34, price: 1 }).state!;
  assert.equal(refit(home, full, "ax180", PRESETS[1].code, 1).refused, "inUse");
  const one = refit(home, state, "ax180", PRESETS[1].code, 1);
  assert.ok(one.state ? one.state.routes[0]!.model === "ax180" : one.refused === "inUse");
  assert.equal(part(home, rent(rich, HOLIDAY).state!, HOLIDAY, "return").state!.fleet.length, 0);
});

test("cabins are kept by name, read again safely, and forgotten", () => {
  let state = saveCabin(first, "  Our own ", "31-10r-110").state!;
  assert.deepEqual(state.cabins, [{ name: "Our own", code: "31-10r-110" }]);
  state = saveCabin(state, "Our own", "32-10r-110").state!;
  assert.deepEqual(state.cabins, [{ name: "Our own", code: "32-10r-110" }]);
  assert.equal(saveCabin(state, " ", "32-10r-110").refused, "nothing");
  assert.equal(saveCabin(state, "Bad", "no").refused, "nothing");
  for (let at = state.cabins.length; at < MOST_SAVED; at += 1) state = saveCabin(state, `Cabin ${at}`, "32-10r-110").state!;
  assert.equal(saveCabin(state, "One more", "32-10r-110").refused, "enough");
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(state))), state);
  assert.deepEqual(soundState(home, { ...first, cabins: undefined })!.cabins, []);
  assert.deepEqual(soundState(home, { ...first, cabins: [null, { name: "x", code: "bad" }, { name: 3, code: "32-10r-110" }] })!.cabins, []);
  const forgot = decide(founding, home, state, { do: "dropCabin", name: "Our own" }).state!;
  assert.equal(forgot.cabins.length, MOST_SAVED - 1);
  assert.equal(decide(founding, home, forgot, { do: "dropCabin", name: "Our own" }).refused, "nothing");
});

test("decisions about cabins are checked like any other", () => {
  const go = (decision: Parameters<typeof decide>[3]) => decide(founding, home, rich, decision);
  assert.equal(countOf(go({ do: "rent", model: HOLIDAY, count: 4 }).state!, HOLIDAY), 4);
  for (const count of [0, 11, 1.5]) assert.equal(go({ do: "buy", model: HOLIDAY, count }).refused, "nothing");
  assert.equal(go({ do: "rent", model: "ax180~33-10r-111" }).refused, "nothing");
  assert.equal(go({ do: "refit", model: "ax180", cabin: null, count: 1 }).refused, "nothing");
  assert.equal(go({ do: "order", model: BUSINESS, count: 2 }).state!.orders[0]!.model, BUSINESS);
});

test("an aircraft of your own takes any cabin too", () => {
  const design = suggest({ kind: "any", passengers: 215, distance: 4500, airport: "most", comfort: "dense" }, "thrifty").design;
  let state = develop(home, rich, design, 10).state!;
  while (state.project) state = pass(founding, home, { ...state, ask: null });
  const own = state.lines[0]!.model;
  const mine = withCabin(own, PRESETS[2].code);
  assert.ok(isOwn(mine) && priceOf(state, mine) < modelOf(mine).price);
  const flown = decide(founding, home, state, { do: "rent", model: mine }).state!;
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(flown)))!.fleet, flown.fleet);
});
