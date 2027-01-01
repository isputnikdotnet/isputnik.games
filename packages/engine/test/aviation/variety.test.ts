import assert from "node:assert/strict";
import { test } from "vitest";
import { begin, forecast, hints, soundState, type State } from "../../src/aviation/airline/game.ts";
import { withCabin } from "../../src/aviation/airline/cabins.ts";
import { modelCost, modelsIn, newModelCost, varietyCost } from "../../src/aviation/airline/variety.ts";

const { founding, home, state } = begin({ country: "pl", city: "waw", backer: "fund", extras: [] } as never, 77)!;
const flying = (...fleet: [string, number][]): State => ({ ...state, fleet: fleet.map(([model, rented]) => ({ model, owned: 0, rented })) });

test("one model costs nothing extra, whatever its cabins", () => {
  assert.equal(varietyCost(state), 0);
  const one = flying(["ax180", 3], [withCabin("ax180", "32-10r-110"), 2]);
  assert.deepEqual(modelsIn(one), [{ id: "ax180", count: 5 }]);
  assert.deepEqual([varietyCost(one), newModelCost(one, withCabin("ax180", "32-15r-111")), newModelCost(state, "ax180")], [0, 0, 0]);
  assert.equal(forecast(founding, home, one).models, 0);
});

test("every other model costs money each month, and more in a large airline", () => {
  const two = flying(["ax180", 4], ["ax220", 1]);
  assert.equal(varietyCost(two), modelCost(two));
  assert.equal(modelsIn(two)[0]!.id, "ax220");
  assert.ok(newModelCost(two, "ax120") > 0 && newModelCost(two, "ax220") === 0);
  assert.ok(Math.abs(varietyCost(flying(["ax180", 3], ["ax220", 1], ["ax120", 1])) - 2 * modelCost(two)) < 1e-9);
  assert.ok(modelCost(flying(["ax180", 40])) > 2 * modelCost(two));
  const month = forecast(founding, home, two);
  assert.ok(Math.abs(month.models - varietyCost(two)) < 1e-9);
  // Money went further in 1960, so it costs less.
  assert.ok(modelCost({ ...two, began: 1960 }) < modelCost(two));
});

test("the advice counts it, and older airlines are read", () => {
  const two = flying(["ax180", 4]);
  for (const hint of hints(home, { ...two, cash: 900 })) assert.ok(Number.isFinite(hint.profit));
  const { models: _, ...old } = forecast(founding, home, two);
  assert.equal(soundState(home, { ...two, history: [old] } as never)!.history[0]!.models, 0);
});
