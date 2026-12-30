import assert from "node:assert/strict";
import { afterEach, test } from "vitest";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { marketIn } from "../../src/aviation/airline/economy.ts";
import { HARD_MONTHS, begin, borrow, forecast, lendable, newRate, rateOf, soundState, thinOf, type State } from "../../src/aviation/airline/game.ts";
import { goalsFor } from "../../src/aviation/airline/goals.ts";
import { COMING, STANDARD, modelOf, saleOf, sell, soldIn } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { TODAY, laterOf } from "../../src/aviation/airline/years.ts";
import { sensible } from "./player.ts";

afterEach(() => sell(STANDARD));
const played = sensible({ country: "de", city: "fra", backer: "own", extras: [] }, 3, 7919);
const { founding, home } = begin({ country: "de", city: "fra", backer: "own", extras: [] }, 5)!;

test("after today travel goes on growing, faster in young countries, until nobody can say", () => {
  const [from, lhr, los] = ["fra", "lhr", "los"].map((id) => placeOf(id)!) as [typeof home, typeof home, typeof home];
  for (let year = TODAY + 1; year <= 2050; year += 1) assert.ok(marketIn(from, lhr, year).people > marketIn(from, lhr, year - 1).people, `${year}`);
  assert.deepEqual(marketIn(from, lhr, 2051), marketIn(from, lhr, 2050));
  const grown = (to: typeof home): number => marketIn(from, to, 2050).people / marketIn(from, to, TODAY).people;
  assert.ok(grown(los) > grown(lhr) * 1.3);
  assert.ok(laterOf("jp", 2050) < 1 && laterOf("jp", TODAY) === 1);
});

test("new aircraft come after today, thriftier than those of today, and old ones go", () => {
  assert.ok(COMING.every(({ from }) => from! > TODAY));
  assert.equal(new Set([...STANDARD, ...COMING].map(({ name }) => name)).size, STANDARD.length + COMING.length);
  for (const model of COMING) {
    const like = STANDARD.filter(({ seats, range, aisles }) => aisles === model.aisles && seats >= model.seats * 0.8 && seats <= model.seats * 1.25 && range >= model.range * 0.7);
    assert.ok(like.every(({ fuel }) => fuel > model.fuel), model.name);
  }
  for (let year = TODAY; year <= 2060; year += 1) for (const [low, high, far] of [[60, 110, 1000], [130, 200, 5000], [240, 340, 10_000]] as const) {
    assert.ok(soldIn(year).some(({ seats, range }) => seats >= low && seats <= high && range >= far), `nothing of ${low} seats in ${year}`);
  }
  assert.equal(saleOf(modelOf("pr430")).until, 2032);
  // They join a list of the player's own as well, which itself has no end.
  sell([{ ...STANDARD[0]!, id: "mine", name: "Mine", from: undefined }]);
  assert.deepEqual(soldIn(2031).map(({ id }) => id), ["mine", "tg95", "cg80", "lr250"]);
});

test("an airline with little in the bank hears what hard times would do, one with enough doesn't", () => {
  const { state } = played;
  const poor = { ...state, cash: 1 };
  const thin = thinOf(founding, home, poor)!;
  assert.ok(thin.loss > 0 && thin.months < HARD_MONTHS);
  assert.equal(thinOf(founding, home, { ...state, cash: thin.keep + 1 }), null);
});

test("the bank lends an airline a part of what it takes in, for more interest", () => {
  const { state } = played;
  assert.equal(lendable({ ...state, month: 11 }), 0);
  const most = lendable({ ...state, loan: 0 });
  assert.ok(most > 0);
  const free: State = { ...state, loan: 0, cash: 5 };
  assert.equal(borrow(founding, free, most + 1).refused, "nothing");
  assert.equal(decide(founding, home, free, { do: "borrow", sum: 1.5 }).refused, "nothing");
  const got = decide(founding, home, free, { do: "borrow", sum: most }).state!;
  assert.equal(got.cash, 5 + most);
  assert.equal(rateOf(founding, got), newRate(founding));
  assert.ok(lendable(got) < 1);
  assert.ok(Math.abs(forecast(founding, home, got).interest - (most * newRate(founding)) / 1200) < 1e-9);
  // Beside an older, cheaper loan the whole costs something between.
  const both = borrow(founding, { ...free, loan: 1 }, 1).state!;
  assert.ok(Math.abs(rateOf(founding, both) - (founding.backer.interest + newRate(founding)) / 2) < 1e-9);
  assert.equal(soundState(home, JSON.parse(JSON.stringify(both)))!.rate, both.rate);
  assert.equal(soundState(home, { ...both, rate: -4 })!.rate, undefined);
});

test("no goal asks for much more than the best year of late", () => {
  const { state } = played;
  const history = Array.from({ length: 36 }, (_, at) => ({ ...state.history.at(-1)!, month: at + 1, profit: at < 24 ? 4 : 1 }));
  for (let seed = 1; seed < 12; seed += 1) {
    const goals = goalsFor(home, { ...state, seed, history, month: 36 }, () => 0, { profit: 30, passengers: 1000 });
    for (const { kind, count } of goals) if (kind === "earned") assert.ok(count <= 2 * 48 + 10 && count > 12, `${count}`);
  }
});
