import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { BRIEFS, forBrief, mark, starsOf, type Brief } from "../../src/aviation/design/briefs.ts";
import { LIMITS, TEMPLATES, engineOf } from "../../src/aviation/design/catalog.ts";
import { fuelled } from "../../src/aviation/design/fuel.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";
import type { Design } from "../../src/aviation/design/types.ts";
import { search } from "./brief-search.ts";

const answers = JSON.parse(readFileSync(new URL("./brief-answers.json", import.meta.url), "utf8")) as Record<string, Design>;
const scored = (brief: Brief, design: Design) => {
  const ready = forBrief(brief, design);
  return mark(brief, ready, evaluate(ready));
};

test("every brief can be met, and the best known answer is worth 100", () => {
  for (const brief of BRIEFS) {
    const design = answers[brief.id]!;
    const got = scored(brief, design);
    console.log(brief.id, brief.goal, got.value!.toFixed(3), `${design.engines} × ${engineOf(design).name}, ${design.material}, ${evaluate(design).cabin.seats} seats`);
    // Anything else: the formulas moved. Run npm run aviation:briefs.
    assert.equal(got.score, 100, brief.id);
  }
});

test("a fresh search finds nothing far better", () => {
  for (const brief of BRIEFS) {
    const { score } = search(brief, 9000, 424242).mark;
    assert.ok(score === null || score <= 102, `${brief.id} ${score}`);
  }
});

test("no brief is won by the aircraft it starts with, or by pushing one slider to its end", () => {
  for (const brief of BRIEFS) for (const start of Object.values(TEMPLATES)) {
    const tries: [string, Design][] = [["as it is", start]];
    for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) for (const end of LIMITS[key]) tries.push([`${key} ${end}`, { ...start, [key]: end }]);
    for (const [what, design] of tries) {
      const { score } = scored(brief, fuelled({ ...design, distance: brief.distance, fleet: brief.fleet }).design);
      assert.ok(score === null || score < 90, `${brief.id}: ${start.name}, ${what}: ${score}`);
    }
  }
});

test("the best answers don't lean on the ends of the shape's sliders", () => {
  for (const { id } of BRIEFS) for (const key of ["length", "diameter", "area", "cruiseMach", "sweep"] as const) {
    // A slow small aircraft may well have a straight wing.
    if (key === "sweep" && answers[id]![key] === 0) continue;
    assert.ok(!(LIMITS[key] as readonly number[]).includes(answers[id]![key]), `${id} ${key}`);
  }
});

test("the briefs ask for different aircraft", () => {
  const shapes = BRIEFS.map(({ id }) => {
    const design = answers[id]!;
    return `${design.body} ${design.strut} ${design.engines} ${design.engine} ${Math.round(design.length / 6)}`;
  });
  assert.ok(new Set(shapes).size >= 8, shapes.join("\n"));
  assert.equal(new Set(BRIEFS.map(({ id }) => id)).size, BRIEFS.length);
});

test("a broken limit takes the score away, and says which", () => {
  const brief = BRIEFS.find(({ id }) => id === "beach")!;
  const good = answers.beach!;
  const wide = scored(brief, { ...good, span: 40 });
  assert.equal(wide.score, null);
  assert.deepEqual(wide.limits.filter(({ met }) => !met).map(({ limit }) => limit.kind), ["gate"]);
  assert.equal(scored(brief, { ...good, strut: true }).limits.find(({ limit }) => limit.kind === "known")!.met, false);
  // The airline's distance and order count, whatever the design said before.
  assert.equal(scored(brief, { ...good, distance: 900, fleet: 3000 }).value, scored(brief, good).value);
  assert.deepEqual([10, 70, 90].map(starsOf), [1, 2, 3]);
});
