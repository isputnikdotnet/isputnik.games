import assert from "node:assert/strict";
import { test } from "vitest";
import { drawOf } from "../../src/aviation/airline/brand.ts";
import { worldNow, SOUR, SOUR_MONTHS } from "../../src/aviation/airline/events.ts";
import { answer, office, forecast, begin, hints, keyOf, marketNow, ordinary, pass, payWays, plan, progress, rent, resultOf, soundState, type State } from "../../src/aviation/airline/game.ts";
import { FAME, GOAL_YEARS, goalsFor, keepsOf, nextGoalYear, openGoal } from "../../src/aviation/airline/goals.ts";
import { HOURS, fly, hoursOf, marketOf } from "../../src/aviation/airline/economy.ts";
import { leaseOf, study } from "../../src/aviation/airline/makers.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { planned } from "./all-open.ts";
import { sensible } from "./player.ts";

const near = (one: number, two: number, by = 1e-6): void => assert.ok(Math.abs(one - two) <= by, `${one} is not ${two}`);
const played = (backer: "own" | "investors", years: number) => {
  const choice = { country: "us", city: "nyc", backer, extras: [] };
  return { ...begin(choice)!, state: { ...sensible(choice, years, 7919).state, ask: null } as State };
};

test("a goal is offered after two years, beside the promises", () => {
  const { founding, home, state } = played("investors", 2);
  assert.equal(nextGoalYear(state), 3);
  assert.equal(nextGoalYear({ ...state, month: 5 }), 2);
  const at = (month: number): State => pass(founding, home, { ...state, month: month - 1, judged: Object.fromEntries(founding.pledges.map((pledge) => [keyOf(pledge), true])) });
  assert.notEqual(at(41).ask?.kind, "goal");
  assert.notEqual(at(12).ask?.kind, "goal");
  const asked = at(24);
  assert.equal(asked.ask?.kind, "goal");
  const goals = asked.ask!.goals!;
  assert.equal(goals.length, 3);
  assert.equal(new Set(goals.map(({ kind }) => kind)).size, 3);
  for (const goal of goals) {
    const { now, of } = progress(home, asked, goal);
    assert.ok(of > now, `${goal.kind} is reached already`);
    assert.equal(goal.year, asked.month / 12 + GOAL_YEARS);
  }
  // It waits for an answer, takes the one picked, and "not now" leaves none.
  assert.equal(pass(founding, home, asked), asked);
  assert.deepEqual(answer(asked, true, 1).state!.goals, [goals[1]]);
  assert.equal(answer(asked, true, 7).refused, "nothing");
  assert.deepEqual(answer(asked, false).state!.goals, []);
  const read = soundState(home, JSON.parse(JSON.stringify({ ...asked, goals: [{ ...goals[0], kept: false }, goals[1]] })))!;
  assert.deepEqual([read.ask, read.goals], [asked.ask, [{ ...goals[0], kept: false }, goals[1]]]);
  assert.equal(soundState(home, JSON.parse(JSON.stringify({ ...asked, ask: { kind: "goal", sum: 0, goals: [] } })))!.ask, null);
  const usual = forecast(founding, home, ordinary(asked));
  // The last kind isn't asked for again at once.
  const again = goalsFor(home, { ...asked, goals: [{ ...goals[0]!, kept: true }] }, (goal) => progress(home, asked, goal).now, usual);
  assert.ok(again.length === 3 && (again.every(({ kind }) => kind !== goals[0]!.kind) || again.at(-1)!.kind === goals[0]!.kind));
  // An airline that doubled in a year is asked for more than one that stood still.
  const months = (before: number, now: number) => state.history.slice(-1).flatMap((month) => Array.from({ length: 24 }, (_, at) => ({ ...month, month: at + 1, passengers: at < 12 ? before : now })));
  const wants = (before: number, now = 100000): number | undefined => {
    // Which three are offered is chance; look at futures until this kind is one of them.
    for (let seed = 1; seed < 40; seed++) {
      const goal = goalsFor(home, { ...asked, seed, goals: [], history: months(before, now) }, ({ kind }) => (kind === "carried" ? now : 5), { ...usual, passengers: 100000 }).find(({ kind }) => kind === "carried");
      if (goal) return goal.count;
    }
    return undefined;
  };
  assert.equal(wants(100000), 120000);
  assert.equal(wants(50000), 140000);
  // A boom or a slump on the day doesn't change what is asked.
  assert.equal(wants(100000, 109000), 120000);
  assert.equal(wants(100000, 60000), 120000);
});

test("an airline with a factory is offered goals for it", () => {
  const { home, state } = played("investors", 2);
  const design = planned("small");
  const made = study(design, home.country);
  assert.ok(typeof made !== "string");
  const line = { design, model: made.model.id, part: 5, since: 0, unit: 20, sold: 90 };
  const usual = { profit: 5, passengers: 100000 };
  const kinds = (of: State): Set<string> => new Set(Array.from({ length: 30 }, (_, seed) => goalsFor(home, { ...of, seed }, () => 90, usual).map(({ kind }) => kind)).flat());
  assert.ok(!kinds(state).has("sold") && !kinds(state).has("ownFlown"));
  const built = { ...state, lines: [line] };
  assert.ok(kinds(built).has("sold") && kinds(built).has("ownFlown"));
  assert.equal(progress(home, built, { kind: "sold", count: 200, year: 5 }).now, 90);
});

