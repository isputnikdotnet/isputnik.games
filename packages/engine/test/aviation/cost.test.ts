import assert from "node:assert/strict";
import { test } from "vitest";
import { ENGINES, MAKERS, OWN, TEMPLATES, engineOf } from "../../src/aviation/design/catalog.ts";
import { costOf, type Cost } from "../../src/aviation/design/cost.ts";
import { fuelled } from "../../src/aviation/design/fuel.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import { suggest, type Wishes } from "../../src/aviation/design/suggest.ts";
import type { Design } from "../../src/aviation/design/types.ts";

const cost = (design: Design): Cost => {
  const ready = fuelled(design);
  return costOf(ready.design, ready.result)!;
};
const { narrow, regional, wide, jumbo } = TEMPLATES;

// What aircraft of these sizes are said to sell for and to have cost to develop,
// millions of dollars, from memory: only good to within a third.
test("costs are near what real ones are said to be", () => {
  for (const [design, price, develop] of [[regional, 33, 4000], [narrow, 55, 6500], [wide, 150, 16000], [jumbo, 250, 25000]] as const) {
    const got = cost(design);
    console.log(`${design.name}: ${Math.round(got.price)} against ${price}, development ${Math.round(got.airframe)} against ${develop}`);
    assert.ok(Math.abs(got.price / price - 1) < 0.33 && Math.abs(got.airframe / develop - 1) < 0.33, design.name);
  }
});

test("the parts add up", () => {
  for (const design of Object.values(TEMPLATES)) for (const engine of [design.engine, OWN]) {
    const got = cost({ ...design, engine });
    assert.ok(Math.abs(got.price - got.body - got.power - (got.airframe + got.engine) / design.fleet) < 1e-6);
    assert.ok(Math.abs(got.perSeat - got.fuelPerSeat - got.ownPerSeat) < 1e-9);
    assert.equal(got.engine > 0, engine === OWN);
  }
});

test("an own engine pays when many are built, not when few are", () => {
  const own: Design = { ...narrow, engine: OWN, ownThrust: 130, ownTech: "bold" };
  assert.ok(cost({ ...own, fleet: 100 }).perSeat > cost({ ...narrow, fleet: 100 }).perSeat);
  assert.ok(cost({ ...own, fleet: 2000 }).perSeat < cost({ ...narrow, fleet: 2000 }).perSeat);
  const spec = (ownTech: Design["ownTech"]) => engineOf({ ...own, ownTech });
  assert.ok(spec("bold").sfc < spec("modern").sfc && spec("modern").sfc < spec("proven").sfc);
  assert.ok(cost(own).engine > cost({ ...own, ownTech: "proven" }).engine * 2);
});

test("the cheap maker is cheaper and thirstier", () => {
  assert.ok(ENGINES.every((engine) => (MAKERS as readonly string[]).includes(engine.maker)));
  const cheap = { ...narrow, engine: "h140" };
  assert.ok(cost(cheap).price < cost(narrow).price && cost(cheap).fuelPerSeat > cost(narrow).fuelPerSeat);
});

test("the fuel follows from the distance", () => {
  const far = fuelled({ ...narrow, distance: 5000 });
  const near = fuelled({ ...narrow, distance: 1500 });
  assert.ok(near.design.fuelFill < far.design.fuelFill && near.result.range! >= 1500 && near.result.range! < 1800);
  assert.ok(near.result.takeoffWeight! < far.result.takeoffWeight!);
  const never = fuelled({ ...narrow, distance: 15000 });
  assert.equal(never.design.fuelFill, 1);
  assert.ok(never.result.findings.some((finding) => finding.code === "tooShort"));
  for (const design of Object.values(TEMPLATES)) assert.ok(evaluate(design).range! >= design.distance, design.name);
});

test("every maker answers for its own engines, and an own engine is made to fit", () => {
  const wishes: Wishes = { kind: "any", passengers: 180, distance: 5000, airport: "most", comfort: "standard" };
  for (const maker of MAKERS) {
    const answer = suggest(wishes, "thrifty", { maker });
    if (maker === "Corvane") assert.equal(answer, null);
    else assert.equal(engineOf(answer!.design).maker, maker);
    assert.equal(engineOf(suggest({ ...wishes, kind: "strut" }, "thrifty", { maker })!.design).maker, maker);
  }
  for (const own of ["proven", "modern", "bold"] as const) {
    const { design, missed } = suggest(wishes, "thrifty", { own })!;
    assert.deepEqual([design.engine, design.ownTech, missed], [OWN, own, []]);
  }
});
