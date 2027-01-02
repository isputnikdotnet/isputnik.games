import assert from "node:assert/strict";
import { test } from "vitest";
import { PATIENCE, baseCost, baseMonthly, begin, buildTerminal, develop, forSale, forecast, office, onceKnown, openBase, pass, pause, plan, recovers, rent, resultOf, settleBought, soundState, takeOver, TAX, WRITTEN_OFF, bestBase, loungeCost, untaxedOf, loungeMonthly, taxFree, usesOf, worth, type State } from "../../src/aviation/airline/game.ts";
import { FACTORY, OPEN, planned } from "./all-open.ts";
import { MOST_BOUGHT } from "../../src/aviation/airline/grand.ts";
import { TERMINALS, terminalAt, terminalCost } from "../../src/aviation/airline/terminals.ts";
import { spentOn, study, type Line, type Study } from "../../src/aviation/airline/makers.ts";
import { conditionsOf } from "../../src/aviation/airline/events.ts";
import { rivalsNow } from "../../src/aviation/airline/rivals.ts";
import { UNION_FROM, mayBase } from "../../src/aviation/airline/world.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";

// What a rich airline can buy, and how patient the bank is.

const { founding, home, state: bare } = begin({ country: "pl", city: "waw", backer: "own", extras: [] }, 5)!;
const first: State = { ...bare, factory: FACTORY, steps: OPEN };
function flying(cash: number): State {
  let state = rent({ ...first, cash: 500 }, "ax180", 6).state!;
  for (const to of ["lhr", "par", "mad", "fco", "ber"]) state = plan(home, state, { to, model: "ax180", flights: 14, price: 1 }).state!;
  return { ...state, cash, month: 30, routes: state.routes.map((route) => ({ ...route, opened: 0 })) };
}
const design = suggest({ kind: "any", passengers: 160, distance: 4000, airport: "most", comfort: "standard" }, "thrifty")!.design;
const building = (cash: number): State => ({ ...develop(home, { ...flying(cash), cash: 5000 }, design, 10).state!, cash });
const next = (state: State): State => pass(founding, home, { ...state, ask: null });

test("before the common market a base may only be at home", () => {
  assert.ok(mayBase("se", "se", 1960) && !mayBase("se", "Italy", UNION_FROM - 1) && mayBase("se", "Italy", UNION_FROM));
  const early = { ...flying(500), began: 1960 as const };
  assert.equal(openBase(home, early, "fco").refused, "nothing");
  assert.ok(openBase(home, early, "krk").state);
  // One that was opened before there was such a rule stays.
  assert.equal(soundState(home, { ...early, base: "fco" })!.base, "fco");
});

test("a second base costs a larger airline more, to open and each month", () => {
  const small = flying(500);
  const large = rent(small, "ax180", 10).state!;
  assert.ok(baseCost(large) > baseCost(small));
  const open = openBase(home, large, "fco").state!;
  assert.ok(Math.abs(large.cash - open.cash - baseCost(large)) < 1e-9);
  const flown = plan(home, open, { to: "mad", from: "fco", model: "ax180", flights: 20, price: 1 }).state!;
  assert.ok(baseMonthly(flown) > baseMonthly(open) && office(flown) > office(open));
});

test("building stops when the money is gone, and goes on when there is some again", () => {
  const start = building(1);
  const halted = next(start);
  assert.ok(halted.cash < 0 && !halted.closed && halted.project!.paused);
  assert.ok(halted.news.some(({ kind }) => kind === "halted"));
  assert.equal(forecast(founding, home, halted).develop, 0);
  const later = next(halted);
  assert.equal(later.project!.until, halted.project!.until + 1);
  assert.ok(Math.abs(spentOn(later, later.project!) - spentOn(halted, halted.project!)) < 1e-9);
  assert.equal(pause(halted, false).refused, "noMoney");
  const on = pause({ ...later, cash: 4000 }, false).state!;
  assert.equal(on.project!.paused, undefined);
  assert.equal(pause(on, false).refused, "nothing");
  assert.ok(Math.abs(spentOn(next(on), next(on).project!) - spentOn(on, on.project!) - on.project!.monthly) < 1e-9);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(later)))!.project, later.project);
});