test("a new city counts for a goal after six months", () => {
  const { founding, home, state } = played("investors", 2);
  const goal = { kind: "abroad" as const, count: 90, year: 9 };
  const settled = { ...state, goals: [goal], routes: state.routes.map((route) => ({ ...route, opened: state.month - 6 })) };
  const fresh = { ...settled, routes: settled.routes.map((route) => ({ ...route, opened: state.month - 1 })) };
  assert.equal(progress(home, settled, goal, true).now, progress(home, state, goal).now);
  assert.equal(progress(home, fresh, goal, true).now, 0);
  const now = progress(home, state, goal).now;
  assert.ok(openGoal(pass(founding, home, { ...fresh, goals: [{ ...goal, count: now }] })));
  assert.equal(openGoal(pass(founding, home, { ...settled, goals: [{ ...goal, count: now }] })), undefined);
});

test("a reached goal brings passengers and a part of the airline, a missed one costs nothing", () => {
  const { founding, home, state } = played("investors", 2);
  const goal = { kind: "abroad" as const, count: 1, year: 6 };
  const flies = progress(home, state, goal, true).now;
  const reached = pass(founding, home, { ...state, goals: [{ ...goal, count: flies }] });
  assert.equal(reached.goals[0]!.kept, true);
  assert.equal(keepsOf(founding, reached), Math.min(100, founding.keeps + 5));
  assert.deepEqual(reached.news.filter(({ kind }) => kind === "reached").map(({ count }) => count), [5]);
  const to = placeOf(state.routes[0]!.to)!;
  near(worldNow(home, { ...state, goals: reached.goals }, to).people / worldNow(home, { ...state, goals: [] }, to).people, 1 + FAME);
  const far = { ...state, goals: [{ ...goal, count: 90 }] };
  assert.ok(openGoal(pass(founding, home, far)));
  const missed = pass(founding, home, { ...far, month: 71 });
  assert.equal(missed.goals[0]!.kept, false);
  assert.equal(keepsOf(founding, missed), founding.keeps);
  assert.equal(missed.claim, 0);
  const own = played("own", 2);
  assert.equal(keepsOf(own.founding, { ...own.state, goals: [{ ...goal, kept: true }] }), 100);
});

test("refused crews strike, and bring fewer passengers for a while", () => {
  const { home, state } = played("investors", 2);
  const asked: State = { ...state, ask: { kind: "pay", sum: 0.4, raise: 0.07 } };
  const [yes, no] = [answer(asked, true).state!, answer(asked, false).state!];
  near(yes.wages, state.wages * 1.07);
  assert.deepEqual([no.wages, no.strike, no.sour], [state.wages, state.month + 1, state.month + SOUR_MONTHS]);
  const to = placeOf(state.routes[0]!.to)!;
  near(worldNow(home, no, to).people / worldNow(home, yes, to).people, (1 - SOUR) * (drawOf(no) / drawOf(yes)));
  assert.equal(worldNow(home, { ...no, month: no.sour, regard: yes.regard }, to).people, worldNow(home, { ...yes, month: no.sour }, to).people);
  const ways = payWays(home, asked);
  assert.ok(ways.pay === 0.4 && ways.strike > ways.sour && ways.sour > 0);
});

test("the shop's advice can be flown as it says", () => {
  const { home, state } = begin({ country: "ae", city: "dxb", backer: "state", extras: [] })!;
  for (const { model, profit, to, flights } of hints(home, state)) {
    let next = rent(ordinary(state), model).state!;
    assert.ok(to.reduce((sum, city, at) => sum + flights[at]! * hoursOf(modelOf(model), marketNow(home, state, placeOf(city)!).distance), 0) <= HOURS);
    to.forEach((city, at) => { next = plan(home, next, { to: city, model, flights: flights[at]!, price: 1 }).state!; });
    const earns = next.routes.reduce((sum, route) => sum + Math.max(...[0.8, 0.9, 1, 1.15, 1.3].map((price) => resultOf(home, next, { ...route, price }, 1).profit)), 0) / 1e6;
    // The office is counted too: what it costs more with one more aircraft and these routes.
    near(earns - leaseOf(state, model) - (office(next) - office(state)), profit, 0.01);
  }
});

test("the shop's advice counts more flights to cities that are flown", () => {
  const { home, state } = begin({ country: "us", city: "nyc", backer: "fund", extras: [] })!;
  const flown = plan(home, rent(state, "ax220").state!, { to: "mia", model: "ax220", flights: 3, price: 1 }).state!;
  const { model, to, flights, now } = hints(home, flown).find((hint) => hint.now.some((each) => each > 0))!;
  assert.deepEqual([model, now[to.indexOf("mia")]], ["ax220", 3]);
  const more = plan(home, rent(flown, model).state!, { to: "mia", model, flights: 3 + flights[to.indexOf("mia")]!, price: 1 }).state!;
  assert.ok(resultOf(home, more, more.routes[0]!, 1).profit > resultOf(home, flown, flown.routes[0]!, 1).profit);
});

test("a flight a day suits more people, most of all nearby", () => {
  const { home } = begin({ country: "us", city: "nyc", backer: "own", extras: [] })!;
  const each = (id: string, model: string, flights: number): number => fly(home, placeOf(id)!, { ...marketOf(home, placeOf(id)!), rivals: 1e6 }, { model: modelOf(model), flights, price: 1 }).passengers / flights;
  near(each("chi", "ax220", 7), each("chi", "ax220", 14), 1);
  const [close, far] = [each("chi", "pr336", 3) / each("chi", "pr336", 7), each("hnd", "pr336", 3) / each("hnd", "pr336", 7)];
  assert.ok(close < 0.75 && far > close && far < 1);
});
