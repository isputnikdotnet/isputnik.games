import assert from "node:assert/strict";
import { test } from "vitest";
import { LEGROOM, MOST_SAVED, PRESETS, SHARES, CABIN_CLASSES, PRESETS_BEFORE, RENTED_PART, appealOf, ratingOf, bareOf, couldHave, cabinIn, cabinOf, codeOf, comfortOf, mostSeats, readCabin, refitCost, withCabin, type Cabin } from "../../src/aviation/airline/cabins.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { fly, marketOf } from "../../src/aviation/airline/economy.ts";
import { flying } from "../../src/aviation/airline/events.ts";
import { bestCabin, buy, countOf, develop, hints, idleHint, idleNow, order, part, pass, plan, refit, refitPrice, rent, resale, saveCabin, soundState, tryOut, worth, type State } from "../../src/aviation/airline/game.ts";
import { begin } from "./all-open.ts";
import { isOwn, leaseOf, priceOf } from "../../src/aviation/airline/makers.ts";
import { DEPOSIT, STANDARD, isModel, modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";

const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "fund", extras: [] }, 5)!;
const rich: State = { ...first, cash: 5000 };
const HOLIDAY = withCabin("ax180", PRESETS[0].code);
const BUSINESS = withCabin("ax180", PRESETS[1].code);
const all = (): Cabin[] => LEGROOM.flatMap((legroom) => SHARES.flatMap((share) => [false, true].flatMap((beds) => ([0, 1, 2] as const).flatMap((screens) => [false, true].flatMap((wifi) => ([0, 1, 2] as const).map((food) => ({ legroom, share, beds, screens, wifi, food })))))));

test("a cabin is written as a code and read again; nonsense is not", () => {
  for (const cabin of all()) assert.deepEqual(readCabin(codeOf(cabin)), cabin);
  for (const code of ["", "30-10r-11", "33-10r-111", "30-11r-111", "30-05r-111", "30-10x-111", "30-10r-411", null, 7]) assert.equal(readCabin(code), null, String(code));
  assert.deepEqual([bareOf(HOLIDAY), cabinIn(HOLIDAY), cabinIn("ax180"), withCabin(HOLIDAY, null)], ["ax180", PRESETS[0].code, null, "ax180"]);
  assert.ok(isModel(HOLIDAY) && !isModel("ax180~") && !isModel("ax180~x") && !isModel(`nothing~${PRESETS[0].code}`));
  assert.equal(modelOf(HOLIDAY), modelOf(HOLIDAY));
});

