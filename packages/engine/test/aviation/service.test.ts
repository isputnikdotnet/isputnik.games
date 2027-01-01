import assert from "node:assert/strict";
import { test } from "vitest";
import { PRESETS, codeOf, readCabin, withCabin } from "../../src/aviation/airline/cabins.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { fly, marketOf } from "../../src/aviation/airline/economy.ts";
import { forecast, groupOf, onceKnown, sortOfRoute, ordinary, resultOf, soundState, type State } from "../../src/aviation/airline/game.ts";
import { OPEN, begin } from "./all-open.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { STANDARD_RIVALS } from "../../src/aviation/airline/rivals.ts";
import { CLASSES, FLIGHTS, ITEMS, MOST_PLANS, NO_SERVICE, askedFor, costOf, flightOf, freeMenu, possible, readyMenus, rivalMenus, takers, type Menus } from "../../src/aviation/airline/service.ts";
import { sensible } from "./player.ts";

// What is free and what costs money aboard.

const { founding, home } = begin({ country: "de", city: "fra", backer: "investors", extras: [] })!;
const played: State = { ...ordinary(sensible({ country: "de", city: "fra", backer: "investors", extras: [] }, 3, 7919).state), steps: OPEN, ask: null, cash: 300 };
const saved = (menus: Menus, name = "Mine"): State => decide(founding, home, played, { do: "savePlan", name, menus }).state!;
const everywhere = (menus: Menus): State => FLIGHTS.reduce((state, flight) => decide(founding, home, state, { do: "usePlan", flight, name: "Mine" }).state!, saved(menus));
const earns = (state: State): number => onceKnown(founding, home, state);

test("nothing changes until a plan is used", () => {
  assert.deepEqual(played.service, NO_SERVICE);
  assert.deepEqual(forecast(founding, home, saved(readyMenus("usual"))), forecast(founding, home, played));
  assert.equal(forecast(founding, home, played).sales, 0);
});

test("a plan that says what the cabin gives anyway changes nothing", () => {
  const route = played.routes[0]!;
  const { cabin } = { cabin: readCabin(PRESETS[1].code)! };
  const id = withCabin(route.model, codeOf(cabin));
  const menus = Object.fromEntries(CLASSES.map((kind) => [kind, freeMenu(cabin, kind)])) as Menus;
  const same = everywhere(menus);
  assert.ok(Math.abs(resultOf(home, same, { ...route, model: id }).profit - resultOf(home, played, { ...route, model: id }).profit) < 1e-6);
});

test("the basics free and the rest for money beats selling everything", () => {
  const [usual, paid] = [everywhere(readyMenus("usual")), everywhere(readyMenus("paid"))];
  assert.ok(earns(usual) > earns(played));
  assert.ok(earns(usual) > earns(paid));
  assert.ok(earns(usual) < earns(played) * 1.12, "but it doesn't replace flying");
  assert.ok(forecast(founding, home, usual).sales > 0);
  assert.ok(forecast(founding, home, paid).passengers < forecast(founding, home, played).passengers);
});

test("fewer buy at a higher price, hardly anybody far above what others ask", () => {
  for (const kind of CLASSES) for (const item of ITEMS) {
    const usual = askedFor(item, kind);
    assert.ok(takers(item, kind, 0, 6) > takers(item, kind, usual, 6) && takers(item, kind, usual, 6) > takers(item, kind, usual * 1.5, 6));
    assert.ok(takers(item, kind, usual * 2.5, 6) * usual * 2.5 < takers(item, kind, usual, 6) * usual, `${kind} ${item}`);
    assert.ok(costOf(item, kind) < usual);
  }
});

test("no ticket sold aboard at a silly price makes money", () => {
  const dear = readyMenus("usual");
  for (const item of ITEMS) dear.economy[item] = 99;
  assert.ok(earns(everywhere(dear)) < earns(everywhere(readyMenus("usual"))));
});

test("a route can have a plan of its own, and forgetting a plan forgets it everywhere", () => {
  const { to } = played.routes[0]!;
  let state = everywhere(readyMenus("usual"));
  state = decide(founding, home, state, { do: "savePlan", name: "Other", menus: readyMenus("free") }).state!;
  const own = decide(founding, home, state, { do: "routePlan", to, name: "Other" }).state!;
  assert.equal(own.routes[0]!.service, "Other");
  // Changing the flights keeps it.
  const { model, flights } = own.routes[0]!;
  assert.equal(decide(founding, home, own, { do: "plan", to, model, flights, price: 1.1 }).state!.routes[0]!.service, "Other");
  assert.equal(decide(founding, home, own, { do: "routePlan", to, name: null }).state!.routes[0]!.service, null);
  assert.ok(!("service" in decide(founding, home, own, { do: "routePlan", to }).state!.routes[0]!));
  assert.ok(!("service" in decide(founding, home, own, { do: "dropPlan", name: "Other" }).state!.routes[0]!));
  assert.deepEqual(decide(founding, home, own, { do: "dropPlan", name: "Mine" }).state!.service.use, NO_SERVICE.use);
  assert.equal(decide(founding, home, own, { do: "routePlan", to, name: "None" }).refused, "nothing");
  assert.equal(decide(founding, home, own, { do: "usePlan", flight: "home", name: "None" }).refused, "nothing");
});

