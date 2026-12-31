import assert from "node:assert/strict";
import { test } from "vitest";
import { begin, develop, forecast, giveUp, order, pass, rent, resale, soundState, worth, type State } from "../../src/aviation/airline/game.ts";
import { factoryCost } from "../../src/aviation/airline/factory.ts";
import { FACTORY } from "./all-open.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { OWN_UPKEEP, fly, marketOf } from "../../src/aviation/airline/economy.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { FIRST, PARTS, START, getsOf, lineNow, marginOf, isOwn, READY, readyDesign, priceOf, study, type Study } from "../../src/aviation/airline/makers.ts";
import { shareWorth, sortOf } from "../../src/aviation/airline/progress.ts";
import { TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { STYLES, suggest } from "../../src/aviation/design/suggest.ts";

const { founding, home, state: bare } = begin({ country: "pl", city: "waw", backer: "investors", extras: [] }, 4)!;
const first: State = { ...bare, factory: FACTORY };
const rich = (cash = 5000): State => ({ ...first, cash });
const later = (state: State, months: number): State => { let next = state; for (let at = 0; at < months; at += 1) next = pass(founding, home, { ...next, ask: null }); return next; };
const good = suggest({ kind: "any", passengers: 215, distance: 4500, airport: "most", comfort: "dense" }, STYLES[0]!).design;
const near = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-6, `${one} is not ${two}`);

test("aircraft ordered early cost less, come later and are paid in two goes", () => {
  const state = order(rich(), "ax220", 3).state!;
  const { price, paid, due } = state.orders[0]!;
  assert.ok(price < modelOf("ax220").price * 0.8);
  near(paid, price * 3 * FIRST);
  near(5000 - state.cash, paid);
  assert.equal(later(state, due - 1).fleet.length, 0);
  const come = later(state, due + 5);
  assert.equal(come.fleet[0]!.owned, 3);
  assert.equal(come.orders.length, 0);
  const plain = later(rich(), due + 5);
  // The office costs a little more with aircraft to look after.
  const cost = plain.cash - come.cash;
  assert.ok(cost >= price * 3 - 1e-6 && cost < price * 3 + 2, `${cost}`);
  assert.ok(resale(come, "ax220") < price, "sold again for more than they cost");
});

test("who can't pay for them loses the first money, and is not in debt for it", () => {
  const ordered = order(rich(), "ax220", 6).state!;
  const poor = later({ ...ordered, cash: 60 }, 18);
  assert.equal(poor.orders.length, 0);
  assert.ok((poor.fleet[0]?.owned ?? 0) < 6);
  assert.ok(poor.cash >= 0);
  assert.ok(poor.news.some(({ kind }) => kind === "unpaid"));
  assert.equal(order(rich(1), "ax220", 1).refused, "noMoney");
  assert.equal(order(rich(1e6), "ax220", 21).refused, "enough");
});

test("putting money into the new company is worth more with every aircraft it finishes", () => {
  assert.equal(shareWorth(first), 0);
  const some: State = { ...rich(), steps: ["company", "small"] };
  assert.ok(shareWorth(some) > 5);
  assert.ok(Math.abs(worth(some, "pl") - 5000 - shareWorth(some) - factoryCost(some)) < 1e-6);
  const done = later({ ...develop(home, some, readyDesign("small")!, 10).state! }, 45);
  assert.equal(done.lines.length, 1);
  assert.ok(shareWorth(done) > shareWorth(some) * 1.8);
});

test("the company has aircraft ready in every year, and they are much better than those on sale", () => {
  for (const year of [1960, 1970, 1985, 2000, 2026]) for (const kind of READY) {
    const design = readyDesign(kind, year);
    assert.ok(design, `${kind} in ${year}`);
    for (const country of ["pl", "qa", "cn"]) {
      const made = study(design, country, year) as Study;
      assert.equal(typeof made, "object");
      assert.ok(made.better > 1.1, `${kind} ${year}: ${made.better}`);
      assert.equal(sortOf(made), kind);
    }
  }
});

