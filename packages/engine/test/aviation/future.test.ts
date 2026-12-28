import assert from "node:assert/strict";
import { test } from "vitest";
import { ENGINES, LIMITS, TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { futureOf, settle } from "../../src/aviation/design/future.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import { suggest, type Kind, type Wishes } from "../../src/aviation/design/suggest.ts";
import type { Design } from "../../src/aviation/design/types.ts";

const { narrow, wide, strut, blended, tail } = TEMPLATES;
const fuel = (design: Design): number => evaluate(design).fuelPerSeat!;

test("each future part gives something and asks for something", () => {
  const long: Design = { ...narrow, span: 48, sweep: 14, cruiseMach: 0.77 };
  const plain = evaluate(long);
  const braced = evaluate({ ...long, strut: true });
  assert.ok(braced.weights!.wing < plain.weights!.wing && braced.fuelPerSeat! < plain.fuelPerSeat!);
  assert.ok(braced.tank < plain.tank, "a thinner wing holds less");

  const cowled: Design = { ...narrow, cruiseMach: 0.77 };
  const open = evaluate({ ...cowled, engine: "o130" });
  assert.ok(open.fuelPerSeat! < fuel(cowled) * 0.9 && open.weights!.engines > evaluate(cowled).weights!.engines);
  const saved = (mach: number): number => fuel({ ...narrow, sweep: 34, cruiseMach: mach, engine: "o130" }) / fuel({ ...narrow, sweep: 34, cruiseMach: mach });
  assert.ok(saved(0.86) > saved(0.77) + 0.2, "open blades don't like speed");

  const buried = evaluate({ ...tail, place: "buried" });
  const under = evaluate({ ...tail, place: "wing" });
  assert.ok(buried.fuelPerSeat! < under.fuelPerSeat! && buried.emptyWeight! > under.emptyWeight!);
});

test("a blended wing suits many passengers, not few", () => {
  assert.ok(fuel(blended) < fuel(wide));
  const small: Design = { ...blended, length: 34, span: 50, area: 210, engine: "m150", fuelFill: 0.4, cruiseMach: 0.77, sweep: 24 };
  const { cabin, closes } = evaluate(small);
  assert.ok(closes && cabin.seats > 150 && cabin.seats < 230, String(cabin.seats));
  assert.ok(fuel(small) > fuel({ ...narrow, cruiseMach: 0.77 }));
});

test("parts that can't go together never do", () => {
  const all = [narrow, wide, strut, blended, tail];
  const changes: Partial<Design>[] = [
    { body: "blended" }, { body: "tube" }, { strut: true }, { place: "buried" }, { place: "top" }, { place: "tail" }, { place: "wing" }, ...ENGINES.map(({ id }) => ({ engine: id }))
  ];
  for (const from of all) for (const first of changes) for (const second of changes) {
    const design = settle(settle(from, first), second);
    const what = JSON.stringify([from.name, first, second]);
    assert.equal(design.body === "blended", design.place === "top", what);
    assert.ok(!(design.body === "blended" && design.strut), what);
    assert.ok(!(design.place === "buried" && futureOf(design).includes("open")), what);
    if (second.engine) assert.equal(design.engine, second.engine, what);
  }
});

test("every corner of the sliders gives numbers for the future too", () => {
  const keys = Object.keys(LIMITS) as (keyof typeof LIMITS)[];
  for (const start of [strut, blended, tail]) for (let bits = 0; bits < 2 ** keys.length; bits += 1) {
    const design: Design = { ...start };
    keys.forEach((key, index) => { design[key] = LIMITS[key][(bits >> index) & 1]!; });
    const got = evaluate(design);
    const figures = [got.emptyWeight, got.takeoffWeight, got.range, got.runway, got.liftToDrag];
    if (got.closes) assert.ok(figures.every((value) => value !== null && Number.isFinite(value) && value >= 0), JSON.stringify({ design, figures }));
    assert.ok(Object.values(got.layout).flat().every((value) => typeof value !== "number" || Number.isFinite(value)));
    // Nobody sits outside the walls.
    for (const row of got.cabin.rows) assert.ok(row.blocks.every((count) => count > 0) && row.width < design.diameter * 3);
  }
});

test("a type that was asked for is what comes back", () => {
  const is: Record<Kind, (design: Design, aisles: number) => boolean> = {
    any: (design) => futureOf(design).length === 0,
    single: (design, aisles) => aisles === 1 && futureOf(design).length === 0,
    twin: (design, aisles) => aisles === 2 && futureOf(design).length === 0,
    strut: (design) => design.strut,
    tail: (design) => design.place === "buried",
    blended: (design) => design.body === "blended"
  };
  const jobs: [Kind, number, number][] = [
    ["single", 100, 2500], ["single", 200, 6000], ["twin", 220, 6000], ["twin", 400, 12000], ["strut", 180, 5000], ["strut", 300, 10000],
    ["tail", 100, 2500], ["tail", 150, 5000], ["blended", 300, 10000], ["blended", 500, 15000]
  ];
  for (const [kind, passengers, distance] of jobs) {
    const wishes: Wishes = { kind, passengers, distance, airport: "large", comfort: "standard" };
    const { design, result, missed } = suggest(wishes, "thrifty");
    assert.deepEqual(missed, [], JSON.stringify(wishes));
    assert.ok(is[kind](design, result.cabin.aisles), JSON.stringify(wishes));
    assert.deepEqual(settle(design), design, JSON.stringify(wishes));
  }
});
