import assert from "node:assert/strict";
import { test } from "vitest";
import { begin, buy, develop, forecast, giveUp, order, pass, rent, resale, share, soundState, worth, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { OWN_UPKEEP, fly, marketOf } from "../../src/aviation/airline/economy.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { FIRST, MOST_PART, PARTS, START, fortuneOf, getsOf, lineNow, marginOf, isOwn, leaseOf, makerWorth, makersNow, partOf, priceOf, study, type Study } from "../../src/aviation/airline/makers.ts";
import { TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { STYLES, suggest } from "../../src/aviation/design/suggest.ts";

const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "investors", extras: [] }, 4)!;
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

test("a part of a maker makes its aircraft cheaper and pays out; selling it again brings no gain", () => {
  let state = rich(20000);
  for (let part = 5; part <= MOST_PART; part += 5) state = share(state, "Aurora", "buy").state!;
  assert.equal(partOf(state, "Aurora"), MOST_PART);
  assert.equal(share(state, "Aurora", "buy").refused, "enough");
  assert.ok(priceOf(state, "ax220") < modelOf("ax220").price * 0.9);
  near(priceOf(state, "pr178"), modelOf("pr178").price);
  assert.ok(leaseOf(state, "ax220") < modelOf("ax220").lease);
  assert.ok(forecast(founding, home, state).makers > 0);
  let sold = state;
  for (let part = MOST_PART; part > 0; part -= 5) sold = share(sold, "Aurora", "sell").state!;
  assert.equal(sold.stakes.length, 0);
  assert.ok(sold.cash < 20000);
  assert.equal(share(sold, "Aurora", "sell").refused, "nothing");
  // Bought cheaply through the part and sold at once: a loss all the same.
  const bought = buy(state, "ax220").state!;
  assert.ok(resale(bought, "ax220") < state.cash - bought.cash);
});

test("makers grow a little on the whole, but any one can lose half", () => {
  const ends = Array.from({ length: 500 }, (_, at) => { const seed = Math.imul(at, 2654435761) >>> 0; return fortuneOf(seed, "Prairie", 96).worth / fortuneOf(seed, "Prairie", 48).worth; }).sort((one, two) => one - two);
  const mean = ends.reduce((sum, each) => sum + each, 0) / ends.length;
  assert.ok(mean > 1 && mean < 1.35, `mean ${mean}`);
  assert.ok(ends[50]! < 0.75 && ends[450]! > 1.4);
  for (const maker of makersNow(first)) assert.ok(makerWorth(first, maker) > 100);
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
  assert.ok(Math.abs(worth(state, "pl") - 5000) < 1e-6);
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

test("a good drawing sells and pays back in some years; a poor one never does", () => {
  const back = (made: Study): number => made.cost / (made.rate * (made.model.price - made.unit));
  const best = study(good, "pl") as Study;
  const poor = study({ ...TEMPLATES.narrow, pitch: 36, businessRows: 14, distance: 2000 }, "pl") as Study;
  assert.ok(best.better > 1 && poor.better < 0.85, `${best.better} ${poor.better}`);
  assert.ok(back(best) > 24 && back(best) < 60, `${back(best)}`);
  assert.ok(back(poor) > 90, `${back(poor)}`);
  assert.equal(typeof study({ ...TEMPLATES.narrow, engines: 2, engine: "own", ownThrust: 50, length: 80 }, "pl"), "string");
  // What the designer says about how many are built changes nothing.
  assert.equal((study({ ...good, fleet: 3000 }, "pl") as Study).unit, best.unit);
  assert.ok(PARTS.includes(2));
  // One that keeps the name of an aircraft in the shop is told apart.
  assert.equal((study({ ...good, name: "Aurora AX-220" }, "pl") as Study).model.name, "Aurora AX-220 2");
});

test("kept and read again it is the same airline, and a broken one falls back", () => {
  let state = order(rich(20000), "cg72", 3).state!;
  state = share(state, "Sabia", "buy").state!;
  state = later(develop(home, state, good, 5).state!, 45);
  state = rent(state, state.lines[0]!.model).state!;
  state = develop(home, state, TEMPLATES.regional, 2).state!;
  const read = soundState(home, JSON.parse(JSON.stringify(state)))!;
  assert.deepEqual(read, state);
  assert.deepEqual(later(read, 6), later(state, 6));
  const { orders: _, stakes: __, project: ___, lines: ____, ...old } = { ...rich(), fleet: [{ model: "ax220", owned: 1, rented: 1 }] };
  const kept = soundState(home, old)!;
  assert.deepEqual([kept.orders, kept.stakes, kept.project, kept.lines], [[], [], null, []]);
  assert.ok(resale(kept, "ax220") > 0);
  assert.deepEqual(soundState(home, { ...rich(), lines: [{ design: 3 }], stakes: "x", orders: [null], project: { design: {} } })!.lines, []);
});