test("the bank waits for an airline that will soon be out of debt, and for no other", () => {
  assert.ok(recovers({ profit: 2, cash: -20 }) && !recovers({ profit: 1, cash: -20 }) && !recovers({ profit: -1, cash: -1 }));
  const { routes, fleet, ...rest } = flying(0);
  // Only its best route: the others lose money here.
  const best = [...routes].sort((one, two) => resultOf(home, flying(0), two).profit - resultOf(home, flying(0), one).profit)[0]!;
  const small: State = { ...rest, routes: [best], fleet: fleet.map((each) => ({ ...each, rented: 0, owned: 2 })) };
  const { profit } = forecast(founding, home, small);
  assert.ok(profit > 0, `it earns ${profit}`);
  const earns = { ...small, cash: -8 * profit };
  assert.ok(!next({ ...earns, red: PATIENCE - 1 }).closed);
  assert.ok(next({ ...earns, routes: [], red: PATIENCE - 1 }).closed);
});

test("before the bank closes an airline it sells the aircraft being built", () => {
  const state = { ...building(-5), routes: [], red: PATIENCE - 1 };
  const sold = next(state);
  assert.ok(!sold.closed && sold.project === null && sold.red === 0 && sold.cash > state.cash);
  assert.ok(sold.news.some(({ kind }) => kind === "soldOff"));
});

test("a terminal takes its time, then brings people and cheaper landings", () => {
  const state = flying(400);
  assert.equal(buildTerminal(home, state, "lhr").refused, "nothing");
  assert.equal(buildTerminal(home, { ...state, cash: 10 }, home.id).refused, "noMoney");
  const built = buildTerminal(home, state, home.id).state!;
  assert.ok(Math.abs(state.cash - built.cash - terminalCost(state)) < 1e-9);
  assert.ok(worth(built) > worth(state) - terminalCost(state) / 2);
  assert.equal(buildTerminal(home, built, home.id).refused, "nothing");
  assert.ok(!terminalAt(built, home.id) && terminalAt({ ...built, month: built.month + TERMINALS.large.months }, home.id));
  const open = { ...built, terminals: built.terminals.map((each) => ({ ...each, ready: 0 })) };
  const [before, after] = [built, open].map((each) => resultOf(home, each, each.routes[0]!));
  assert.ok(after!.passengers > before!.passengers && after!.fees / after!.passengers < before!.fees / before!.passengers);
  assert.ok(terminalCost({ began: 1960, month: 0 }) < terminalCost({ began: 2026, month: 0 }));
  assert.deepEqual(soundState(home, built)!.terminals, built.terminals);
});

test("a bought airline leaves the routes, and its passengers stay", () => {
  const all = forSale(founding, home, flying(0));
  const name = all[0]!.rival.name;
  const state = { ...flying(3000), routes: flying(0).routes.map((route, at) => (at ? route : { ...route, foe: { rival: name, since: 20, weary: 0 } })) };
  assert.equal(takeOver(founding, home, { ...state, cash: 5 }, name).refused, "noMoney");
  assert.equal(takeOver(founding, home, state, "Nobody").refused, "nothing");
  const got = takeOver(founding, home, state, name).state!;
  assert.ok(got.routes.every(({ foe }) => !foe) && !rivalsNow("pl", got.gone, got.month).some((each) => each.name === name));
  assert.ok(onceKnown(founding, home, got) > onceKnown(founding, home, state));
  let more = got;
  while (more.bought.length < MOST_BOUGHT) more = takeOver(founding, home, more, forSale(founding, home, more)[0]!.rival.name).state!;
  assert.equal(takeOver(founding, home, more, forSale(founding, home, more)[0]!.rival.name).refused, "enough");
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(more)))!.bought, more.bought);
});

