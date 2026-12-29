import assert from "node:assert/strict";
import { test } from "vitest";
import { worldNow, SOUR, SOUR_MONTHS } from "../../src/aviation/airline/events.ts";
import { answer, begin, hints, keyOf, marketNow, ordinary, pass, payWays, plan, progress, rent, resultOf, soundState, type State } from "../../src/aviation/airline/game.ts";
import { FAME, GOAL_YEARS, goalsFor, keepsOf, nextGoalYear, openGoal } from "../../src/aviation/airline/goals.ts";
import { HOURS, hoursOf } from "../../src/aviation/airline/economy.ts";
import { leaseOf } from "../../src/aviation/airline/makers.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { sensible } from "./player.ts";

const near = (one: number, two: number, by = 1e-6): void => assert.ok(Math.abs(one - two) <= by, `${one} is not ${two}`);
const played = (backer: "own" | "investors", years: number) => {
  const choice = { country: "us", city: "nyc", backer, extras: [] };
  return { ...begin(choice)!, state: { ...sensible(choice, years, 7919).state, ask: null } as State };
};

test("a goal is offered when the promises are over, and not before", () => {
  const { founding, home, state } = played("investors", 2);
  const last = Math.max(...founding.pledges.map(({ year }) => year));
  assert.equal(nextGoalYear(founding, state), Math.max(last, 3));
  const at = (month: number): State => pass(founding, home, { ...state, month: month - 1, judged: Object.fromEntries(founding.pledges.map((pledge) => [keyOf(pledge), true])) });
  assert.notEqual(at(last * 12 + 5).ask?.kind, "goal");
  assert.notEqual(at(12).ask?.kind, "goal");
  const asked = at(last * 12 + 12);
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
  // The last kind isn't asked for again at once.
  const again = goalsFor(home, { ...asked, goals: [{ ...goals[0]!, kept: true }] }, (goal) => progress(home, asked, goal).now);
  assert.ok(again.every(({ kind }) => kind !== goals[0]!.kind));
});

test("a reached goal brings passengers and a part of the airline, a missed one costs nothing", () => {
  const { founding, home, state } = played("investors", 2);
  const goal = { kind: "abroad" as const, count: 1, year: 6 };
  const flies = progress(home, state, goal).now;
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
  near(worldNow(home, no, to).people / worldNow(home, yes, to).people, 1 - SOUR);
  assert.equal(worldNow(home, { ...no, month: no.sour }, to).people, worldNow(home, { ...yes, month: no.sour }, to).people);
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
    near(earns - leaseOf(state, model), profit, 0.01);
  }
});
