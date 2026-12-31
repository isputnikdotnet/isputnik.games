import assert from "node:assert/strict";
import { test } from "vitest";
import { decide, type Decision } from "../../src/aviation/airline/decisions.ts";
import { begin, forecast, pass, progressTo, sign, soundState, taxFree, type Route, type State } from "../../src/aviation/airline/game.ts";
import { supportOf } from "../../src/aviation/airline/events.ts";
import { BEGIN_MONTHS, CONTRACT_LASTS, MISSED_MOST, isFlown, offersNow } from "../../src/aviation/airline/contracts.ts";
import { BRANCHES, FIRST_POINTS, MARKS, STEPS, STEP_IDS, buildLock, costOfStep, newMarks, stepBar, stepOf } from "../../src/aviation/airline/progress.ts";
import { STANDARD } from "../../src/aviation/airline/market.ts";
import { TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { COUNTRIES } from "../../src/aviation/airline/world.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { readyMenus } from "../../src/aviation/airline/service.ts";

const airline = (backer: "fund" | "state" = "fund", country = "pl", city = "waw", year?: number) => begin({ country, city, backer, extras: [], ...(year ? { year } : {}) } as never, 77)!;
const route = (to: string, flights = 7, model = "ax180"): Route => ({ to, model, flights, price: 1, opened: 0 });
const quiet = (state: State): State => ({ ...state, ask: null, news: [] });

test("every step can be reached, stands in its own place and comes after what it needs", () => {
  assert.deepEqual(new Set(STEPS.map(({ id }) => id)), new Set(STEP_IDS));
  for (const step of STEPS) {
    assert.ok(BRANCHES.includes(step.branch));
    for (const id of step.needs) { const before = stepOf(id)!; assert.ok(before.branch === step.branch && before.col < step.col, step.id); }
    assert.equal(STEPS.filter(({ branch, col, row }) => branch === step.branch && col === step.col && row === step.row).length, 1, step.id);
  }
  // A great airline can open nearly everything; a new one must choose.
  const all = STEPS.reduce((sum, { points }) => sum + points, 0);
  const most = FIRST_POINTS + MARKS.reduce((sum, { points }) => sum + points, 0);
  assert.ok(most >= all && most < all * 1.5, `${most} points for ${all}`);
  assert.equal(new Set(MARKS.map(({ id }) => id)).size, MARKS.length);
});

test("what isn't open yet is refused, and opens with points", () => {
  const { founding, home, state } = airline();
  const menus = readyMenus("usual");
  const locked: Decision[] = [{ do: "base", city: "krk" }, { do: "manager", on: true }, { do: "lounge", city: "waw", open: true }, { do: "terminal", city: "waw" }, { do: "partner", zone: "asia", join: true }, { do: "takeOver", rival: "x" },
    { do: "style", kind: "looks", level: 2 }, { do: "savePlan", name: "Sun", menus }, { do: "order", model: "ax180", count: 3 }, { do: "develop", design: TEMPLATES.narrow, part: 2 }];
  for (const decision of locked) assert.equal(decide(founding, home, state, decision).refused, "locked", JSON.stringify(decision));
  for (const decision of [{ do: "style", kind: "looks", level: 1 }, { do: "progress", step: "manager" }] as Decision[]) assert.ok(decide(founding, home, state, decision).state, JSON.stringify(decision));
  const one = decide(founding, home, state, { do: "progress", step: "manager" }).state!;
  assert.equal(one.points, FIRST_POINTS - 1);
  assert.ok(decide(founding, home, one, { do: "manager", on: true }).state?.manager);
  assert.equal(progressTo(home, one, "manager").refused, "already");
  assert.equal(progressTo(home, one, "partner").refused, "locked");
  assert.equal(progressTo(home, one, "nonsense").refused, "nothing");
  assert.equal(progressTo(home, { ...one, points: 0 }, "base").refused, "noPoints");
  assert.equal(progressTo(home, { ...one, steps: ["board"], regard: 50 }, "best").refused, "waitsFor");
});

test("reaching marks gives points once", () => {
  const { founding, home, state } = airline();
  const three: State = { ...state, fleet: [{ model: "ax180", owned: 0, rented: 2 }], routes: ["lhr", "par", "ber"].map((to) => route(to)) };
  const next = pass(founding, home, three);
  assert.ok(next.marks.includes("routes-3"));
  assert.equal(next.points, FIRST_POINTS + next.marks.length);
  assert.ok(next.news.some(({ kind, mark }) => kind === "mark" && mark === "routes-3"));
  const later = pass(founding, home, quiet({ ...next, routes: [] }));
  assert.equal(later.points - next.points, later.marks.length - next.marks.length);
  assert.deepEqual(newMarks(home, { ...next, routes: three.routes }), []);
});

test("an aircraft of its own takes research, and each size its own", () => {
  const { founding, home, state } = airline();
  const rich: State = { ...state, cash: 500, points: 10, steps: ["company"] };
  const step = stepOf("small")!;
  const begun = progressTo(home, rich, "small").state!;
  assert.equal(begun.cash, 500 - costOfStep(rich, step));
  assert.deepEqual([begun.steps, begun.research], [["company"], { step: "small", until: step.months }]);
  assert.equal(stepBar({ ...begun, steps: ["company", "small"] }, stepOf("medium")!), "busy");
  let now = begun;
  for (let month = 0; month < step.months!; month += 1) now = pass(founding, home, quiet(now));
  assert.ok(now.steps.includes("small") && now.research === null && now.news.some(({ kind }) => kind === "opened"));
  const made = (seats: number, risky = false) => ({ model: { ...STANDARD[0]!, seats }, risky });
  assert.equal(buildLock(now, made(80)), null);
  assert.equal(buildLock(now, made(180)), "medium");
  assert.equal(buildLock(now, made(400)), "large");
  assert.equal(buildLock(now, made(80, true)), "future");
  // Every country may put money into the company.
  const desert = airline("state", "nz", "akl");
  assert.equal(stepBar({ ...desert.state, steps: ["company"], points: 9, cash: 100 }, step), null);
  const early = airline("fund", "us", "nyc", 1960);
  assert.ok(costOfStep(early.state, step) < step.cost! * 0.7);
});

test("a contract is paid while it is flown, and lost when it is not", () => {
  const { founding, home, state } = airline("state", "by", "msq");
  assert.deepEqual(state.steps, ["region"]);
  const offer = state.tenders[0]!;
  assert.equal(offer.kind, "region");
  const signed = sign(state, offer.place).state!;
  assert.equal(sign(signed, offer.place).refused, "nothing");
  const flies: State = { ...signed, fleet: [{ model: "sb106", owned: 0, rented: 2 }], routes: [route(offer.place, offer.flights, "sb106")] };
  assert.equal(supportOf(signed), 0);
  assert.equal(supportOf(flies), offer.sum);
  assert.ok(Math.abs(forecast(founding, home, flies).aid - forecast(founding, home, { ...flies, contracts: [] }).aid - offer.sum) < 1e-9);
  let kept = flies;
  for (let month = 0; month < CONTRACT_LASTS.region; month += 1) kept = pass(founding, home, quiet({ ...kept, cash: 100 }));
  assert.deepEqual([kept.finished, kept.contracts.length], [1, 0]);
  assert.ok(kept.marks.includes("contracts-1"));
  let lost: State = signed;
  for (let month = 0; month < BEGIN_MONTHS + MISSED_MOST; month += 1) { lost = pass(founding, home, quiet({ ...lost, cash: 100 })); if (month < BEGIN_MONTHS + MISSED_MOST - 1) assert.equal(lost.contracts.length, 1, `month ${month}`); }
  assert.deepEqual([lost.finished, lost.contracts.length], [0, 0]);
  assert.ok(lost.regard < 50);
});

test("every country gets offers it can fly and that pay", () => {
  for (const { id, cities, backers } of COUNTRIES) for (const year of [undefined, 1960]) {
    const made = begin({ country: id, city: [...cities].sort((one, two) => two.travellers - one.travellers)[0]!.id, backer: backers[0]!.kind, extras: [], ...(year ? { year } : {}) } as never, 5);
    if (!made) continue;
    const { home, state } = made;
    const offers = offersNow(home, { ...state, steps: ["region", "business", "official"], tenders: [] });
    if (!year) assert.equal(offers.length, 3, `${id}: ${offers.map(({ kind }) => kind).join()}`);
    for (const { sum, place, kind } of offers) {
      assert.ok(sum > 0 && sum < 2 && placeOf(place)!.id !== home.id, `${id} ${kind} ${sum}`);
      if (kind === "official") assert.notEqual(placeOf(place)!.country, home.country);
    }
  }
});

test("companies pay only for aircraft with a business class", () => {
  const asks = { kind: "business", place: "lhr", flights: 12, sum: 0.3, until: 9 } as const;
  const without = STANDARD.find(({ business }) => business === 0)!.id;
  const withSome = STANDARD.find(({ business }) => business >= 8)!.id;
  assert.equal(isFlown(asks, [route("lhr", 20, without)]), false);
  assert.equal(isFlown(asks, [route("lhr", 6, withSome), { ...route("lhr", 6, withSome), from: "bcn" }]), true);
});

test("less tax and an airline from before", () => {
  const { home, state } = airline();
  assert.equal(taxFree({ ...state, steps: ["taxes"] }), taxFree(state) * 2);
  const { steps: _, marks: __, points: ___, research: ____, tenders: _____, contracts: ______, finished: _______, ...before } = state;
  const plain = soundState(home, JSON.parse(JSON.stringify(before)))!;
  assert.deepEqual([plain.steps, plain.points, plain.marks], [[], FIRST_POINTS, []]);
  const large = soundState(home, JSON.parse(JSON.stringify({ ...before, fleet: [{ model: "ax180", owned: 0, rented: 12 }], base: "krk", partners: ["asia"], routes: Array.from({ length: 9 }, (_x, at) => route(["lhr", "par", "ber", "fco", "mad", "bcn", "ams", "vie", "prg"][at]!)) })))!;
  assert.deepEqual(large.steps, ["board", "lounge", "partner", "base"]);
  assert.ok(large.points >= FIRST_POINTS && large.marks.includes("routes-3"));
  // Kept and read again it stays the same, and nonsense is thrown out.
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(large))), large);
  const odd = soundState(home, { ...large, steps: ["base", "magic"], marks: ["x"], points: -4, research: { step: "base", until: 3 }, contracts: [{ place: "nowhere" }] })!;
  assert.deepEqual([odd.steps, odd.marks, odd.points, odd.research, odd.contracts], [["base"], [], 0, null, []]);
});