test("a bought airline may keep its own name and pay what it earns, and join or be sold later", () => {
  const state = flying(3000);
  const { cost, earns, rival } = forSale(founding, home, state)[0]!;
  const own = takeOver(founding, home, state, rival.name, true).state!;
  const near = (one: number, two: number): void => assert.ok(Math.abs(one - two) < 1e-6, `${one} and ${two}`);
  const pays = (events: State["events"]): number => forecast(founding, home, { ...own, events }).airlines;
  near(onceKnown(founding, home, own) - onceKnown(founding, home, state), earns);
  assert.ok(pays([]) > 0 && pays([{ kind: "slump", until: 99 }]) < pays([]) && pays([{ kind: "boom", until: 99 }]) > pays([]));
  // Nobody flies with this airline because of it.
  assert.equal(resultOf(home, own, own.routes[0]!).passengers, resultOf(home, { ...own, bought: [] }, own.routes[0]!).passengers);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(own)))!.bought, own.bought);
  const joined = settleBought(own, rival.name, "join").state!;
  near(own.cash - joined.cash, cost * 0.1);
  assert.deepEqual([forecast(founding, home, joined).airlines, settleBought(joined, rival.name, "sell").refused], [0, "nothing"]);
  assert.ok(resultOf(home, joined, joined.routes[0]!).passengers >= resultOf(home, own, own.routes[0]!).passengers);
  const sold = settleBought(own, rival.name, "sell").state!;
  near(sold.cash - own.cash, cost * 0.7);
  assert.equal(sold.bought.length, 0);
  // It is abroad now, and doesn't come back.
  assert.ok(!forSale(founding, home, sold).some((each) => each.rival.name === rival.name));
  assert.equal(settleBought({ ...own, cash: 1 }, rival.name, "join").refused, "noMoney");
});

test("the last other airline can't be bought when no new one would come", () => {
  let state: State = { ...flying(9000), bought: [] };
  for (let turn = 0; forSale(founding, home, state).length > 1 || turn < 1; turn += 1) state = { ...takeOver(founding, home, state, forSale(founding, home, state)[0]!.rival.name).state!, bought: [] };
  for (let turn = 0; turn < 9; turn += 1) { const got = takeOver(founding, home, state, forSale(founding, home, state)[0]!.rival.name).state; if (!got) break; state = { ...got, bought: [], month: got.month + 30 }; }
  assert.ok(forSale(founding, home, state).length > 0);
});

test("spare money goes first to what pays back quickest, and only when enough is left", () => {
  const large: State = { ...flying(2000), routes: flying(2000).routes.map((route) => ({ ...route, price: 1.1 })) };
  const uses = usesOf(founding, home, large);
  assert.ok(uses.length > 0);
  uses.forEach((use, at) => {
    assert.ok(use.brings > 0 && Math.abs(use.years - (use.cost + (use.start ?? 0)) / use.brings / 12) < 1e-9);
    assert.ok(at === 0 || uses[at - 1]!.years <= use.years);
    assert.equal(use.short, 0, use.kind);
  });
  // With less money it says how much to save: at least the rest of the price.
  for (const use of usesOf(founding, home, { ...large, cash: 1 })) assert.ok(use.short >= use.cost - 1 - 1e-9, use.kind);
  // What is done is not advised again.
  const done = { ...large, lounges: [home.id], terminals: [{ city: home.id, ready: 0, paid: 1 }] };
  assert.ok(!usesOf(founding, home, done).some(({ kind }) => kind === "lounge" || kind === "terminal"));
  assert.deepEqual(usesOf(founding, home, { ...large, closed: true }), []);
});

test("good and bad times are felt, but don't decide everything", () => {
  const state = { ...flying(100), events: [] };
  const during = (kind: "dearFuel" | "cheapFuel" | "slump" | "boom"): State => ({ ...state, events: [{ kind, until: state.month + 6 }] });
  const fuel = (at: State): number => conditionsOf(at).fuel / conditionsOf(state).fuel;
  assert.ok(fuel(during("dearFuel")) > 1.1 && fuel(during("dearFuel")) < 1.25);
  assert.ok(fuel(during("cheapFuel")) < 0.95 && fuel(during("cheapFuel")) > 0.8);
  const earns = (at: State): number => forecast(founding, home, at).profit;
  assert.ok(earns(during("slump")) < earns(state) && earns(during("boom")) > earns(state));
});