test("an aircraft of your own is developed, sold to others and cheap for you", () => {
  const made = study(good, "pl") as Study;
  const state = develop(home, rich(), good, 10).state!;
  near(rich().cash - state.cash, made.cost * 0.1 * START);
  assert.equal(develop(home, state, TEMPLATES.wide, 10).refused, "busy");
  const month = forecast(founding, home, state);
  assert.ok(month.develop > 0);
  near(month.cash, state.cash + month.profit - month.develop);
  // Money put into it is not lost while it is being built.
  assert.ok(Math.abs(worth(state, "pl") - worth(rich(), "pl")) < 1e-6);
  const done = later(state, made.months + 9);
  assert.equal(done.project, null);
  const id = done.lines[0]!.model;
  assert.ok(isOwn(id));
  assert.equal(modelOf(id).country, "pl");
  assert.ok(priceOf(done, id) < modelOf(id).price * 0.85);
  assert.equal(rent(done, id).state!.fleet[0]!.model, id);
  const sold = later(done, 24);
  assert.ok(sold.lines[0]!.sold > 50);
  assert.ok(sold.history.at(-1)!.makers > 0);
  // The one who drew it gets more than its part, and repairs it for less.
  const { sold: count, income } = lineNow(done, done.lines[0]!, "pl");
  assert.ok(getsOf(10) > 10 && count > 0);
  near(income, (count * marginOf(made) * getsOf(10)) / 100);
  const to = placeOf("mad")!;
  const model = modelOf(id);
  const repairs = (each: typeof model): number => fly(home, to, marketOf(home, to), { model: each, flights: 7, price: 1 }).upkeep;
  near(repairs(model) / repairs({ ...model, id: "somebody's" }), OWN_UPKEEP);
  assert.equal(develop(home, done, good, 10).refused, "already");
  assert.equal(giveUp(state).project, null);
});

test("a good drawing sells and pays back in some years; a poor one takes far longer", () => {
  const back = (made: Study): number => made.cost / (made.rate * (made.model.price - made.unit));
  const best = study(good, "pl") as Study;
  const poor = study({ ...TEMPLATES.narrow, pitch: 36, businessRows: 14, distance: 2000 }, "pl") as Study;
  assert.ok(best.better > 1.2 && poor.better < 0.95, `${best.better} ${poor.better}`);
  assert.ok(back(best) > 8 && back(best) < 40, `${back(best)}`);
  assert.ok(back(poor) > back(best) * 2, `${back(poor)}`);
  assert.equal(typeof study({ ...TEMPLATES.narrow, engines: 2, engine: "own", ownThrust: 50, length: 80 }, "pl"), "string");
  // What the designer says about how many are built changes nothing.
  assert.equal((study({ ...good, fleet: 3000 }, "pl") as Study).unit, best.unit);
  assert.ok(PARTS.includes(2));
  // One that keeps the name of an aircraft in the shop is told apart.
  assert.equal((study({ ...good, name: "Aurora AX-220" }, "pl") as Study).model.name, "Aurora AX-220 2");
});

test("kept and read again it is the same airline, and a broken one falls back", () => {
  let state = order(rich(20000), "cg72", 3).state!;
  state = later(develop(home, state, good, 5).state!, 45);
  state = rent(state, state.lines[0]!.model).state!;
  state = develop(home, state, TEMPLATES.regional, 2).state!;
  const read = soundState(home, JSON.parse(JSON.stringify(state)))!;
  assert.deepEqual(read, state);
  assert.deepEqual(later(read, 6), later(state, 6));
  const { orders: _, project: ___, lines: ____, ...old } = { ...rich(), fleet: [{ model: "ax220", owned: 1, rented: 1 }] };
  const kept = soundState(home, old)!;
  assert.deepEqual([kept.orders, kept.project, kept.lines], [[], null, []]);
  // Parts of makers from before are paid back once.
  const back = soundState(home, { ...rich(), stakes: [{ maker: "Sabia", part: 10, base: 400 }, null, { maker: 3 }] })!;
  assert.equal(back.cash, 5040);
  assert.equal(soundState(home, back)!.cash, 5040);
  assert.ok(resale(kept, "ax220") > 0);
  assert.deepEqual(soundState(home, { ...rich(), lines: [{ design: 3 }], orders: [null], project: { design: {} } })!.lines, []);
});