test("seat types, power, light and doors are kept in the code, cost money and are liked", () => {
  const plain = readCabin("31-20b-211")!;
  const with_ = (patch: Partial<Cabin>) => modelOf(withCabin("ax325", codeOf({ ...plain, ...patch })));
  const usual = with_({});
  for (const patch of [{ seat: "soft" }, { power: 1 }, { power: 2 }, { light: 1 }, { light: 2 }, { doors: true }, { screens: 3 }, { seat: "slim", power: 2, light: 1, doors: true, first: 4 }] as Partial<Cabin>[]) {
    assert.deepEqual(readCabin(codeOf({ ...plain, ...patch })), { ...plain, ...patch });
    if (!patch.seat) assert.ok(refitCost(with_(patch)) > refitCost(usual), JSON.stringify(patch));
    if (!patch.doors) assert.ok(comfortOf(with_(patch), 8) > comfortOf(usual, 8), JSON.stringify(patch));
  }
  // A slim seat gives more seats and less comfort, a soft one the other way round.
  assert.ok(with_({ seat: "slim" }).economy > usual.economy && usual.economy > with_({ seat: "soft" }).economy);
  assert.ok(comfortOf(with_({ seat: "slim" }), 8) < comfortOf(usual, 8));
  // A door takes room; people pay for it on a long flight only.
  assert.ok(with_({ doors: true }).business < usual.business);
  assert.ok(appealOf(with_({ doors: true }), 9, 7000).rich > appealOf(usual, 9, 7000).rich && appealOf(with_({ doors: true }), 1, 500).rich === appealOf(usual, 1, 500).rich);
  // Economy plus: fewer seats, dearer tickets. On a long flight it pays, and its spare seats aren't lost.
  const roomy = with_({ plus: 20 });
  assert.ok(roomy.plus! > 10 && roomy.seats < usual.seats && roomy.seats === roomy.economy + roomy.plus! + roomy.business);
  const [from, to] = [placeOf("fra")!, placeOf("nyc")!];
  const flown = (model: typeof usual, people: number) => fly(from, to, { ...marketOf(from, to), people }, { model, flights: 14, price: 1 });
  assert.ok(flown(roomy, 20000).profit > flown(usual, 20000).profit && flown(roomy, 900).passengers > flown(usual, 900).passengers * 0.95);
  assert.deepEqual(readCabin("31-20b-211-xsu2l1dp3"), { ...plain, seat: "slim", power: 2, light: 1, doors: true, plus: 30 });
  for (const cabin of [plain, { ...plain, seat: "soft", power: 2, light: 2, doors: true, screens: 3 } as Cabin]) for (const key of ["seat", "sleep"] as const) {
    const rated = CABIN_CLASSES.map((kind) => ratingOf(cabin, kind)[key]);
    assert.ok(rated.every((value, at) => value >= 1 && value <= 10 && (!at || value < rated[at - 1]!)), `${key} ${rated.join(" ")}`);
  }
  // Only beds have doors, and empty or mixed-up endings are no cabins.
  for (const code of ["31-20r-211-xd", "31-20b-211-x", "31-20b-211-xl1u1", "31-20b-211-xu3", "31-20b-411"]) assert.equal(readCabin(code), null, code);
  assert.ok(couldHave("31-20b-211-xu1l1", 2012) && !couldHave("31-20b-211-xd", 2012) && !couldHave("31-20b-311", 2012) && !couldHave("31-20b-201-xl1", 2000));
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
    const most = bestCabin(home, first, placeOf(to)!, id)!.profit;
    assert.ok(most > makers && most - makers < 0.4, `${to}: ${makers} ${most}`);
  }
});

test("the best cabin for a route is found, beats every ready one, and is not all there is", () => {
  const found = new Set<string>();
  for (const [to, id] of [["fra", "sb136"], ["lhr", "ax180"], ["mad", "ax180"], ["dxb", "ax145"], ["nyc", "pr248"], ["del", "pr248"]] as const) {
    const at = placeOf(to)!;
    const best = bestCabin(home, first, at, id)!;
    const earns = (code: string | null) => tryOut(home, first, at, withCabin(id, code))!.profit;
    for (const code of [null, ...PRESETS.map((each) => each.code)]) assert.ok(best.profit >= earns(code), `${to} ${code}`);
    assert.equal(best.profit, earns(best.code));
    // Everything at once costs more than it brings.
    assert.ok(best.profit > earns("34-30b-312-4f-xou2l2dp2") + 0.05, `${to}: ${best.profit}`);
    found.add(best.code ?? "");
  }
  assert.ok(found.size >= 4, [...found].join(" "));
  // One the airline has is kept when it earns nearly as much, and not when it doesn't.
  const [good, poor] = ["31-15r-111-xu1l1p1", "28-0r-000"];
  const mad = placeOf("mad")!;
  assert.equal(bestCabin(home, first, mad, "ax180", home, [poor, good])!.code, good);
  assert.notEqual(bestCabin(home, first, mad, "ax180", home, [poor])!.code, poor);
  // On a route it flies, only the cabin that is there can help.
  const there = plan(home, rent(rich, HOLIDAY).state!, { to: "mad", model: HOLIDAY, flights: 3, price: 1 }).state!;
  assert.equal(bestCabin(home, there, mad, "ax180", home, ["32-10r-102-xu1l1p1", cabinIn(HOLIDAY)])!.code, cabinIn(HOLIDAY));
  // Another year has other cabins.
  const then: State = { ...first, began: 1985 };
  assert.ok(couldHave(bestCabin(home, then, placeOf("lhr")!, "ax180")!.code, 1985));
  for (const { code } of PRESETS_BEFORE) assert.ok(readCabin(code));
});