const rich = (part: number): Line[] => { const design = planned("medium"); const made = study(design, home.country) as Study; return [{ design, model: made.model.id, part, since: -24, unit: made.unit, sold: 0 }]; };
test("a large airline pays more for its lounge and its offices, and tax on a large profit", () => {
  const small = flying(500);
  const large = rent(small, "ax180", 60).state!;
  assert.ok(loungeCost(large, home.id) > loungeCost(small, home.id) * 5 && loungeMonthly(large, home.id) > loungeMonthly(small, home.id) * 5);
  const each = (state: State): number => office(state) / state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);
  assert.ok(each(large) > each(small));
  // At a new second base nothing flies yet, so a small lounge will do.
  assert.ok(loungeCost({ ...large, base: "fco" }, "fco") < loungeCost(large, home.id));
  assert.equal(forecast(founding, home, small).tax, 0);
  // Far more of an aircraft than anybody may own, for a large profit.
  const { profit, tax } = forecast(founding, home, { ...small, lines: rich(2000) });
  assert.ok(tax > 0 && Math.abs(tax - TAX * (profit + tax - taxFree(small))) < 1e-9, `${profit} ${tax}`);
  assert.ok(TAX < 0.5 && taxFree(small) > 5 && taxFree({ ...small, began: 1960 }) < taxFree(small));
});

test("what aircraft of its own cost is not taxed, a part each month for ten years", () => {
  const state = flying(500);
  const owning = (since: number): State => ({ ...state, fleet: [{ model: "ax180", owned: 6, rented: 0, paid: 600, since }] });
  assert.equal(untaxedOf(state), 0);
  assert.ok(Math.abs(untaxedOf(owning(state.month)) * WRITTEN_OFF * 12 - 600) < 1e-9);
  assert.equal(untaxedOf(owning(state.month - WRITTEN_OFF * 12)), 0);
  const { profit, tax } = forecast(founding, home, { ...owning(state.month), lines: rich(2000) });
  assert.ok(tax > 0 && Math.abs(tax - TAX * (profit + tax - 5 - taxFree(state))) < 1e-9, `${profit} ${tax}`);
});

test("the next base is advised with what it costs and brings, until there are two", () => {
  const state = flying(2000);
  const best = bestBase(home, state)!;
  assert.ok(best.at.id !== home.id && mayBase(home.country, best.at.country) && best.gain > 0);
  const use = usesOf(founding, home, state).find(({ kind }) => kind === "base")!;
  assert.equal(use.what, best.at.id);
  assert.equal(use.cost, baseCost(state));
  assert.ok(use.brings < best.gain);
  const second = openBase(home, { ...state, cash: 900 }, best.at.id).state!;
  const next = usesOf(founding, home, second).find(({ kind }) => kind === "base")!;
  assert.notEqual(next.what, best.at.id);
  assert.equal(next.cost, baseCost(second));
  assert.ok(!usesOf(founding, home, openBase(home, second, next.what).state!).some(({ kind }) => kind === "base"));
  assert.ok(!usesOf(founding, home, { ...state, routes: state.routes.slice(0, 2) }).some(({ kind }) => kind === "base"));
});

test("buying rented aircraft is not advised while something quicker is saved for", () => {
  // A great profit, an aircraft it rents, and so many others that a base is dear.
  const large: State = { ...flying(0), lines: rich(2000), fleet: [...flying(0).fleet, { model: "cg42", owned: 60, rented: 0 }, { model: "ax220", owned: 0, rented: 1 }] };
  const uses = (cash: number): ReturnType<typeof usesOf> => usesOf(founding, home, { ...large, cash });
  const base = uses(5000).find(({ kind }) => kind === "base")!;
  assert.ok(uses(5000).some(({ kind }) => kind === "buyOut") && base.cost > 100);
  assert.ok(uses(100).some(({ kind, short }) => kind === "base" && short > 0));
  assert.ok(!uses(100).some(({ kind }) => kind === "buyOut"));
});
