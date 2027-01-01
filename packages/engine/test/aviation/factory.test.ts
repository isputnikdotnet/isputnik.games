import assert from "node:assert/strict";
import { test } from "vitest";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { appealOf } from "../../src/aviation/airline/cabins.ts";
import { BUILDING, GROWING, INVESTORS, growth, growthPays, factoryCost, factoryNow, freeName, grantOf, levelOf, newWork, offerOf, stagesOf, tooEarly } from "../../src/aviation/airline/factory.ts";
import { fitsOf } from "../../src/aviation/airline/manager.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { sensible } from "./player.ts";
import { forecast, ordinary, soundState, workOf, worth, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { BUILDS, HELPED, besideOwn, firstOrders, getsOf, helpIn, lineNow, mayTake, priceOf, study, type Study } from "../../src/aviation/airline/makers.ts";
import { PLANS, SHAPES, SIZES, drawPlane, reachable } from "../../src/aviation/airline/planner.ts";
import { COUNTRIES } from "../../src/aviation/airline/world.ts";
import { EXTRA, EXTRA_IDS, PIECE, PIECES, POWER, POWER_KINDS, USUAL_POWER, equipped } from "../../src/aviation/design/pieces.ts";
import { soundDesign } from "../../src/aviation/design/sound.ts";
import type { Design } from "../../src/aviation/design/types.ts";
import { begin, planned } from "./all-open.ts";

const { founding, home, state: first } = begin({ country: "us", city: "nyc", backer: "own", extras: [] }, 4)!;
const rich: State = { ...first, cash: 5000, factory: null };
const go = (state: State, ...decisions: Parameters<typeof decide>[3][]): State => decisions.reduce((now, decision) => { const { state: next, refused } = decide(founding, home, now, decision); assert.equal(refused, undefined); return next!; }, state);
const pass = (state: State, months: number): State => {
  let now = state;
  for (let month = 0; month < months; month += 1) {
    if (now.ask) now = go(now, { do: "answer", yes: false });
    now = go(now, { do: "pass", months: 1 });
  }
  return now;
};
const small = planned("small");
const made = (design: Design): Study => { const it = study(design, "us"); assert.ok(typeof it !== "string"); return it; };
const found = (investors: boolean) => ({ do: "factory", investors, name: " Blue   Wing " }) as const;
const build = (state: State, design: Design): State => { let now = go(state, { do: "develop", design, part: 40 }); while (now.project) now = pass(now, 1); return now; };

test("the player names the company, and the state pays a part of the factory", () => {
  assert.equal(decide(founding, home, rich, { do: "develop", design: small, part: 40 }).refused, "noFactory");
  assert.equal(decide(founding, home, { ...rich, steps: [] }, found(true)).refused, "locked");
  assert.equal(decide(founding, home, rich, { do: "factory", investors: true, name: "  " }).refused, "nothing");
  const { grant, rest, given, owed } = offerOf(rich, "us");
  assert.ok(grant > 0 && Math.abs(grant + rest - factoryCost(rich)) < 1e-9);
  const own = go(rich, found(false));
  assert.equal(own.factory!.name, "Blue Wing");
  assert.ok(Math.abs(own.cash - rich.cash + rest) < 1e-9 && own.factory!.owed === 0);
  assert.ok(Math.abs(worth(own, "us") - worth(rich, "us") - grant) < 0.01);
  const helped = go({ ...rich, cash: 1 }, found(true));
  assert.ok(Math.abs(helped.cash - 1 - factoryCost(rich)) < 1e-9);
  assert.deepEqual([helped.factory!.given, helped.factory!.owed], [given, owed]);
  assert.equal(decide(founding, home, own, found(true)).refused, "already");
  assert.equal(decide(founding, home, { ...rich, cash: rest - 0.1 }, found(false)).refused, "noMoney");
  for (const { id } of COUNTRIES) assert.ok(grantOf(id) >= 0.5 && helpIn(id) >= HELPED, id);
  assert.equal(grantOf("ru"), 1);
});

test("little can be chosen until the factory stands, and more with every aircraft", () => {
  let state = go(rich, found(false));
  const huge = equipped(small, {}, { windows: "huge" });
  const sky = equipped(small, {}, { ideas: ["sky"] });
  assert.equal(levelOf(state), 0);
  assert.equal(decide(founding, home, state, { do: "develop", design: huge, part: 5 }).refused, "notYet");
  assert.ok(decide(founding, home, state, { do: "develop", design: equipped(small, { wings: "own" }, { windows: "large", ideas: ["quiet"] }), part: 5 }).state);
  state = pass(state, BUILDING);
  assert.ok(levelOf(state) === 1 && state.news.some(({ kind }) => kind === "factoryReady"));
  assert.deepEqual([tooEarly(state, huge), tooEarly(state, sky)], [[], ["sky"]]);
  assert.deepEqual(tooEarly(build(state, small), sky), []);
});

test("a part of its own costs money and months once, and is better and cheaper for good", () => {
  const usual = made(small);
  for (const piece of PIECES) {
    const { best, own } = PIECE[piece];
    assert.ok(own.fuel <= best.fuel && own.runway <= best.runway && own.unit < 1 && best.unit > 1);
    const [bought, mine] = [made(equipped(small, { [piece]: "best" }, {})), made(equipped(small, { [piece]: "own" }, {}))];
    assert.ok(bought.unit > usual.unit && mine.unit < usual.unit && mine.better > bought.better, piece);
    assert.ok(bought.model.fuel < usual.model.fuel || bought.model.runway < usual.model.runway, piece);
  }
  let state = go(rich, found(false));
  const plain = workOf(state, small, usual);
  const drawing = equipped(small, { engines: "own", gear: "best" }, { ideas: ["quiet"] });
  const work = workOf(state, drawing, made(drawing));
  assert.equal(plain.extra, 0);
  assert.ok(work.extra > PIECE.engines.cost - 1 && work.months === plain.months + PIECE.engines.months + EXTRA.quiet.months);
  const begun = go(state, { do: "develop", design: drawing, part: 40 });
  // Partners share the aircraft, not the new parts.
  assert.ok(Math.abs(begun.project!.start - (work.cost * 0.4 + work.extra) * 0.2) < 1e-6);
  const at = stagesOf({ month: begun.month + 5 }, begun.project!);
  assert.deepEqual(at.parts.map(({ from }) => from), ["usual", "usual", "own", "usual", "best"]);
  assert.ok(at.together === 0 && at.parts.every(({ done }) => done >= 0 && done <= 1));
  const end = stagesOf({ month: begun.project!.until }, begun.project!);
  assert.ok(end.flights === 1 && end.together === 1 && end.parts.every(({ done }) => done === 1));
  state = build(state, drawing);
  assert.deepEqual([state.factory!.own, state.factory!.known], [["engines"], ["quiet"]]);
  assert.equal(newWork(state, drawing).cost, 0);
});

test("an engine of its own can be of many kinds, and those of tomorrow come after the first aircraft", () => {
  const like = (power: unknown, year?: number): Design => equipped({ ...small, ...(year ? { year } : {}) }, { engines: "own" }, {}, power);
  assert.equal(like(USUAL_POWER).power, undefined);
  assert.equal(equipped(small, { engines: "best" }, {}, { kind: "hydrogen" }).power, undefined);
  assert.equal(like({ kind: "geared" }, 1985).power, undefined);
  const usual = made(like(undefined));
  for (const kind of POWER_KINDS) if (kind !== "fan") {
    const design = like({ kind, fan: "huge", aim: "strong" });
    assert.deepEqual(soundDesign(design), design);
    assert.ok(made(like({ kind })).better > usual.better || POWER[kind].runway < 1, kind);
  }
  assert.ok(appealOf(made(like({ kind: "hydrogen", aim: "quiet" })).model, 3, 2000).all > appealOf(usual.model, 3, 2000).all);
  let state = pass(go(rich, found(false)), BUILDING);
  const open = like({ kind: "open" });
  assert.equal(decide(founding, home, state, { do: "develop", design: open, part: 5 }).refused, "notYet");
  assert.equal(newWork(state, like({ kind: "geared" })).months, PIECE.engines.months + POWER.geared.months);
  state = build(state, small);
  state = build(state, { ...open, name: "Open one" });
  assert.deepEqual([state.factory!.own, state.factory!.engines, newWork(state, open).cost], [["engines"], ["open"], 0]);
  assert.ok(newWork(state, like({ kind: "hybrid" })).cost > 0);
});

test("a better engine sells more aircraft, and airlines pay more for each", () => {
  const like = (power?: unknown): Study => made(equipped(small, { engines: "own" }, {}, power));
  const [usual, geared, hydrogen] = [like(), like({ kind: "geared" }), like({ kind: "hydrogen" })];
  assert.ok(geared!.rate > usual!.rate && hydrogen!.rate > usual!.rate * 1.2);
  assert.ok(hydrogen!.model.price > usual!.model.price);
});

test("aircraft of one company share their buyers", () => {
  const one = build(go(rich, found(false)), small);
  const old = one.lines[0]!;
  const known = { ...one, month: old.since + 24 };
  const alone = lineNow(known, old, "us");
  const named = (name: string): State["lines"][number] => { const design = { ...small, name }; return { ...old, design, model: made(design).model.id }; };
  const other = named("Second");
  const pair = { ...known, lines: [old, other] };
  const beside = lineNow(pair, old, "us");
  assert.ok(Math.abs(beside.wanted - alone.wanted / 2) < 1e-6, "two that are alike sell as many as one");
  // A new one takes them little by little, and what is said before it is built comes true.
  assert.ok(lineNow({ ...pair, lines: [old, { ...other, since: known.month }] }, old, "us").wanted > beside.wanted * 1.5);
  const said = besideOwn(known, made(small), "us");
  assert.ok(Math.abs(said.keeps - 0.5) < 1e-6 && Math.abs(said.takes[0]!.part - 0.5) < 1e-6);
  const first = besideOwn({ ...known, lines: [] }, made(small), "us");
  assert.ok(first.keeps === 1 && Math.abs(first.builds - BUILDS[0]) < 1e-9 && first.takes.length === 0);
  // More of them never sell less together.
  const five = Array.from({ length: 5 }, (_, at) => named(`Plane ${at}`));
  const all = (count: number): number => { const lines = five.slice(0, count); return lines.reduce((sum, line) => sum + lineNow({ ...known, lines }, line, "us").wanted, 0); };
  for (const count of [2, 3, 4, 5]) assert.ok(all(count) >= all(count - 1) - 1e-6, String(count));
  // The first orders are what others want in its first year.
  const orders = firstOrders(one, old, "us");
  assert.equal(new Set(orders.map(({ zone }) => zone)).size, 3);
  const year = Array.from({ length: 12 }, (_, age) => lineNow({ ...one, month: old.since + age }, old, "us").wanted).reduce((sum, each) => sum + each, 0);
  assert.ok(Math.abs(orders.reduce((sum, { count }) => sum + count, 0) - year) < 3);
  assert.ok(getsOf(2) === 3 && getsOf(10) === 15 && getsOf(40) === 45);
});

test("the factory builds only so many: the airline's own first, then those of others", () => {
  let state = build(go(rich, found(false)), small);
  const { model } = state.lines[0]!;
  const others = (now: State): number => lineNow(now, now.lines[0]!, "us").sold;
  state = { ...state, month: state.month + 24 };
  assert.ok(lineNow(state, state.lines[0]!, "us").wanted > BUILDS[0] && Math.abs(others(state) - BUILDS[0]) < 1e-9);
  assert.equal(mayTake(state, model), 6);
  assert.equal(decide(founding, home, state, { do: "rent", model, count: 7 }).refused, "noneLeft");
  const had = go(state, { do: "rent", model, count: 3 }, { do: "buy", model, count: 2 });
  assert.deepEqual([had.factory!.queue, mayTake(had, model), others(had)], [5, 1, 0]);
  // What it took doesn't change what the company is worth.
  assert.ok(Math.abs(worth(go(state, { do: "rent", model, count: 3 }), "us") + state.cash - go(state, { do: "rent", model, count: 3 }).cash - worth(state, "us")) < 1e-6);
  const later = pass(had, 2);
  assert.ok(later.factory!.queue === 1 && Math.abs(others(later) - 1) < 1e-9 && mayTake(later, model) === 5);
  // Aircraft of other makers are nobody's place on the line.
  assert.equal(go(state, { do: "rent", model: "ax180", count: 3 }).factory!.queue, 0);
});

test("a bigger factory costs money and time, and sells more", () => {
  let state = build(go(rich, found(false)), small);
  assert.equal(decide(founding, home, go(rich, found(false)), { do: "grow" }).refused, "noFactory");
  assert.equal(decide(founding, home, { ...state, cash: 1 }, { do: "grow" }).refused, "noMoney");
  const { all, part, cost } = growth(state, "us")!;
  // Partners pay as much of it as they own of what it builds.
  const line = state.lines[0]!;
  assert.ok(part === line.part && Math.abs(cost - (all * part) / 100) < 1e-9);
  assert.equal(growth({ ...state, lines: [{ ...line, part: 40 }] }, "us")!.part, 40);
  assert.equal(growth({ ...state, lines: [{ ...line, part: 2 }] }, "us")!.part, 2);
  // Both the price and the sales go by the same part, so it pays back as fast for a small one.
  const back = (part: number, asks?: "low" | "high", size = 1): number => growthPays({ ...state, factory: { ...state.factory!, size }, lines: [{ ...line, part, ...(asks ? { asks } : {}) }] }, "us")!.months;
  assert.ok(Math.abs(back(2) / back(5) - 1) < 0.01, `${back(2)} ${back(5)}`);
  // A large one is of use as long as a low price brings buyers for it; a high one sends them away.
  assert.ok(back(5, "high", 3) > back(5, "low", 3), `${back(5, "high", 3)} ${back(5, "low", 3)}`);
  assert.equal(back(5, "high", 5), Infinity);
  const begun = go(state, { do: "grow" });
  assert.ok(Math.abs(state.cash - begun.cash - cost) < 1e-9 && Math.abs(worth(begun, "us") - worth(state, "us")) < 0.01);
  assert.equal(decide(founding, home, begun, { do: "grow" }).refused, "busy");
  state = pass(begun, GROWING);
  assert.ok(state.factory!.size === 2 && state.factory!.bigger === undefined && state.news.some(({ kind, count }) => kind === "factoryBigger" && count === BUILDS[1]));
  assert.equal(decide(founding, home, { ...state, cash: 1e4, factory: { ...state.factory!, size: BUILDS.length } }, { do: "grow" }).refused, "already");
  const kept = soundState(home, JSON.parse(JSON.stringify(begun)))!;
  assert.deepEqual(kept.factory, begun.factory);
  // One that sold aircraft before factories had a size goes on selling.
  const { size: _, queue: __, ...old } = state.factory!;
  assert.deepEqual([soundState(home, JSON.parse(JSON.stringify({ ...state, factory: old })))!.factory!.size, soundState(home, JSON.parse(JSON.stringify({ ...state, factory: null })))!.factory!.size], [3, 3]);
});

test("others pay more for an aircraft that is better than theirs", () => {
  const it = made(small);
  assert.ok(it.better > 1 && Math.abs(it.more - (it.better - 1) / 2) < 1e-9);
  assert.ok(it.model.price > it.unit * 1.5);
});

test("a low price brings buyers, a high one more for each", () => {
  let state = build(go(rich, found(false)), small);
  state = { ...state, month: state.month + 24 };
  const { model } = state.lines[0]!;
  const now = (of: State) => lineNow(of, of.lines[0]!, "us");
  const [low, high] = [go(state, { do: "ask", model, asks: "low" }), go(state, { do: "ask", model, asks: "high" })];
  assert.ok(now(low).wanted > now(state).wanted * 1.3 && now(high).wanted < now(state).wanted * 0.7);
  // A small factory has more buyers than it can serve, so a high price is best; with room for all, a low one.
  const wide = (of: State): State => ({ ...of, factory: { ...of.factory!, size: BUILDS.length } });
  assert.ok(now(high).income > now(state).income && now(low).income < now(state).income);
  assert.ok(now(wide(low)).income > now(wide(state)).income && now(wide(high)).income < now(wide(state)).income);
  assert.equal(priceOf(high, model), priceOf(state, model));
  assert.equal(decide(founding, home, high, { do: "ask", model, asks: "high" }).refused, "nothing");
  assert.deepEqual(go(high, { do: "ask", model, asks: "usual" }).lines, state.lines);
  assert.equal(soundState(home, JSON.parse(JSON.stringify(high)))!.lines[0]!.asks, "high");
});

test("its own aircraft goes to the routes where it does better", () => {
  const { state: flying } = sensible({ country: "us", city: "chi", backer: "investors", extras: [] }, 3, 7919);
  const city = placeOf("chi")!;
  const line = build(go(rich, found(false)), small).lines[0]!;
  const state: State = { ...flying, ask: null, cash: 500, lines: [line], factory: { ...build(go(rich, found(false)), small).factory!, queue: 0 } };
  const { fits, best } = fitsOf(city, state, line.model);
  assert.ok(fits.length > 0 && best && best.routes <= fits.length && best.gain > 0);
  assert.ok(fits.every(({ gain }, at) => gain > 0 && (at === 0 || gain <= fits[at - 1]!.gain)));
  const after = decide(begin({ country: "us", city: "chi", backer: "investors", extras: [] })!.founding, city, state, { do: "flyOwn", model: line.model }).state!;
  assert.equal(after.routes.filter(({ model }) => model === line.model).length, best.routes);
  assert.equal(after.routes.length, state.routes.length);
  assert.ok(best.rented <= mayTake(state, line.model) && after.factory!.queue === best.rented);
  // What was said comes true.
  const profit = (of: State): number => forecast(begin({ country: "us", city: "chi", backer: "investors", extras: [] })!.founding, city, ordinary(of)).profit;
  const alone = (of: State): State => ({ ...of, lines: of.lines.map((each) => ({ ...each, part: 0 })) });
  assert.ok(Math.abs(profit(alone(after)) - profit(alone(state)) - best.gain) < Math.max(0.15, best.gain * 0.35), `${profit(alone(after)) - profit(alone(state))} is not ${best.gain}`);
  assert.equal(decide(founding, home, state, { do: "flyOwn", model: "ax180" }).refused, "nothing");
});

test("passengers and other airlines like a better cabin", () => {
  const plain = made(small);
  const nice = made(equipped(small, {}, { windows: "huge", ideas: ["quiet", "air"] }));
  assert.ok(appealOf(nice.model, 3, 2000).all > appealOf(plain.model, 3, 2000).all * 1.1);
  assert.ok(nice.rate > plain.rate && nice.unit > plain.unit);
  for (const id of EXTRA_IDS) assert.ok(EXTRA[id].appeal > 0 && EXTRA[id].cost > 0);
});

test("investors get their part of the sales until they are paid", () => {
  let state = build(go(rich, found(true)), small);
  const { income, investors } = factoryNow(state, "us");
  assert.ok(investors > 0 && Math.abs(investors - income * INVESTORS) < 1e-9);
  assert.ok(Math.abs(forecast(founding, home, state).makers - income + investors) < 1e-9);
  const { owed } = state.factory!;
  state = pass(state, 1);
  assert.ok(Math.abs(state.factory!.owed - owed + investors) < 1e-9);
  state = pass({ ...state, factory: { ...state.factory!, owed: 0.01 } }, 1);
  assert.ok(state.factory!.owed === 0 && state.news.some(({ kind }) => kind === "paidOff"));
});

test("a new version costs far less, and the old aircraft stays", () => {
  let state = build(go(rich, found(false)), small);
  const name = freeName(state, small.name);
  assert.equal(name, "Test small B");
  const next = equipped({ ...small, name }, { wings: "own" }, { windows: "huge" });
  const it = made(next);
  const { cost, months } = workOf(state, next, it);
  assert.ok(cost < it.cost * 0.35 && months < it.months);
  state = build(state, next);
  assert.equal(state.lines.length, 2);
  assert.ok(modelOf(state.lines[1]!.model).fuel < modelOf(state.lines[0]!.model).fuel);
  assert.equal(freeName(state, "Test small B"), "Test small C");
});

test("the wizard draws what can be built, and nothing that a year didn't know", () => {
  for (const year of [1960, 1985, 2026]) for (const size of SIZES) for (const shape of SHAPES) {
    const { seats, distances, shapes } = PLANS[size];
    if (!shapes.includes(shape)) continue;
    const plane = reachable({ size, seats: seats[0]!, distance: distances.at(-1)!, shape, comfort: "standard" }, year);
    if (!plane) { assert.ok(shape === "strut" || shape === "blended", `${size} ${shape} ${year}`); continue; }
    const design = drawPlane(plane, year)!;
    assert.deepEqual(soundDesign(design), design);
    if (year === 2026 && (shape === "strut" || shape === "blended")) assert.ok(made(design).risky);
  }
});

test("what is kept is read again as it was", () => {
  let state = build(go(rich, found(true)), equipped(small, { body: "own" }, { windows: "large" }));
  state = go(state, { do: "develop", design: equipped({ ...small, name: "Another" }, { gear: "best" }, { ideas: ["bins"] }), part: 5 });
  const again = soundState(home, JSON.parse(JSON.stringify(state)))!;
  assert.deepEqual(again.factory, state.factory);
  assert.deepEqual(again.lines, state.lines);
  assert.deepEqual(again.project, state.project);
  // An airline that built aircraft before there were factories has one; others have none.
  const { factory: _, ...before } = state;
  assert.ok(soundState(home, before)!.factory);
  const { factory: __, ...plain } = rich;
  assert.equal(soundState(home, plain)!.factory, null);
  const bad = soundState(home, { ...state, factory: { ...state.factory, owed: "x", name: 4, own: ["sail"], known: "all" } })!.factory!;
  assert.deepEqual([bad.owed, bad.name, bad.own, bad.known, bad.engines], [0, "", [], [], []]);
});
