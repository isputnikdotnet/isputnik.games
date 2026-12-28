import assert from "node:assert/strict";
import { test } from "vitest";
import { ENGINES, LIMITS, TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import type { Design } from "../../src/aviation/design/types.ts";

// Real airliners, rounded public figures: the shape goes in, and the empty
// weight, take-off weight, range and runway must come out near the real ones.
const base = TEMPLATES.narrow;
const REAL: { shape: Partial<Design>; seats: number; empty: number; takeoff: number; range: number; runway: number }[] = [
  { shape: { name: "A320neo", length: 37.6, diameter: 3.95, material: "aluminium", span: 35.8, area: 122.6, engine: "m130", fuelFill: 1, businessRows: 0, pitch: 30, seatWidth: 17.5 }, seats: 180, empty: 44300, takeoff: 79000, range: 6300, runway: 2000 },
  { shape: { name: "737-8", length: 39.5, diameter: 3.76, material: "aluminium", span: 35.9, area: 127, engine: "m130", fuelFill: 1, businessRows: 0, pitch: 30, seatWidth: 16.5 }, seats: 184, empty: 45100, takeoff: 82200, range: 6480, runway: 2100 },
  { shape: { name: "A220-300", length: 38.7, diameter: 3.6, material: "lithium", span: 35.1, area: 112.3, engine: "k105", fuelFill: 0.97, businessRows: 0, pitch: 32, seatWidth: 18.5 }, seats: 140, empty: 37100, takeoff: 70900, range: 6300, runway: 1900 },
  { shape: { name: "787-9", length: 62.8, diameter: 5.85, material: "composite", span: 60.1, area: 377, sweep: 32, tip: "raked", engine: "c320", cruiseMach: 0.85, fuelFill: 1, businessRows: 12, pitch: 32, seatWidth: 17 }, seats: 290, empty: 128900, takeoff: 254700, range: 14000, runway: 2800 },
  { shape: { name: "A350-900", length: 66.8, diameter: 6.0, material: "composite", span: 64.75, area: 442, sweep: 32, engine: "a380", cruiseMach: 0.85, fuelFill: 0.85, businessRows: 12, pitch: 32, seatWidth: 17.5 }, seats: 320, empty: 142000, takeoff: 283000, range: 15400, runway: 2600 }
];

test("real airliners come out close to themselves", () => {
  const misses: string[] = [];
  for (const { shape, ...real } of REAL) {
    const got = evaluate({ ...base, ...shape });
    const against = { seats: got.cabin.seats, empty: got.emptyWeight!, takeoff: got.takeoffWeight!, range: got.range!, runway: got.runway! };
    const line = Object.entries(against).map(([key, value]) => `${key} ${Math.round(value)} (${Math.round((value / real[key as keyof typeof real] - 1) * 100)}%)`);
    console.log(`${shape.name}: ${line.join(", ")}, L/D ${got.liftToDrag!.toFixed(1)}`);
    for (const [key, value] of Object.entries(against)) {
      const allowed = key === "empty" || key === "takeoff" ? 0.1 : 0.15;
      if (Math.abs(value / real[key as keyof typeof real] - 1) > allowed) misses.push(`${shape.name} ${key}`);
    }
  }
  assert.deepEqual(misses, []);
});

test("the starting aircraft have nothing wrong with them", () => {
  for (const design of Object.values(TEMPLATES)) {
    const got = evaluate(design);
    console.log(design.name, got.cabin.seats, Math.round(got.emptyWeight!), Math.round(got.takeoffWeight!), Math.round(got.range!), Math.round(got.runway!), got.findings);
    assert.equal(got.findings.filter((finding) => finding.severity !== "advice").length, 0, design.name);
  }
});

test("every corner of the sliders gives numbers or says it can't fly", () => {
  const keys = Object.keys(LIMITS) as (keyof typeof LIMITS)[];
  for (let bits = 0; bits < 2 ** keys.length; bits += 1) {
    const design: Design = { ...base };
    keys.forEach((key, index) => { design[key] = LIMITS[key][(bits >> index) & 1]!; });
    for (const engine of [ENGINES[0]!, ENGINES.at(-1)!]) {
      const got = evaluate({ ...design, engine: engine.id });
      const figures = [got.emptyWeight, got.takeoffWeight, got.range, got.runway, got.liftToDrag];
      if (got.closes) assert.ok(figures.every((value) => value !== null && Number.isFinite(value) && value >= 0), JSON.stringify({ design, figures }));
      else assert.ok(got.findings.some((finding) => finding.code === "cannotFly"));
      assert.ok(Object.values(got.layout).flat().every((value) => typeof value !== "number" || Number.isFinite(value)));
    }
  }
});

test("choices cost something", () => {
  const plain = evaluate(base);
  const longer = evaluate({ ...base, length: base.length + 5 });
  assert.ok(longer.cabin.seats > plain.cabin.seats && longer.range! < plain.range! && longer.emptyWeight! > plain.emptyWeight!);
  const metal = evaluate({ ...base, material: "aluminium" });
  assert.ok(metal.emptyWeight! > plain.emptyWeight! && metal.range! < plain.range!);
  const wider = evaluate({ ...base, span: base.span + 4 });
  assert.ok(wider.liftToDrag! > plain.liftToDrag! && wider.weights!.wing > plain.weights!.wing);
  const light = evaluate({ ...base, fuelFill: 0.5 });
  assert.ok(light.runway! < plain.runway! && light.range! < plain.range!);
  const paint = evaluate({ ...base, livery: { ...base.livery, tail: "#ff0000" } });
  assert.equal(paint.range, plain.range);
});
