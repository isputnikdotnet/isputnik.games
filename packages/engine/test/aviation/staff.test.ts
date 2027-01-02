import assert from "node:assert/strict";
import { test } from "vitest";
import { decide, type Decision } from "../../src/aviation/airline/decisions.ts";
import { answer, begin, forecast, ownersBack, pass, payWays, resultOf, soundState, worth, type State } from "../../src/aviation/airline/game.ts";
import { conditionsOf, flying, question } from "../../src/aviation/airline/events.ts";
import { nameAhead } from "../../src/aviation/airline/brand.ts";
import { rushAhead } from "../../src/aviation/airline/rush.ts";
import { EXTRA_BACK, NO_STRIKES, OWNERS_PART, OWNERS_YEARS, PART_MONTHS, SCHOOL_MONTHS, SCHOOL_POINTS, SCHOOL_SAVES, SEAT_FROM, TAKEN_BACK, bonusOf, guestsPay, noStrikes, ownedPart, partCost, patience, schoolCost } from "../../src/aviation/airline/staff.ts";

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

test("better things to learn with and students of others are added to a school that is open", () => {
  const add = (kind: "pilots" | "mechanics", part: "better" | "guests"): Decision => ({ do: "schoolAdd", kind, add: part });
  assert.equal(decide(founding, home, flown, add("pilots", "guests")).refused, "nothing");
  let state: State = { ...flown, schools: [{ kind: "pilots", ready: 0 }] };
  const before = forecast(founding, home, state).staff;
  state = does(does(state, add("pilots", "better")), add("pilots", "guests"));
  assert.ok(Math.abs(flown.cash - state.cash - partCost(flown, "pilots", "better") - partCost(flown, "pilots", "guests")) < 1e-9);
  assert.equal(decide(founding, home, state, add("pilots", "better")).refused, "nothing");
  assert.equal(forecast(founding, home, state).staff, before);
  for (let month = 0; month < PART_MONTHS.better; month += 1) state = pass(founding, home, quiet(state));
  assert.deepEqual(state.news.filter(({ kind }) => kind === "schoolReady").map(({ school, part }) => [school, part]).slice(-1), [["pilots", "better"]]);
  const bare: State = { ...state, schools: [{ kind: "pilots", ready: 0 }] };
  assert.ok(forecast(founding, home, state).staff < forecast(founding, home, bare).staff);
  assert.ok(conditionsOf(state).crew < conditionsOf(bare).crew && nameAhead(state) > nameAhead(bare));
  assert.ok(guestsPay({ ...state, regard: 80 }, "pilots") > guestsPay({ ...state, regard: 40 }, "pilots"));
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(state)))!.schools, state.schools);
});

test("mechanics of its own make repairs cheaper, and crews learn faster from a pilot school", () => {
  const taught: State = { ...flown, schools: [{ kind: "mechanics", ready: 0 }] };
  const upkeep = (state: State): number => resultOf(home, state, state.routes[0]!).upkeep;
  assert.ok(Math.abs(upkeep(taught) / upkeep(flown) - (1 - SCHOOL_SAVES.mechanics)) < 1e-9);
  const stuck = { events: [{ kind: "grounded" as const, model: "ax180", until: 999 }] };
  assert.ok(flying({ ...taught, ...stuck }, "lhr", "ax180") > flying({ ...flown, ...stuck }, "lhr", "ax180"));
  const growing: State = { ...flown, trained: 0, fleet: [{ model: "ax180", owned: 0, rented: 20 }] };
  assert.ok(rushAhead({ ...growing, schools: [{ kind: "pilots", ready: 0, better: 0 }] }, 0).months < rushAhead(growing, 0).months);
  // A larger airline needs larger schools.
  assert.ok(schoolCost(growing, "mechanics") > schoolCost(flown, "mechanics"));
});

test("crews with shares can get a part of the profit and a seat on the board", () => {
  const extra = (extra: "bonus" | "seat", on = true): Decision => ({ do: "ownersExtra", extra, on });
  assert.equal(decide(founding, home, flown, extra("bonus")).refused, "nothing");
  // Its own aircraft cost no rent, so that there is a profit to share.
  const young: State = { ...flown, fleet: [{ model: "ax180", owned: 3, rented: 0, since: 30 }], owners: { level: 2, part: 0.01 } };
  assert.equal(decide(founding, home, young, extra("seat")).refused, "nothing");
  const shared = does(young, extra("bonus"));
  const [before, after] = [forecast(founding, home, young), forecast(founding, home, shared)];
  assert.ok(before.profit > 0 && after.staff > before.staff && nameAhead(shared) > nameAhead(young));
  // In a bad month there is nothing to share.
  assert.equal(bonusOf(shared, -3), 0);
  const seated = does({ ...shared, owners: { level: 2, part: SEAT_FROM, bonus: true } }, extra("seat"));
  const ask = { kind: "pay" as const, sum: 1, raise: 0.04 };
  const [calm, angry] = [seated, { ...seated, owners: { level: 2 as const, part: SEAT_FROM } }].map((state) => answer({ ...state, sour: 0, ask }, false).state!.sour) as [number, number];
  assert.ok(calm < angry);
  // Less shares keep them; taking all back ends them, and costs the name more.
  assert.ok(does({ ...seated, owners: { ...seated.owners!, part: 0.08 } }, { do: "owners", level: 1 }).owners!.seat);
  assert.equal(does(seated, { do: "owners", level: 0 }).regard, seated.regard - TAKEN_BACK - EXTRA_BACK.seat);
  const ended = does(seated, extra("bonus", false));
  assert.deepEqual([ended.owners, ended.regard], [{ level: 2, part: SEAT_FROM, seat: true }, seated.regard - EXTRA_BACK.bonus]);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(seated)))!.owners, seated.owners);
});
