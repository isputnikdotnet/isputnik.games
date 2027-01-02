import assert from "node:assert/strict";
import { test } from "vitest";
import { CLOSE_AFTER, NEUTRAL, PARTNERS, DEALS, closeIn, partnerHome, STYLES, ZONES, brandCost, cabinPoints, drawOf, nameAhead, partnerTo, styleCost, zoneOf } from "../../src/aviation/airline/brand.ts";
import { codeOf, withCabin, type Cabin } from "../../src/aviation/airline/cabins.ts";
import { decide, type Decision } from "../../src/aviation/airline/decisions.ts";
import { conditionsOf, question, worldNow } from "../../src/aviation/airline/events.ts";
import { loungeCost, loungeMonthly, answer, earnsOf, forecast, leaveBase, openBase, ordinary, partnerBar, pass, resultOf, soundState, startOf, type State } from "../../src/aviation/airline/game.ts";
import { OPEN, begin } from "./all-open.ts";
import { PLACES, placeOf } from "../../src/aviation/airline/places.ts";
import { STANDARD_RIVALS } from "../../src/aviation/airline/rivals.ts";
import { sensible } from "./player.ts";

// The airline's name: what is done for it, what it brings, and what it opens.

const choice = { country: "de", city: "fra", backer: "investors" as const, extras: [] };
const { founding, home } = begin(choice)!;
const played: State = { ...ordinary(sensible(choice, 2, 7919).state), steps: OPEN, ask: null, cash: 300, news: [], crews: 24 };
const best = (state: State): State => ({ ...state, style: { uniform: 2, looks: 2, service: 2, adverts: 2 } });
const quiet = (state: State): State => ({ ...pass(founding, home, state), ask: null, events: [] });

test("an airline that does nothing for its name keeps the usual one, and pays nothing", () => {
  assert.equal(played.regard, NEUTRAL);
  assert.equal(brandCost(played), 0);
  assert.equal(drawOf(played), 1);
  assert.equal(nameAhead(played), NEUTRAL);
  assert.equal(forecast(founding, home, played).brand, 0);
});

test("a better name takes months to make, costs money at once and draws people", () => {
  const start = best(played);
  assert.ok(forecast(founding, home, start).profit < forecast(founding, home, played).profit);
  const after = quiet(start);
  assert.ok(after.regard > NEUTRAL && after.regard < NEUTRAL + 3);
  const to = placeOf(played.routes[0]!.to)!;
  const there = { ...start, regard: nameAhead(start) };
  assert.ok(worldNow(home, there, to).people > worldNow(home, played, to).people * 1.08);
  assert.ok(nameAhead(start) > 80 && nameAhead(start) <= 100);
  for (const kind of STYLES) {
    const more = decide(founding, home, played, { do: "style", kind, level: 1 }).state!;
    assert.ok(nameAhead(more) > nameAhead(played) && brandCost(more) > 0, kind);
    assert.equal(decide(founding, home, played, { do: "style", kind, level: 3 }).refused, "nothing");
  }
});

test("better cabins make a better name, and worse ones a worse one", () => {
  const all = (cabin: Cabin | null): Pick<State, "fleet"> => ({ fleet: [{ model: withCabin("ax180", cabin && codeOf(cabin)), owned: 0, rented: 4 }] });
  assert.equal(cabinPoints(all(null)), 0);
  assert.ok(cabinPoints(all({ legroom: 34, share: 10, beds: false, screens: 2, wifi: true, food: 2 })) > 2);
  assert.ok(cabinPoints(all({ legroom: 28, share: 0, beds: false, screens: 0, wifi: false, food: 0 })) < -2);
});

test("a strike and strict rules on looks have a price", () => {
  const refused = answer({ ...played, ask: { kind: "pay", sum: 0.4, raise: 0.04 } }, false).state!;
  assert.equal(refused.regard, NEUTRAL - 5);
  let more = 0;
  let same = 0;
  for (let seed = 1; seed < 4000; seed += 1) {
    const state = { ...played, seed, crews: -12 };
    const plain = question(state, 1);
    const strict = question({ ...state, style: { ...state.style, looks: 2 } }, 1);
    if (plain?.kind !== "pay") continue;
    assert.ok(strict!.raise! >= plain.raise!);
    if (strict!.raise! > plain.raise!) more += 1; else same += 1;
  }
  assert.ok(more > 0 && more * 3 > same);
});

