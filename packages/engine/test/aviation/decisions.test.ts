import assert from "node:assert/strict";
import { afterEach, test } from "vitest";
import { decide, type Decision } from "../../src/aviation/airline/decisions.ts";
import { begin, soundState, worth, type State } from "../../src/aviation/airline/game.ts";
import { MODELS, STANDARD, modelOf } from "../../src/aviation/airline/market.ts";
import { NO_LISTS, keepLists, putInUse } from "../../src/aviation/airline/own-lists.ts";
import { rivalsOf } from "../../src/aviation/airline/rivals.ts";
import { writeAircraft } from "../../src/aviation/airline/lists.ts";
import { TEMPLATES } from "../../src/aviation/design/catalog.ts";

afterEach(() => { putInUse(NO_LISTS); });
const first = () => begin({ country: "pl", city: "waw", backer: "fund", extras: [] }, 77)!;
function play(state: State, decisions: Decision[], each?: (state: State) => void): State {
  const { founding, home } = first();
  return decisions.reduce((now, decision) => {
    const { state: next, refused } = decide(founding, home, now, decision, each);
    assert.equal(refused, undefined, `${JSON.stringify(decision)}: ${refused}`);
    return next!;
  }, state);
}
const YEAR: Decision[] = [{ do: "rent", model: "sb106" }, { do: "plan", to: "lhr", model: "sb106", flights: 7, price: 1 }, { do: "pass", months: 1 }, { do: "pass", months: 1 }, { do: "answer", yes: true }, { do: "pass", months: 1 }, { do: "pass", months: 1 }];

test("the same decisions always make the same airline, also through a store", () => {
  const { state, home } = first();
  const one = play(state, YEAR);
  const kept = soundState(home, JSON.parse(JSON.stringify(play(state, YEAR.slice(0, 3)))))!;
  assert.deepEqual(play(kept, YEAR.slice(3)), one);
  assert.equal(one.month, 4);
});

test("every month that passes is seen", () => {
  const months: number[] = [];
  play(first().state, [{ do: "pass", months: 3 }], ({ month }) => months.push(month));
  assert.deepEqual(months, [1, 2, 3]);
});

test("decisions the screen would never send are refused, not played", () => {
  const { founding, home, state } = first();
  const rented = play(state, YEAR.slice(0, 1));
  const bad: Decision[] = [
    { do: "buy", model: "nothing" }, { do: "rent", model: "" }, { do: "order", model: "sb106", count: 0.5 }, { do: "order", model: "sb106", count: -3 }, { do: "share", maker: "Nobody", how: "buy" },
    { do: "plan", to: "lhr", model: "ax525", flights: 1, price: 1 }, { do: "plan", to: "lhr", model: "sb106", flights: 1.5, price: 1 }, { do: "plan", to: "lhr", model: "sb106", flights: 1, price: 50 },
    { do: "plan", to: "nowhere", model: "sb106", flights: 1, price: 1 }, { do: "pass", months: 500 }, { do: "pass", months: 0 }, { do: "repay", sum: -5 }, { do: "answer", yes: true }, { do: "giveUp" },
    { do: "develop", design: TEMPLATES.narrow, part: 3 }, { do: "part", model: "nothing", how: "sell" }
  ];
  for (const decision of bad) assert.ok(decide(founding, home, rented, decision).refused, JSON.stringify(decision));
});

test("one player's lists leave nothing behind for the next", () => {
  const own = writeAircraft([{ ...STANDARD[0]!, id: "mine", name: "Mine", maker: "Me" }]);
  putInUse({ aircraft: own, airlines: "name,country,kind\nMy Rival,pl,cheap\n", old: null });
  assert.deepEqual(MODELS.map(({ id }) => id), ["mine"]);
  assert.deepEqual(rivalsOf("pl").map(({ name }) => name), ["My Rival"]);
  const flying = play(first().state, [{ do: "rent", model: "mine" }]);
  const kept = keepLists({ aircraft: null, airlines: null }, flying);
  assert.ok(kept.old?.includes("mine"));
  putInUse(kept);
  assert.equal(MODELS.length, STANDARD.length);
  assert.equal(modelOf("mine").name, "Mine");
  putInUse(NO_LISTS);
  assert.equal(modelOf("mine"), undefined);
  assert.ok(worth(first().state) !== 0);
});