test("a rented aircraft gets a new cabin for less than renting another", () => {
  for (const { id } of STANDARD) for (const { code } of PRESETS) {
    const state = rent(rich, id).state!;
    const price = refitPrice(state, id, code, 1);
    assert.ok(price > 0 && price <= leaseOf(state, withCabin(id, code)) * DEPOSIT + 1e-9, `${id} ${code}`);
    assert.ok(price <= refitCost(modelOf(withCabin(id, code))) * RENTED_PART + 1e-9);
    assert.ok(Math.abs(state.cash - refit(home, state, id, code, 1).state!.cash - price) < 1e-9);
  }
  // Its own come first, at the full price.
  const mixed = rent(buy(rich, "ax180", 1).state!, "ax180", 1).state!;
  const code = PRESETS[1].code;
  assert.ok(Math.abs(refitPrice(mixed, "ax180", code, 2) - refitPrice(mixed, "ax180", code, 1) - refitPrice(rent(rich, "ax180").state!, "ax180", code, 1)) < 1e-9);
  assert.equal(refitPrice(mixed, "ax180", code, 1), refitCost(modelOf(withCabin("ax180", code))));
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

test("a cabin is named when it is rented, once, and only while there is room", () => {
  const code = "31-15r-101-xu1l1p1";
  const go = (state: State, decision: Parameters<typeof decide>[3]): State => decide(founding, home, state, decision).state!;
  const once = go(rich, { do: "rent", model: withCabin("ax180", code), name: "Best: Madrid" });
  assert.deepEqual(once.cabins, [{ name: "Best: Madrid", code }]);
  assert.deepEqual(go(once, { do: "rent", model: withCabin("ax145", code), name: "Best: Rome" }).cabins, once.cabins);
  // Another cabin never takes a name away.
  assert.deepEqual(go(once, { do: "buy", model: HOLIDAY, name: "Best: Madrid" }).cabins.map(({ name }) => name), ["Best: Madrid", "Best: Madrid 2"]);
  assert.deepEqual(go(rich, { do: "rent", model: "ax180", name: "Best: Madrid" }).cabins, []);
  const full: State = { ...rich, cabins: Array.from({ length: MOST_SAVED }, (_, at) => ({ name: `C${at}`, code: "32-10r-110" })) };
  assert.equal(go(full, { do: "rent", model: withCabin("ax180", code), name: "Best: Madrid" }).cabins.length, MOST_SAVED);
  const changed = go(once, { do: "refit", model: withCabin("ax180", code), cabin: "32-15r-111", count: 1, name: "Best: London" });
  assert.equal(changed.cabins.length, 2);
});

test("aircraft that stand idle are told apart, with what they could do", () => {
  const two = rent(rich, "ax180", 2).state!;
  assert.deepEqual(idleNow(home, two), [{ model: "ax180", count: 2 }]);
  const busyOne = plan(home, two, { to: "lhr", model: "ax180", flights: 7, price: 1 }).state!;
  assert.deepEqual(idleNow(home, busyOne), [{ model: "ax180", count: 1 }]);
  assert.ok(idleHint(home, busyOne, "ax180")!.profit > 0);
  // One press opens what the advice says, and the aircraft is busy.
  const could = idleHint(home, busyOne, "ax180")!;
  const open = decide(founding, home, busyOne, { do: "fillIdle", model: "ax180" }).state!;
  assert.deepEqual(idleNow(home, open), []);
  assert.equal(open.routes.length, 1 + could.now.filter((each) => each === 0).length);
  could.to.forEach((to, at) => assert.equal(open.routes.find((each) => each.to === to)!.flights, could.now[at]! + could.flights[at]!));
  assert.equal(decide(founding, home, open, { do: "fillIdle", model: "ax180" }).refused, "nothing");
  assert.equal(decide(founding, home, { ...busyOne, cash: 0.1 }, { do: "fillIdle", model: "ax180" }).refused, "noMoney");
  assert.ok(hints(home, busyOne).every(({ model }) => bareOf(model) !== "ax180"));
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