test("two groups to begin with: local flights, and those abroad that offer more", () => {
  const state = decide(founding, home, played, { do: "startGroups", names: ["Local", "International"] }).state!;
  for (const route of state.routes) assert.equal(groupOf(home, state, route), placeOf(route.to)!.country === "de" ? "Local" : "International");
  assert.ok(earns(state) > earns(played));
  // Offering more abroad is worth it, against the same as at home.
  assert.ok(earns(state) > earns(everywhere(readyMenus("usual"))) * 0.99, `${earns(state)} ${earns(everywhere(readyMenus("usual")))}`);
  assert.equal(decide(founding, home, state, { do: "startGroups", names: ["A", "B"] }).refused, "already");
  assert.equal(decide(founding, home, played, { do: "startGroups", names: ["A", "A"] }).refused, "already");
});

test("a route is in one group, a new name goes everywhere, and all of a sort can join at once", () => {
  let state = decide(founding, home, played, { do: "startGroups", names: ["Local", "International"] }).state!;
  const abroad = state.routes.find((route) => sortOfRoute(home, route) === "short")!;
  const now = () => groupOf(home, state, state.routes.find(({ to }) => to === abroad.to)!);
  state = decide(founding, home, state, { do: "routePlan", to: abroad.to, name: "Local" }).state!;
  assert.equal(now(), "Local");
  state = decide(founding, home, state, { do: "savePlan", name: "Near", was: "Local", menus: readyMenus("free") }).state!;
  assert.equal(now(), "Near");
  assert.ok(state.service.use.home === "Near" && state.service.plans.length === 2);
  assert.equal(decide(founding, home, state, { do: "savePlan", name: "International", was: "Near", menus: readyMenus("free") }).refused, "already");
  state = decide(founding, home, state, { do: "routePlan", to: abroad.to, name: null }).state!;
  assert.equal(now(), null);
  state = decide(founding, home, state, { do: "usePlan", flight: "short", name: "International" }).state!;
  assert.equal(now(), "International");
});

test("wrong plans are refused, and there is an end to how many", () => {
  const menus = readyMenus("usual");
  for (const price of [-1, 100, 1.3, NaN]) assert.equal(decide(founding, home, played, { do: "savePlan", name: "x", menus: { ...menus, economy: { ...menus.economy, wifi: price } } }).refused, "nothing", String(price));
  assert.equal(decide(founding, home, played, { do: "savePlan", name: " ", menus }).refused, "nothing");
  let state = played;
  for (let at = 0; at < MOST_PLANS; at += 1) state = decide(founding, home, state, { do: "savePlan", name: `Plan ${at}`, menus }).state!;
  assert.equal(decide(founding, home, state, { do: "savePlan", name: "One more", menus }).refused, "enough");
  assert.equal(decide(founding, home, state, { do: "savePlan", name: "Plan 3", menus: readyMenus("paid") }).state!.service.plans[3]!.menus.economy.drinks, readyMenus("paid").economy.drinks);
});

test("plans are kept, and an airline from before there were any has none", () => {
  const state = everywhere(readyMenus("usual"));
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(state)))!.service, state.service);
  const { service: _, ...old } = state;
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(old)))!.service, NO_SERVICE);
  const wrong = soundState(home, JSON.parse(JSON.stringify({ ...state, service: { plans: [{ name: "Bad", menus: { economy: {} } }], use: { home: "Bad" } } })))!;
  assert.deepEqual(wrong.service, NO_SERVICE);
});

test("every rival has its prices, the same each time; cheap ones have no business class", () => {
  for (const rival of Object.values(STANDARD_RIVALS).flat()) for (const flight of FLIGHTS) {
    const menus = rivalMenus(rival, flight);
    assert.deepEqual(menus, rivalMenus(rival, flight));
    assert.equal(menus.business === null, rival.kind === "cheap");
    for (const item of ITEMS) { const price = menus.economy![item]; assert.ok(price === null || price === 0 || (price > askedFor(item, "economy") * 0.5 && price < askedFor(item, "economy") * 1.7), `${rival.name} ${item} ${price}`); }
  }
  assert.deepEqual([flightOf("de", "de", 9), flightOf("de", "fr", 2), flightOf("de", "us", 9)], ["home", "short", "long"]);
});

test("first class takes room, and pays only on long flights to great cities", () => {
  const code = "30-15b-212";
  assert.equal(codeOf(readCabin(`${code}-8f`)!), `${code}-8f`);
  assert.equal(readCabin(`${code}-5f`), null);
  const [without, some] = [modelOf(withCabin("ax325", code)), modelOf(withCabin("ax325", `${code}-4f`))];
  assert.equal(some.seats, some.economy + some.business + some.first!);
  assert.ok(some.first === 4 && some.seats < without.seats && some.price > without.price);
  const by = (from: string, to: string, model: typeof some): number => { const [at, there] = [placeOf(from)!, placeOf(to)!]; return fly(at, there, marketOf(at, there), { model, flights: 7, price: 1.1 }).profit; };
  assert.ok(by("nyc", "lhr", some) > by("nyc", "lhr", without));
  assert.ok(by("zrh", "lhr", some) < by("zrh", "lhr", without));
});

test("without a kitchen there is nothing to eat or drink, free or sold", () => {
  const bare = readCabin("31-10r-110")!;
  for (const item of ITEMS) assert.equal(possible(item, bare), ["films", "wifi", "gifts"].includes(item), item);
  for (const food of [1, 2] as const) for (const item of ["snack", "drinks", "alcohol"] as const) assert.ok(possible(item, { ...bare, food }));
});
