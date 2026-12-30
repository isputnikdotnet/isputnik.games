import assert from "node:assert/strict";
import { test } from "vitest";
import { CONTRACT, conditionsOf, happen, type EventKind } from "../../src/aviation/airline/events.ts";
import { answer, begin, brokenOf, forecast, keyOf, marketNow, pass, penaltyOf, plan, rent, resultOf, rewardOf, soundState, stateAid, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { LOW, PEACE, patienceOf, rivalOf, rivalsOf } from "../../src/aviation/airline/rivals.ts";
import { COUNTRIES } from "../../src/aviation/airline/world.ts";
import { sensible } from "./player.ts";

const at = (id: string) => placeOf(id)!;
const near = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-6, `${one} is not ${two}`);

test("the same seed gives the same years, another seed others", () => {
  const choice = { country: "es", city: "mad", backer: "investors" as const, extras: [] };
  const [one, two, other] = [5, 5, 6].map((seed) => sensible(choice, 2, seed).state);
  assert.deepEqual(one, two);
  assert.notDeepEqual(one!.news, other!.news);
});

test("the forecast is what the month brings, whatever goes on", () => {
  const { founding, home, state: first } = begin({ country: "sa", city: "ruh", backer: "state", extras: [] }, 11)!;
  let state = plan(home, rent(first, "lr168").state!, { to: "jed", model: "lr168", flights: 10, price: 1 }).state!;
  for (let month = 0; month < 48 && !state.closed; month += 1) {
    const told = forecast(founding, home, state);
    const next = pass(founding, home, state);
    assert.deepEqual(next.history.at(-1), told);
    state = next.ask ? answer(next, false).state! : next;
  }
  assert.ok(state.news.length > 3);
});

test("a rival takes passengers, and gives up against low prices", () => {
  const { founding, home, state: first } = begin({ country: "es", city: "mad", backer: "fund", extras: [] }, 3)!;
  const quiet = plan(home, rent(first, "lr168").state!, { to: "lhr", model: "lr168", flights: 7, price: 1 }).state!;
  const { name } = rivalsOf("es")[0]!;
  const fought: State = { ...quiet, routes: quiet.routes.map((route) => ({ ...route, foe: { rival: name, since: 0, weary: 0 } })) };
  assert.ok(marketNow(home, fought, at("lhr")).fare < marketNow(home, quiet, at("lhr")).fare);
  assert.ok(resultOf(home, fought, fought.routes[0]!, 1).profit < resultOf(home, quiet, quiet.routes[0]!, 1).profit);
  let state = fought;
  const month = (): void => { state = pass(founding, home, { ...state, ask: null }); };
  for (let count = 0; count < 3; count += 1) month();
  assert.equal(state.routes[0]!.foe!.weary, 0, "a usual price doesn't hurt it");
  state = plan(home, state, { to: "lhr", model: "lr168", flights: 7, price: LOW }).state!;
  assert.equal(state.routes[0]!.foe!.rival, name, "changing the route doesn't chase it away");
  for (let count = 0; state.routes[0]!.foe && count < patienceOf(rivalOf("es", name)!, marketNow(home, first, at("lhr")), "lhr"); count += 1) month();
  assert.equal(state.routes[0]!.foe, undefined);
  assert.equal(state.routes[0]!.safe, state.month + PEACE);
  assert.ok(state.news.some(({ kind, rival }) => kind === "left" && rival === name));
});

test("every country has its own rivals, cheap and large", () => {
  for (const { id } of COUNTRIES) {
    const rivals = rivalsOf(id);
    assert.ok(rivals.length >= 3 && new Set(rivals.map(({ name }) => name)).size === rivals.length);
    assert.equal(new Set(rivals.map(({ kind }) => kind)).size, 2);
    assert.equal(rivalOf(id, "Nobody"), undefined);
  }
});

test("a kept promise brings money, a broken one costs it and the support", () => {
  const { founding, home, state: first } = begin({ country: "by", city: "msq", backer: "state", extras: ["homeCities-4"] }, 1)!;
  assert.ok(stateAid(founding, first) > 0 && rewardOf(founding, first) > 0);
  const extra = founding.pledges.find(({ kind }) => kind === "homeCities")!;
  assert.equal(penaltyOf(founding, extra), 20);
  const late: State = { ...first, month: 35 };
  const judged = pass(founding, home, late);
  assert.deepEqual(judged.judged, { [keyOf(extra)]: false, "abroad-5-3": false });
  assert.ok(brokenOf(judged) && judged.claim === 20);
  assert.equal(stateAid(founding, judged), 0);
  assert.equal(rewardOf(founding, judged), 0);
  let state = judged;
  for (let month = 0; month < 40; month += 1) state = pass(founding, home, { ...state, ask: null });
  near(state.claim, 0);
  near(state.history.reduce((sum, { back }) => sum + back, 0), 20);
  assert.equal(state.news.filter(({ kind }) => kind === "broken").length, 2, "each promise is judged once");
});

