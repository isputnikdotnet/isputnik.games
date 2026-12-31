import assert from "node:assert/strict";
import { test } from "vitest";
import { MOST_MONTHS, decide } from "../../src/aviation/airline/decisions.ts";
import { PIECE, PIECES, INVESTORS, factoryCost, factoryNow, nextVersion, offerOf, withParts, type Piece } from "../../src/aviation/airline/factory.ts";
import { forecast, soundState, workOf, worth, type State } from "../../src/aviation/airline/game.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { readyDesign, study, type Study } from "../../src/aviation/airline/makers.ts";
import { soundDesign } from "../../src/aviation/design/sound.ts";
import { begin } from "./all-open.ts";

const start = () => { const { founding, home, state } = begin({ country: "us", city: "nyc", backer: "own", extras: [] }, 4)!; return { founding, home, state: { ...state, cash: 5000, factory: null } as State }; };
const { founding, home, state: rich } = start();
const go = (state: State, ...decisions: Parameters<typeof decide>[3][]): State => decisions.reduce((now, decision) => { const { state: next, refused } = decide(founding, home, now, decision); assert.equal(refused, undefined); return next!; }, state);
const pass = (state: State, months: number): State => {
  let now = state;
  for (let month = 0; month < months; month += 1) {
    if (now.ask) now = go(now, { do: "answer", yes: false });
    now = go(now, { do: "pass", months: 1 });
  }
  return now;
};
const small = soundDesign(readyDesign("small"))!;
const made = (design: typeof small): Study => { const it = study(design, "us"); assert.ok(typeof it !== "string"); return it; };

test("a factory comes first, paid by the airline or by investors", () => {
  assert.equal(decide(founding, home, rich, { do: "develop", design: small, part: 40 }).refused, "noFactory");
  assert.equal(decide(founding, home, { ...rich, steps: [] }, { do: "factory", investors: true }).refused, "locked");
  assert.equal(decide(founding, home, rich, { do: "developPart", piece: "wings" }).refused, "nothing");
  const own = go(rich, { do: "factory", investors: false });
  assert.equal(own.cash, rich.cash - factoryCost(rich));
  assert.ok(own.factory!.owed === 0 && Math.abs(worth(own, "us") - worth(rich, "us")) < 0.01);
  const helped = go({ ...rich, cash: 1 }, { do: "factory", investors: true });
  assert.equal(helped.cash, 1 + factoryCost(rich));
  assert.equal(helped.factory!.owed, offerOf(rich).owed);
  assert.ok(Math.abs(worth(helped, "us") - worth({ ...rich, cash: 1 }, "us")) < 0.01);
  assert.equal(decide(founding, home, own, { do: "factory", investors: true }).refused, "already");
  assert.ok(MOST_MONTHS > 0);
});

test("a part of its own takes months, and is then better and cheaper than a bought one", () => {
  for (const piece of PIECES) {
    const { best, own } = PIECE[piece];
    assert.ok(own.fuel < best.fuel && own.unit < 1 && best.unit > 1);
  }
  let state = go(rich, { do: "factory", investors: false });
  assert.equal(decide(founding, home, state, { do: "supply", piece: "engines", from: "own" }).refused, "nothing");
  state = go(state, { do: "supply", piece: "engines", from: "best" }, { do: "developPart", piece: "engines" });
  assert.equal(decide(founding, home, state, { do: "developPart", piece: "engines" }).refused, "already");
  const bought = made(withParts(state, small));
  const usual = made(small);
  assert.ok(bought.model.fuel < usual.model.fuel && bought.unit > usual.unit);
  state = pass(state, PIECE.engines.months);
  assert.ok(state.factory!.own.includes("engines") && state.factory!.use.engines === "own" && state.news.some(({ kind, piece }) => kind === "partReady" && piece === "engines"));
  const own = made(withParts(state, small));
  assert.ok(own.model.fuel < bought.model.fuel && own.unit < usual.unit && own.better > bought.better);
});

const built = (): State => {
  let state = go(rich, { do: "factory", investors: true }, { do: "develop", design: small, part: 40 });
  while (state.project) state = pass(state, 1);
  return state;
};

test("investors get their part of the sales until they are paid", () => {
  let state = built();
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
  let state = built();
  const [line] = state.lines;
  assert.equal(nextVersion(state, line!.design), null);
  state = pass(go(state, { do: "developPart", piece: "wings" }), PIECE.wings.months);
  const next = nextVersion(state, line!.design)!;
  assert.equal(next.name, "Ember 100 B");
  const drawing = withParts(state, next);
  const it = made(drawing);
  const { cost, months } = workOf(state, drawing, it);
  assert.ok(cost < it.cost * 0.35 && months < it.months / 2);
  state = go(state, { do: "develop", design: next, part: 40 });
  while (state.project) state = pass(state, 1);
  assert.equal(state.lines.length, 2);
  assert.ok(modelOf(state.lines[1]!.model).fuel < modelOf(line!.model).fuel);
  assert.equal(nextVersion(state, line!.design), null);
});

test("what is kept is read again as it was", () => {
  let state = built();
  state = go(state, { do: "supply", piece: "body", from: "best" }, { do: "developPart", piece: "systems" }, { do: "develop", design: { ...small, name: "Another" }, part: 5 });
  const again = soundState(home, JSON.parse(JSON.stringify(state)))!;
  assert.deepEqual(again.factory, state.factory);
  assert.deepEqual(again.lines, state.lines);
  assert.deepEqual(again.project, state.project);
  // An airline that built aircraft before there were factories has one; others have none.
  const { factory: _, ...before } = state;
  assert.ok(soundState(home, before)!.factory);
  const { factory: __, ...plain } = rich;
  assert.equal(soundState(home, plain)!.factory, null);
  const bad = soundState(home, { ...state, factory: { ...state.factory, owed: "x", use: { wings: "own", body: 4 }, own: ["sail"], working: [{ piece: "sail" as Piece, until: 3 }] } })!.factory!;
  assert.ok(bad.owed === 0 && bad.own.length === 0 && bad.working.length === 0 && Object.values(bad.use).every((from) => from === "usual"));
});
