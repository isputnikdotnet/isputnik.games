import assert from "node:assert/strict";
import { test } from "vitest";
import { askedIn } from "../../src/aviation/airline/founding.ts";
import { fly, marketOf } from "../../src/aviation/airline/economy.ts";
import { OPENING, PATIENCE, barred, begin, busy, buy, drop, forecast, most, outlook, part, pass, plan, progress, rent, repay, soundState, worth, type State } from "../../src/aviation/airline/game.ts";
import { DEPOSIT, EARLIER, MODELS, modelOf, soldIn } from "../../src/aviation/airline/market.ts";
import { PLACES, distance, mayFly, placeOf } from "../../src/aviation/airline/places.ts";
import { STARTS, TODAY } from "../../src/aviation/airline/years.ts";
import { COUNTRIES } from "../../src/aviation/airline/world.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import { HOURS } from "../../src/aviation/airline/economy.ts";

const at = (id: string) => placeOf(id)!;
const near = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-6, `${one} is not ${two}`);

test("the makers' aircraft are sound, and none is better than another at everything", () => {
  const all = [...EARLIER, ...MODELS];
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
  assert.equal(new Set(all.map(({ name }) => name)).size, all.length);
  for (const model of all) {
    assert.deepEqual(evaluate(model.design).findings.filter(({ severity }) => severity === "error"), [], model.name);
    // Only against those sold in the same year.
    const years = Array.from({ length: TODAY - 1959 }, (_, at) => 1960 + at).filter((year) => soldIn(year).includes(model));
    for (const other of new Set(years.flatMap(soldIn))) if (other !== model) assert.ok(!(other.seats >= model.seats && other.range >= model.range && other.runway <= model.runway && other.fuel <= model.fuel && other.price <= model.price), `${other.name} beats ${model.name}`);
  }
});

test("distances and closed skies", () => {
  assert.ok(Math.abs(distance(at("nyc"), at("lhr")) - 5540) < 40);
  assert.ok(Math.abs(distance(at("syd"), at("akl")) - 2160) < 40);
  assert.equal(new Set(PLACES.map(({ airport }) => airport)).size, PLACES.length);
  for (const one of COUNTRIES) for (const two of COUNTRIES) assert.equal(mayFly(one.id, two.id), mayFly(two.id, one.id));
  assert.ok(!mayFly("by", "pl") && !mayFly("pl", "by") && mayFly("by", "ru") && mayFly("de", "fr"));
});

test("a dearer ticket sells less, more flights sell more, and there is a best price", () => {
  const market = marketOf(at("mad"), at("lhr"));
  const by = (flights: number, price: number) => fly(at("mad"), at("lhr"), market, { model: modelOf("ax220"), flights, price });
  assert.ok(by(14, 1.3).passengers < by(14, 1).passengers);
  assert.ok(by(28, 1).passengers > by(14, 1).passengers);
  assert.ok(by(14, 1).load <= 1 && by(14, 0.6).load <= 0.95);
  const profits = [0.6, 0.8, 1, 1.2, 1.6].map((price) => by(14, price).profit);
  const best = profits.indexOf(Math.max(...profits));
  assert.ok(best > 0 && best < 4, profits.map(Math.round).join());
});

test("promises can be kept from every country's cities", () => {
  for (const year of STARTS) for (const country of COUNTRIES) for (const { pledges, extras } of country.backers) for (const pledge of [...pledges, ...extras.map((extra) => extra.pledge)].map((each) => askedIn(each, country.cities[0]!, year))) {
    const home = at(country.cities[0]!.id);
    const open = PLACES.filter((to) => to.id !== home.id && soldIn(year + pledge.year - 1).some(({ id }) => !barred(home, to, id)));
    if (pledge.kind === "abroad") assert.ok(new Set(open.filter((to) => to.country !== home.country).map((to) => to.country)).size >= pledge.count * 1.5, `${country.id} abroad ${pledge.count}`);
    if (pledge.kind === "homeCities") assert.ok(open.filter((to) => to.country === home.country).length >= pledge.count, `${country.id} home ${pledge.count}`);
    if (pledge.kind === "homeBuilt") assert.ok(soldIn(year).some((model) => model.country === country.id), `${country.id} builds nothing`);
  }
});

test("orders cost what they say and are refused when they can't be", () => {
  const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "own", extras: [] })!;
  assert.equal(buy(first, "ax525").refused, "noMoney");
  assert.equal(plan(home, first, { to: "gdn", model: "td90", flights: 7, price: 1 }).refused, "noHours");
  const one = rent(first, "td90").state!;
  near(one.cash, first.cash - modelOf("td90").lease * DEPOSIT);
  assert.equal(plan(home, one, { to: "syd", model: "td90", flights: 1, price: 1 }).refused, "tooFar");
  assert.equal(plan(home, one, { to: "waw", model: "td90", flights: 1, price: 1 }).refused, "nothing");
  const full = most(home, one, at("gdn"), "td90");
  assert.equal(plan(home, one, { to: "gdn", model: "td90", flights: full + 1, price: 1 }).refused, "noHours");
  const two = plan(home, one, { to: "gdn", model: "td90", flights: full, price: 1 }).state!;
  near(two.cash, one.cash - OPENING);
  assert.ok(busy(home, two, "td90") <= HOURS);
  assert.equal(part(home, two, "td90", "return").refused, "inUse");
  assert.equal(part(home, drop(two, "gdn"), "td90", "return").state!.fleet.length, 0);
  const paid = repay(two, 5).state!;
  near(paid.loan, two.loan - 5);
  near(worth(paid), worth(two));
  const month = pass(founding, home, two);
  near(month.cash, two.cash + month.history[0]!.profit);
  const { income, flying, rent: rented, office, interest, profit } = month.history[0]!;
  near(profit, income - flying - rented - office - interest);
  assert.ok(forecast(founding, home, { ...month, month: 12 }).income > forecast(founding, home, two).income, "a route becomes known");
  assert.equal(progress(home, two, { kind: "homeCities", count: 4, year: 3 }).now, 1);
});

test("the bank closes an airline that stays in debt", () => {
  const { founding, home, state } = begin({ country: "pl", city: "waw", backer: "own", extras: [] })!;
  let now: State = { ...state, cash: 0 };
  for (let month = 1; month <= PATIENCE; month += 1) {
    assert.equal(now.closed, false);
    now = pass(founding, home, now);
  }
  assert.equal(now.closed, true);
  assert.equal(pass(founding, home, now), now);
  assert.equal(rent(now, "cg42").refused, "closed");
});

test("a kept airline comes back the same, and a broken one doesn't", () => {
  const { founding, home, state } = begin({ country: "se", city: "arn", backer: "investors", extras: [] })!;
  const flying = pass(founding, home, plan(home, rent(state, "lr168").state!, { to: "got", model: "lr168", flights: 3, price: 0.9 }).state!);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(flying))), flying);
  assert.equal(soundState(home, undefined), null);
  assert.equal(soundState(home, { ...flying, cash: null }), null);
  assert.equal(soundState(home, { ...flying, fleet: [{ model: "zeppelin", owned: 1, rented: 0 }] }), null);
});

test("the outlook tells busy cities from quiet ones", () => {
  assert.equal(outlook(at("nyc")), "good");
  assert.equal(outlook(at("par")), "good");
  assert.equal(outlook(at("nsn")), "poor");
  const cities = COUNTRIES.flatMap((country) => country.cities.map(({ id }) => outlook(at(id))));
  assert.ok(cities.filter((each) => each === "good").length > cities.length / 2);
});
