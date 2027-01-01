import assert from "node:assert/strict";
import { test } from "vitest";
import { decide, type Decision } from "../../src/aviation/airline/decisions.ts";
import { answer, begin, forecast, ownersBack, pass, payWays, soundState, worth, type State } from "../../src/aviation/airline/game.ts";
import { conditionsOf, flying, question } from "../../src/aviation/airline/events.ts";
import { nameAhead } from "../../src/aviation/airline/brand.ts";
import { NO_STRIKES, OWNERS_PART, OWNERS_YEARS, SCHOOL_MONTHS, SCHOOL_POINTS, SCHOOL_SAVES, TAKEN_BACK, noStrikes, ownedPart, patience } from "../../src/aviation/airline/staff.ts";

const { founding, home, state: first } = begin({ country: "pl", city: "waw", backer: "fund", extras: [] } as never, 77)!;
const flown: State = { ...first, month: 40, cash: 500, steps: [...first.steps, "manager", "schools", "owners"], fleet: [{ model: "ax180", owned: 0, rented: 3 }], routes: ["lhr", "par", "ber"].map((to) => ({ to, model: "ax180", flights: 7, price: 1, opened: 0 })) };
const does = (state: State, decision: Decision): State => decide(founding, home, state, decision).state!;
const quiet = (state: State): State => ({ ...state, ask: null, events: [] });

test("schools and shares wait for their step", () => {
  for (const decision of [{ do: "school", kind: "pilots", open: true }, { do: "owners", level: 1 }] as Decision[]) assert.equal(decide(founding, home, { ...flown, steps: first.steps, month: 1 }, decision).refused, "locked");
});

test("a school costs money, takes its time, and then saves", () => {
  let state = does(flown, { do: "school", kind: "pilots", open: true });
  assert.ok(state.cash < flown.cash);
  assert.equal(conditionsOf(state).crew, conditionsOf(flown).crew);
  assert.equal(decide(founding, home, state, { do: "school", kind: "pilots", open: true }).refused, "nothing");
  for (let month = 0; month < SCHOOL_MONTHS.pilots; month += 1) state = pass(founding, home, quiet(state));
  assert.ok(state.news.some(({ kind, school }) => kind === "schoolReady" && school === "pilots"));
  const without = { ...state, schools: [] };
  assert.ok(Math.abs(conditionsOf(state).crew / conditionsOf(without).crew - (1 - SCHOOL_SAVES.pilots)) < 1e-9);
  assert.equal(nameAhead(state) - nameAhead(without), SCHOOL_POINTS.pilots);
  assert.ok(forecast(founding, home, state).staff > 0);
  const storm = { events: [{ kind: "weather" as const, until: 999 }] };
  assert.ok(flying({ ...state, ...storm }, "lhr", "ax180") > flying({ ...without, ...storm }, "lhr", "ax180"));
  assert.deepEqual(does(state, { do: "school", kind: "pilots", open: false }).schools, []);
  assert.equal(decide(founding, home, { ...flown, cash: 1 }, { do: "school", kind: "pilots", open: true }).refused, "noMoney");
});

test("crews come to own a part, a little every month, and then stop striking", () => {
  let state = does(flown, { do: "owners", level: 2 });
  assert.equal(ownedPart(state), 0);
  assert.ok(forecast(founding, home, state).staff > 0);
  for (let month = 0; month < OWNERS_YEARS * 12; month += 1) state = pass(founding, home, { ...quiet(state), cash: 500, closed: false });
  assert.ok(Math.abs(ownedPart(state) - OWNERS_PART[2]) < 1e-9);
  assert.equal(state.news.filter(({ kind }) => kind === "noStrikes").length <= 1, true);
  assert.ok(noStrikes(state) && patience(state) > 2.9);
  const asked: State = { ...state, sour: 0, strike: 0, ask: { kind: "pay", sum: 1, raise: 0.04 } };
  assert.equal(payWays(home, asked).strike, 0);
  const refused = answer(asked, false).state!;
  assert.deepEqual([refused.strike, refused.regard, refused.sour > refused.month], [0, asked.regard, true]);
  const before = answer({ ...asked, owners: { level: 2, part: NO_STRIKES / 2 } }, false).state!;
  assert.ok(before.strike > before.month && before.regard < asked.regard);
});

test("crews who own a part ask for less, and not so often", () => {
  const asks = (owners: State["owners"]): number[] => {
    const raises: number[] = [];
    for (let seed = 1; seed <= 12; seed += 1) for (let month = 12, crews = 0; month < 240; month += 1) {
      const ask = question({ ...flown, seed, month, crews, owners }, 1);
      if (ask?.kind === "pay") { raises.push(ask.raise!); crews = month; }
    }
    return raises;
  };
  const sum = (all: number[]): number => all.reduce((one, two) => one + two, 0);
  const [none, all] = [asks(null), asks({ level: 2, part: OWNERS_PART[2] })];
  assert.ok(all.length < none.length && sum(all) < sum(none) * 0.7, `${all.length} ${none.length} ${sum(all)} ${sum(none)}`);
});

test("shares are bought back at what they are worth, and that hurts", () => {
  const owned: State = { ...flown, owners: { level: 2, part: 0.08 } };
  const cost = ownersBack(owned, home.country, 0);
  assert.ok(Math.abs(cost - worth(owned, home.country) * 0.08) < 1e-6);
  const none = does(owned, { do: "owners", level: 0 });
  assert.deepEqual([none.owners, none.regard, none.sour > none.month], [null, owned.regard - TAKEN_BACK, true]);
  assert.ok(Math.abs(none.cash - (owned.cash - cost)) < 1e-6);
  const less = does(owned, { do: "owners", level: 1 });
  assert.deepEqual([less.owners, less.regard, less.sour], [{ level: 1, part: OWNERS_PART[1] }, owned.regard, owned.sour]);
  // Raising it again costs nothing at once.
  assert.equal(does(less, { do: "owners", level: 2 }).cash, less.cash);
});

test("what is kept is made safe, and older airlines have none of it", () => {
  const { schools: _, owners: __, ...old } = flown;
  const sound = soundState(home, old as State)!;
  assert.deepEqual([sound.schools, sound.owners], [[], null]);
  const odd = soundState(home, { ...flown, schools: [{ kind: "cabin", ready: 3 }, { kind: "magic", ready: 1 }, { kind: "cabin", ready: 9 }], owners: { level: 2, part: 7 } } as never)!;
  assert.deepEqual([odd.schools, odd.owners], [[{ kind: "cabin", ready: 3 }], { level: 2, part: OWNERS_PART[2] }]);
  assert.equal(soundState(home, { ...flown, owners: { level: 5, part: 0 } } as never)!.owners, null);
});
