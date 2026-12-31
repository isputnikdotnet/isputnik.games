import assert from "node:assert/strict";
import { test } from "vitest";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { appealOf } from "../../src/aviation/airline/cabins.ts";
import { BUILDING, INVESTORS, factoryCost, factoryNow, freeName, grantOf, levelOf, newWork, offerOf, stagesOf, tooEarly } from "../../src/aviation/airline/factory.ts";
import { forecast, soundState, workOf, worth, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { HELPED, helpIn, study, type Study } from "../../src/aviation/airline/makers.ts";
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