test("rivals don't count the people who come for the airline's name, its lounge or its partner", () => {
  const route = { ...played.routes[0]!, foe: { rival: STANDARD_RIVALS[home.country]![0]!.name, since: 0, weary: 0 } };
  const loved: State = { ...played, regard: 95, lounges: [home.id], partners: ["europe", "northAmerica", "asia"] };
  assert.equal(earnsOf(home, loved, route), earnsOf(home, played, route));
  assert.ok(resultOf(home, loved, route).profit > resultOf(home, played, route).profit);
});

test("it is told once when the name is good enough for the next partner", () => {
  const told = (state: State): number => quiet(state).news.filter(({ kind, month }) => kind === "partnerReady" && month === state.month + 1).length;
  const near: State = { ...best(played), regard: 59 };
  assert.equal(told(near), 1);
  assert.equal(told({ ...near, regard: 63 }), 0);
  assert.equal(told({ ...near, regard: 69, partners: ["asia"] }), 1);
  assert.equal(told({ ...near, routes: near.routes.slice(0, 3) }), 0);
});

test("the best of everything pays only for a large airline", () => {
  for (const kind of ["uniform", "looks", "service"] as const) {
    const more = (aircraft: number): number => (styleCost(kind, 2, aircraft) - styleCost(kind, 1, aircraft)) / aircraft;
    assert.ok(more(15) > more(60) * 1.5, kind);
  }
});

test("a lounge brings business passengers to the flights that start there", () => {
  const open = decide(founding, home, played, { do: "lounge", city: home.id, open: true }).state!;
  assert.equal(open.cash, played.cash - loungeCost(played, home.id));
  assert.equal(forecast(founding, home, open).brand, loungeMonthly(open, home.id));
  assert.ok(conditionsOf(open, home.id).rich > 1 && conditionsOf(open, "nyc").rich === 1);
  assert.ok(open.routes.reduce((sum, route) => sum + resultOf(home, open, route).income, 0) > played.routes.reduce((sum, route) => sum + resultOf(home, played, route).income, 0));
  assert.equal(decide(founding, home, open, { do: "lounge", city: home.id, open: true }).refused, "nothing");
  assert.equal(decide(founding, home, played, { do: "lounge", city: "syd", open: true }).refused, "nothing");
  assert.equal(decide(founding, home, { ...played, cash: 1 }, { do: "lounge", city: home.id, open: true }).refused, "noMoney");
  assert.deepEqual(decide(founding, home, open, { do: "lounge", city: home.id, open: false }).state!.lounges, []);
  // One at the second base goes with it.
  const based = openBase(home, { ...played, base: null, routes: played.routes.filter(({ from }) => !from) }, "bcn").state!;
  const both = decide(founding, home, based, { do: "lounge", city: "bcn", open: true }).state!;
  assert.deepEqual([both.lounges, leaveBase(both).lounges], [["bcn"], []]);
});

test("another airline becomes a partner of one with a good name, and leaves when it gets worse", () => {
  assert.equal(partnerBar(played), "unknown");
  const known = { ...played, regard: 72 };
  assert.equal(partnerBar({ ...known, routes: known.routes.slice(0, 3) }), "fewRoutes");
  const one = decide(founding, home, known, { do: "partner", zone: "europe", join: true }).state!;
  assert.equal(one.cash, known.cash - DEALS.usual.cost);
  const abroad = PLACES.find((to) => zoneOf(to) === "europe" && to.country !== home.country)!;
  const ours = PLACES.find((to) => to.country === home.country && to !== home)!;
  assert.ok(worldNow(home, one, abroad).people > worldNow(home, known, abroad).people);
  assert.ok(worldNow(home, one, abroad).fare < worldNow(home, known, abroad).fare);
  assert.equal(partnerTo(home, one, ours), null);
  assert.equal(decide(founding, home, one, { do: "partner", zone: "europe", join: true }).refused, "nothing");
  const two = decide(founding, home, one, { do: "partner", zone: "asia", join: true }).state!;
  assert.equal(decide(founding, home, two, { do: "partner", zone: "africa", join: true }).refused, "unknown");
  const worse = quiet({ ...two, regard: 60 });
  assert.deepEqual(worse.partners, ["europe"]);
  assert.equal(worse.news.at(-1)!.kind === "partnerLeft" || worse.news.some(({ kind, zone }) => kind === "partnerLeft" && zone === "asia"), true);
  assert.deepEqual(decide(founding, home, two, { do: "partner", zone: "asia", join: false }).state!.partners, ["europe"]);
});

