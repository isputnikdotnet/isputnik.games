import assert from "node:assert/strict";
import { afterEach, test } from "vitest";
import { TOLD, YOUNG, rentedAge, usedNow, usedUntil, valueAt, wearAt } from "../../src/aviation/airline/ageing.ts";
import { decide, YEAR, type Decision } from "../../src/aviation/airline/decisions.ts";
import { ageOf, agedCost, begin, buy, countOf, forecast, pass, plan, rent, resale, resultOf, soundState, tryOut, usedFor, wearOf, type State } from "../../src/aviation/airline/game.ts";
import { writeAircraft } from "../../src/aviation/airline/lists.ts";
import { STANDARD, modelOf } from "../../src/aviation/airline/market.ts";
import { NO_LISTS, putInUse } from "../../src/aviation/airline/own-lists.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";

afterEach(() => { putInUse(NO_LISTS); });
const today = begin({ country: "de", city: "fra", backer: "fund", extras: [] }, 77)!;
const early = begin({ country: "de", city: "fra", backer: "fund", extras: [], year: 1960 }, 77)!;
const london = { to: "lhr", flights: 7, price: 1 };
const play = (state: State, decision: Decision, at = today) => decide(at.founding, at.home, state, decision);

test("repairs get dearer after five years, and the worth falls all the time", () => {
  assert.equal(wearAt(0), 1);
  assert.equal(wearAt(YOUNG), 1);
  assert.equal(wearAt(25), 2);
  for (let age = 0; age < 40; age += 1) {
    assert.ok(wearAt(age + 1) >= wearAt(age));
    assert.ok(valueAt(age + 1) <= valueAt(age) && valueAt(age) > 0);
  }
});

test("an old aircraft of its own earns less, a rented one stays young", () => {
  const { home, state } = today;
  const flying = plan(home, buy(state, "ax180").state!, { ...london, model: "ax180" }).state!;
  const later = { ...flying, month: 240 };
  assert.equal(ageOf(later, "ax180"), 20);
  const [now, then] = [flying, later].map((each) => resultOf(home, each, each.routes[0]!, 1));
  assert.ok(then!.upkeep > now!.upkeep * 1.6);
  assert.ok(Math.abs((then!.upkeep - now!.upkeep) / 1e6 - agedCost(home, later, "ax180")) < 0.05);
  // One that is still sold in twenty years.
  const rented = { ...plan(home, rent(state, "ax145").state!, { ...london, model: "ax145" }).state!, month: 240 };
  assert.equal(wearOf(rented, "ax145"), 1);
  assert.equal(agedCost(home, rented, "ax145"), 0);
  assert.ok(resale(later, "ax180") < resale(flying, "ax180") / 3);
});

test("rented aircraft get old once nobody builds them any more", () => {
  const last = modelOf("pr95").until!;
  const at = (year: number) => rentedAge({ began: 1960, month: (year - 1960) * 12 }, "pr95");
  assert.equal(at(1960), 0);
  assert.equal(at(last + 1), 0);
  assert.equal(at(last + 11), 10);
});

test("the used aircraft for sale are the same until the next ones come", () => {
  const { home } = today;
  for (const { state } of [today, early]) for (let month = 0; month < 300; month += 3) {
    const at = (month: number) => usedFor(home, { ...state, month });
    const offers = at(month);
    assert.deepEqual(at(month + 1), offers);
    assert.equal(usedUntil({ month }), 3);
    assert.equal(new Set(offers.map(({ model }) => model)).size, offers.length);
    for (const { model, age, price } of offers) {
      const { price: fresh, runway, from } = modelOf(model);
      assert.ok(price < fresh && price > 0 && runway <= home.runway);
      assert.ok(state.began + Math.floor(month / 12) - age >= from!, `${model} is older than the first one`);
    }
  }
  // Nearly always there is something to look at, in 1960 too.
  const empty = Array.from({ length: 100 }, (_, seed) => usedNow({ began: 1960, month: 0, seed, taken: [] }, home.runway).length).filter((count) => !count).length;
  assert.ok(empty < 5, `${empty} of 100 have none`);
});

test("a used aircraft is bought with its age, once for each there is, and never sold for more", () => {
  const { home, state } = today;
  const offer = usedFor(home, state)[0]!;
  let next = { ...state, cash: 1000 };
  for (let left = offer.count; left > 0; left -= 1) {
    next = play(next, { do: "used", key: offer.key }).state!;
    assert.equal(ageOf(next, offer.model), offer.age);
    assert.ok(resale(next, offer.model) < offer.price);
  }
  assert.equal(countOf(next, offer.model), offer.count);
  assert.ok(Math.abs(next.cash - (1000 - offer.count * offer.price)) < 1e-9);
  assert.equal(play(next, { do: "used", key: offer.key }).refused, "nothing");
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(next)))!.taken, next.taken);
  assert.equal(play({ ...state, cash: 0 }, { do: "used", key: offer.key }).refused, "noMoney");
  assert.equal(play({ ...state, month: 3 }, { do: "used", key: offer.key }).refused, "nothing");
});

test("a list of the player's own keeps the game's older aircraft out of an airline of today", () => {
  putInUse({ aircraft: writeAircraft([{ ...STANDARD[13]!, id: "mine", name: "Mine", maker: "Me", from: undefined, until: undefined }]), airlines: null, old: null });
  for (let month = 0; month < 60; month += 3) for (const { model } of usedNow({ began: 2026, month, seed: 5, taken: [] }, 4000)) assert.equal(model, "mine");
});

test("trying a used aircraft counts its repairs and no rent", () => {
  const { home, state } = today;
  const to = placeOf("lhr")!;
  const [rented, young, old] = [undefined, 2, 20].map((age) => tryOut(home, state, to, "ax180", home, age)!.profit);
  assert.ok(young! > old! && Math.abs(young! - rented! - modelOf("ax180").lease) < 1e-9);
});

test("the player hears when aircraft get old, once for each age", () => {
  const { founding, home, state } = today;
  let next: State = { ...buy(state, "ax180").state!, month: TOLD[0] * 12 - 4, cash: 900 };
  for (let at = 0; at < 8; at += 1) next = { ...pass(founding, home, { ...next, ask: null }), closed: false };
  assert.deepEqual(next.news.filter(({ kind }) => kind === "aged").map(({ month, count }) => [month, count]), [[TOLD[0] * 12, TOLD[0]]]);
});

test("a whole year goes by unless the player is needed", () => {
  const { founding, home, state } = today;
  const flying = plan(home, rent(state, "ax180").state!, { ...london, model: "ax180" }).state!;
  assert.equal(play(flying, { do: "pass", months: YEAR }).refused, "nothing");
  let quiet = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    const next = play({ ...flying, seed }, { do: "pass", months: YEAR, through: true }).state!;
    if (next.month === YEAR) quiet += 1;
    else assert.ok(next.ask || next.news.some(({ month }) => month === next.month), `stopped in month ${next.month} for nothing`);
    // The same as month by month.
    let slow: State = { ...flying, seed };
    while (slow.month < next.month) slow = pass(founding, home, slow);
    assert.deepEqual(next, slow);
  }
  assert.ok(quiet < 30);
  // It stops before the money is gone, not in debt.
  const poor = play({ ...rent(state, "ax370", 3).state!, cash: 14 }, { do: "pass", months: YEAR, through: true }).state!;
  assert.ok(poor.month < YEAR && poor.cash >= 0 && forecast(founding, home, poor).cash < 0);
});