test("a fund wants a quarter back, and own money promises nothing", () => {
  const fund = begin({ country: "de", city: "fra", backer: "fund", extras: [] })!;
  assert.equal(penaltyOf(fund.founding, fund.founding.pledges[0]!), Math.round(fund.founding.cash / 4));
  const own = begin({ country: "de", city: "fra", backer: "own", extras: [] })!;
  assert.equal(rewardOf(own.founding, own.state), 0);
});

test("questions wait for an answer and do what they say", () => {
  const { founding, home, state: first } = begin({ country: "fr", city: "par", backer: "investors", extras: [] }, 2)!;
  const flying = plan(home, rent(first, "lr168").state!, { to: "mad", model: "lr168", flights: 7, price: 1 }).state!;
  const asked: State = { ...flying, ask: { kind: "pay", sum: 1 } };
  assert.equal(pass(founding, home, asked), asked);
  const [yes, no] = [answer(asked, true).state!, answer(asked, false).state!];
  assert.ok(forecast(founding, home, yes).flying > forecast(founding, home, flying).flying);
  assert.ok(forecast(founding, home, no).passengers < forecast(founding, home, flying).passengers);
  near(forecast(founding, home, { ...no, month: no.sour, events: [], regard: flying.regard }).passengers, forecast(founding, home, { ...flying, month: no.sour }).passengers);
  const fixed = answer({ ...flying, ask: { kind: "fuel", sum: 0 } }, true).state!;
  assert.equal(conditionsOf({ ...fixed, events: [{ kind: "dearFuel", until: 9 }] }).fuel, CONTRACT);
  assert.equal(answer({ ...flying, cash: 1, ask: { kind: "sponsor", sum: 2 } }, true).refused, "noMoney");
  assert.equal(answer(flying, true).refused, "nothing");
});

test("countries have their own events", () => {
  const kinds = (country: string): Set<EventKind> => {
    const { home, state } = begin({ country, city: COUNTRIES.find(({ id }) => id === country)!.cities[0]!.id, backer: "own", extras: [] })!;
    const flown: State = { ...state, routes: [{ to: "lhr", model: "lr168", flights: 7, price: 1, opened: 0 }] };
    return new Set(Array.from({ length: 1500 }, (_, month) => happen(home, { ...flown, month: month + 5 })?.kind).filter((kind) => kind !== undefined));
  };
  const [arabia, france, norway] = [kinds("sa"), kinds("fr"), kinds("no")];
  assert.ok(arabia.has("pilgrims") && !france.has("pilgrims") && !norway.has("pilgrims"));
  assert.ok(france.has("train") && !norway.has("train"));
  assert.ok(norway.has("weather") && arabia.has("dearFuel"));
});

test("an airline kept before there were rivals still opens", () => {
  const { home } = begin({ country: "pl", city: "waw", backer: "own", extras: [] })!;
  const old = { month: 14, cash: 9, loan: 12, red: 0, closed: false, fleet: [{ model: "lr168", owned: 0, rented: 1 }], routes: [{ to: "lhr", model: "lr168", flights: 7, price: 1, opened: 1 }],
    history: [{ month: 14, income: 1, flying: 1, rent: 0, office: 0, interest: 0, profit: 0, cash: 9, passengers: 1 }] };
  const state = soundState(home, old)!;
  assert.deepEqual([state.events, state.news, state.judged, state.claim, state.wages, state.ask, state.goals, state.sour], [[], [], {}, 0, 1, null, [], 0]);
  assert.equal(state.history[0]!.aid, 0);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(state))), state);
  const odd = soundState(home, { ...state, events: [{ kind: "festival", until: 20 }, { kind: "boom", until: 20 }, null], news: [null, { month: 1, kind: "came", place: "atlantis" }] })!;
  assert.equal(odd.events.length, 1);
  assert.equal(odd.news.length, 0);
  assert.equal(modelOf("lr168").id, "lr168");
});
