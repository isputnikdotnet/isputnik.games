import assert from "node:assert/strict";
import { test } from "vitest";
import { pass, soundState, type State } from "../../src/aviation/airline/game.ts";
import { begin } from "./all-open.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { cabinOf, couldHave, codeOf } from "../../src/aviation/airline/cabins.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { study } from "../../src/aviation/airline/makers.ts";
import { STARTS, TODAY } from "../../src/aviation/airline/years.ts";
import { ENGINES, OWN, TEMPLATES, engineOf, enginesIn } from "../../src/aviation/design/catalog.ts";
import { craftOf, materialsIn, tipThere } from "../../src/aviation/design/craft.ts";
import { drawnIn } from "../../src/aviation/design/future.ts";
import { soundDesign } from "../../src/aviation/design/sound.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";

const wish = (year: number, passengers = 130, distance = 3000) => suggest({ kind: "any", passengers, distance, airport: "most", comfort: "standard", year }, "thrifty");

test("today's builders have everything, and nothing earlier", () => {
  assert.deepEqual(enginesIn(TODAY), ENGINES);
  assert.deepEqual(craftOf({}), { weight: 1, drag: 1, mach: 0, sfc: 1, fan: 1, thrust: 520, develop: 1 });
  for (const design of Object.values(TEMPLATES)) assert.deepEqual(drawnIn(design, TODAY), design);
});

test("each year has engines of its own, and builders only get better", () => {
  for (let year = 1960; year < TODAY; year += 1) {
    assert.ok(enginesIn(year).length >= 4, `${year}`);
    assert.ok(!enginesIn(year).some(({ open }) => open));
    const [now, next] = [craftOf({ year }), craftOf({ year: year + 1 })];
    assert.ok(next.weight <= now.weight && next.drag <= now.drag && next.sfc <= now.sfc && next.thrust >= now.thrust, `${year}`);
  }
});

test("any design is redrawn with only what a year had", () => {
  for (const design of Object.values(TEMPLATES)) for (const engine of [design.engine, OWN]) for (const year of STARTS) {
    const made = drawnIn({ ...design, engine, look: { tip: "split", chevrons: true, nose: "long" } }, year);
    if (year === TODAY) continue;
    assert.equal(made.year, year);
    assert.ok(materialsIn(year).includes(made.material) && tipThere(made.tip, year));
    assert.ok(made.body === "tube" && !made.strut && made.place !== "buried" && made.place !== "top");
    assert.ok(engine === OWN ? made.ownThrust <= craftOf(made).thrust : enginesIn(year).includes(engineOf(made)));
    // Doing it again changes nothing, and neither does keeping it.
    assert.deepEqual(drawnIn(made, year), made);
    assert.equal(JSON.stringify(soundDesign(soundDesign(made))), JSON.stringify(soundDesign(made)));
  }
});

test("a drawing can't smuggle in parts of a later year", () => {
  const made = soundDesign({ ...TEMPLATES.blended, year: 1970 })!;
  assert.ok(made.body === "tube" && made.material === "aluminium" && enginesIn(1970).includes(engineOf(made)));
  assert.equal(soundDesign({ ...TEMPLATES.narrow, year: 3000 })!.year, undefined);
  assert.equal(soundDesign({ ...TEMPLATES.narrow, year: 5 })!.year, 1960);
});

test("the older the year, the more fuel the best aircraft uses", () => {
  const fuels = STARTS.map((year) => wish(year)).map(({ missed, result }) => { assert.deepEqual(missed, []); return result.fuelPerSeat!; });
  for (let at = 1; at < fuels.length; at += 1) assert.ok(fuels[at]! < fuels[at - 1]! * 0.97, fuels.join());
  assert.match(wish(1974).design.name, /^Aurora 74-\d+$/);
  assert.ok(fuels[0]! > fuels.at(-1)! * 1.8);
});

test("an aircraft drawn in its year with the new company is clearly better than those sold then", () => {
  for (const year of STARTS) {
    const made = study(wish(year).design, "us", year);
    assert.ok(typeof made !== "string" && made.better > 1.1 && made.better < 1.55, `${year}: ${typeof made === "string" ? made : made.better}`);
  }
});

test("an airline of 1960 builds an aircraft of its time, which grows old", () => {
  const { founding, home, state } = begin({ country: "us", city: "nyc", backer: "own", extras: [], year: 1960 }, 4)!;
  const { design } = wish(1960);
  const rich: State = { ...state, cash: 90_000 };
  assert.equal(decide(founding, home, rich, { do: "develop", design: { ...design, year: 1961 }, part: 40 }).refused, "unfit");
  let next = decide(founding, home, rich, { do: "develop", design, part: 40 }).state!;
  while (next.project) next = pass(founding, home, { ...next, ask: null });
  const [line] = next.lines;
  assert.ok(line);
  assert.ok(couldHave(codeOf(cabinOf(modelOf(line.model))), 1960));
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(next)))!.lines, next.lines);
  const [then, later] = [study(design, "us", 1963), study(design, "us", 1990)];
  assert.ok(typeof then !== "string" && typeof later !== "string" && later.better < then.better * 0.8);
});