test("every place is in a part of the world, and no partner is also a rival", () => {
  for (const zone of ZONES) assert.ok(PLACES.some((to) => zoneOf(to) === zone), zone);
  assert.equal(zoneOf(placeOf("tun") ?? { country: "Tunisia" }), "africa");
  const rivals = Object.values(STANDARD_RIVALS).flat().map(({ name }) => name);
  for (const name of Object.values(PARTNERS)) assert.ok(!rivals.includes(name), name);
});

test("a kept airline keeps its name, and one from before there were names gets the usual one", () => {
  const state: State = { ...best(played), regard: 66.5, lounges: [home.id], partners: ["asia"] };
  const read = soundState(home, JSON.parse(JSON.stringify(state)))!;
  assert.deepEqual([read.regard, read.style, read.lounges, read.partners], [66.5, state.style, [home.id], ["asia"]]);
  const { regard: _, style: __, lounges: ___, partners: ____, ...old } = state;
  const made = soundState(home, JSON.parse(JSON.stringify(old)))!;
  assert.deepEqual([made.regard, made.style.uniform, made.lounges, made.partners], [NEUTRAL, 0, [], []]);
  const wrong = soundState(home, JSON.parse(JSON.stringify({ ...state, regard: 900, style: { uniform: 7 }, lounges: ["nyc", 4], partners: ["moon", "asia", "asia"] })))!;
  assert.deepEqual([wrong.regard, wrong.style.uniform, wrong.lounges, wrong.partners], [100, 0, [], ["asia"]]);
  assert.equal(startOf(home, {}), home);
});

test("a partner can be a close one after a year, and brings more people for a larger part", () => {
  const one = decide(founding, home, { ...played, regard: 90 }, { do: "partner", zone: "europe", join: true }).state!;
  const closer: Decision = { do: "partner", zone: "europe", join: true, close: true };
  assert.equal(closeIn(one, "europe"), CLOSE_AFTER);
  assert.equal(decide(founding, home, one, closer).refused, "nothing");
  assert.equal(decide(founding, home, { ...one, month: one.month + CLOSE_AFTER }, { ...closer, zone: "asia" }).refused, "nothing");
  const year = { ...one, month: one.month + CLOSE_AFTER };
  assert.ok(quiet({ ...one, month: year.month - 1 }).news.some(({ kind, zone }) => kind === "partnerCloser" && zone === "europe"));
  const close = decide(founding, home, year, closer).state!;
  assert.equal(close.cash, year.cash - DEALS.close.cost);
  const abroad = PLACES.find((to) => zoneOf(to) === "europe" && to.country !== home.country)!;
  assert.ok(worldNow(home, close, abroad).people > worldNow(home, year, abroad).people && worldNow(home, close, abroad).fare < worldNow(home, year, abroad).fare);
  assert.ok(Math.abs(brandCost(close) - brandCost(year) - (DEALS.close.monthly - DEALS.usual.monthly)) < 1e-9);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(close)))!.close, ["europe"]);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(close)))!.joined, { europe: one.month });
  // Nothing of it is left when it ends, and one from before there were close ones may be close at once.
  const ended = decide(founding, home, close, { do: "partner", zone: "europe", join: false }).state!;
  assert.deepEqual([ended.partners, ended.close, ended.joined], [[], [], {}]);
  assert.equal(closeIn({ month: 3, joined: {} }, "europe"), 0);
});

test("every partner lives in its own part of the world, and never in the airline's city", () => {
  for (const zone of ZONES) { const first = partnerHome(zone, ""); for (const city of [first, partnerHome(zone, first)]) assert.equal(zoneOf(placeOf(city)!), zone); assert.notEqual(partnerHome(zone, first), first); }
});
