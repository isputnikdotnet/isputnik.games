import assert from "node:assert/strict";
import { test } from "vitest";
import { decide, type Decision } from "../../src/aviation/airline/decisions.ts";
import { begin, forecast, openMore, pass, sign, soundState, taxFree, type Route, type State } from "../../src/aviation/airline/game.ts";
import { supportOf } from "../../src/aviation/airline/events.ts";
import { BEGIN_MONTHS, CONTRACT_LASTS, MISSED_MOST, isFlown, offersNow } from "../../src/aviation/airline/contracts.ts";
import { BRANCHES, FIRST_STEPS, MARKS, STEPS, STEP_IDS, buildLock, newMarks, stepOf } from "../../src/aviation/airline/progress.ts";
import { STANDARD, modelOf } from "../../src/aviation/airline/market.ts";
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
  // Some of it is there from the first day.
  assert.deepEqual(FIRST_STEPS, ["board", "region", "company"]);
  assert.equal(new Set(MARKS.map(({ id }) => id)).size, MARKS.length);
});

test("what isn't open yet is refused, and opens by itself", () => {
  const { founding, home, state } = airline();
  const menus = readyMenus("usual");
  const locked: Decision[] = [{ do: "base", city: "krk" }, { do: "manager", on: true }, { do: "lounge", city: "waw", open: true }, { do: "terminal", city: "waw" }, { do: "partner", zone: "asia", join: true }, { do: "takeOver", rival: "x" },
    { do: "style", kind: "looks", level: 2 }, { do: "order", model: "ax180", count: 3 }, { do: "develop", design: TEMPLATES.narrow, part: 2 }];
  for (const decision of locked) assert.equal(decide(founding, home, state, decision).refused, "locked", JSON.stringify(decision));
  // Service on board needs nothing.
  for (const decision of [{ do: "style", kind: "looks", level: 1 }, { do: "savePlan", name: "Sun", menus }] as Decision[]) assert.ok(decide(founding, home, state, decision).state, JSON.stringify(decision));
  const flying: State = { ...state, fleet: [{ model: "ax180", owned: 0, rented: 3 }], routes: ["lhr", "par", "ber", "fco"].map((to) => route(to, 3)) };
  // However fast it grows, some things take their time.
  const soon = decide(founding, home, flying, { do: "plan", to: "vie", model: "ax180", flights: 3, price: 1 }).state!;
  assert.deepEqual(soon.steps, FIRST_STEPS);
  assert.deepEqual(openMore(home, { ...soon, month: 4 }).steps.filter((id) => !FIRST_STEPS.includes(id)), ["lounge", "manager"]);
  const fifth = decide(founding, home, { ...flying, month: 12 }, { do: "plan", to: "vie", model: "ax180", flights: 3, price: 1 }).state!;
  assert.deepEqual(fifth.steps.filter((id) => !FIRST_STEPS.includes(id)), ["lounge", "base", "manager", "order"]);
  assert.deepEqual(fifth.news.map(({ kind, step }) => [kind, step]), ["lounge", "base", "manager", "order"].map((step) => ["opened", step]));
  assert.ok(decide(founding, home, fifth, { do: "manager", on: true }).state?.manager);
  // It stays open, and is told once.
  const fewer = decide(founding, home, fifth, { do: "drop", to: "vie" }).state!;
  assert.deepEqual([fewer.steps, fewer.news], [fifth.steps, fifth.news]);
});

test("a new group can take its flights at once", () => {
  const { founding, home, state } = airline();
  const next = decide(founding, home, state, { do: "savePlan", name: "Far", menus: readyMenus("far"), use: ["short", "long"] }).state!;
  assert.deepEqual(next.service.use, { ...state.service.use, short: "Far", long: "Far" });
});

test("marks are reached once", () => {
  const { founding, home, state } = airline();
  const three: State = { ...state, fleet: [{ model: "ax180", owned: 0, rented: 2 }], routes: ["lhr", "par", "ber"].map((to) => route(to)) };
  const next = pass(founding, home, three);
  assert.ok(next.marks.includes("routes-3"));
  assert.ok(next.news.some(({ kind, mark }) => kind === "mark" && mark === "routes-3"));
  assert.deepEqual(newMarks(home, { ...next, routes: three.routes }), []);
});

test("after its first aircraft a company may build anything", () => {
  const { home, state } = airline();
  const made = (seats: number, risky = false) => ({ model: { ...STANDARD[0]!, seats }, risky });
  assert.deepEqual([made(80), made(180), made(80, true)].map((each) => buildLock(state, each)), [null, "future", "future"]);
  const line = { design: TEMPLATES.regional, model: "own-1", part: 2, since: 0, unit: 20, sold: 0 };
  const now = openMore(home, { ...state, lines: [line] });
  assert.deepEqual([made(80), made(180), made(400), made(80, true)].map((each) => buildLock(now, each)), [null, null, null, null]);
});

test("the state asks only for flights the airline can make, and not for the same ones all the time", () => {
  const { home, state } = airline("state", "nz", "akl");
  const places = (model: string): string[] => Array.from({ length: 30 }, (_, at) => offersNow(home, { ...state, tenders: [], month: (at + 1) * 4, fleet: [{ model, owned: 0, rented: 1 }] })).flatMap((each) => each.filter(({ kind }) => kind === "region").map(({ place }) => place));
  const jet = places("ax180");
  assert.ok(jet.length > 3 && new Set(jet).size > 1);
  assert.ok(jet.every((id, at) => placeOf(id)!.runway >= modelOf("ax180").runway && id !== jet[at - 1]), jet.join());
  assert.ok(state.tenders.every(({ place }) => place !== "nsn"));
  // A city abroad is really small.
  const swiss = airline("investors", "ch", "zrh");
  for (let month = 4; month < 80; month += 4) for (const { kind, place } of offersNow(swiss.home, { ...swiss.state, tenders: [], month, fleet: [{ model: "ax180", owned: 0, rented: 1 }] })) if (kind === "region") assert.ok(placeOf(place)!.people <= 0.6, place);
});

test("a contract is paid while it is flown, and lost when it is not", () => {
  const { founding, home, state } = airline("state", "by", "msq");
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
  const { steps: _, marks: __, tenders: ___, contracts: ____, finished: _____, ...before } = state;
  const plain = soundState(home, JSON.parse(JSON.stringify(before)))!;
  assert.deepEqual([plain.steps, plain.marks], [FIRST_STEPS, []]);
  const large = soundState(home, JSON.parse(JSON.stringify({ ...before, month: 23, fleet: [{ model: "ax180", owned: 0, rented: 12 }], base: "krk", partners: ["asia"], routes: Array.from({ length: 9 }, (_x, at) => route(["lhr", "par", "ber", "fco", "mad", "bcn", "ams", "vie", "prg"][at]!)) })))!;
  assert.deepEqual(large.steps, ["board", "lounge", "partner", "terminal", "base", "manager", "schools", "region", "business", "order", "company"]);
  assert.ok(large.marks.includes("routes-3"));
  // Kept and read again it stays the same, and nonsense is thrown out. Points from before are gone.
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(large))), large);
  const odd = soundState(home, { ...large, steps: ["crews", "medium", "magic"], marks: ["x"], points: 4, contracts: [{ place: "nowhere" }] })!;
  assert.deepEqual([odd.steps.includes("crews"), odd.steps.length, odd.marks, "points" in odd, odd.contracts], [true, large.steps.length + 1, [], false, []]);
});
