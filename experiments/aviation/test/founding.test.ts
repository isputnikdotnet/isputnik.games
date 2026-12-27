import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { difficultyOf, found, moneyFrom } from "../src/airline/founding.ts";
import { COUNTRIES, ruleOf } from "../src/airline/world.ts";
import { TEMPLATES } from "../src/engine/catalog.ts";
import { costOf } from "../src/engine/cost.ts";
import { evaluate } from "../src/engine/performance.ts";
import { ABOUT, pledgeWords } from "../src/ui/airline-words.ts";

function inside(ring: number[][], x: number, y: number): boolean {
  let odd = false;
  for (let at = 0, before = ring.length - 1; at < ring.length; before = at, at += 1) {
    const [[ax, ay], [bx, by]] = [ring[at] as [number, number], ring[before] as [number, number]];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

test("the government pays only where there are national airlines", () => {
  for (const country of COUNTRIES) {
    const kinds = country.backers.map(({ kind }) => kind);
    assert.equal(kinds.includes("state"), ruleOf(country) === "national", country.id);
    assert.ok(kinds.includes("own") && kinds.includes("investors"), country.id);
  }
  const national = COUNTRIES.filter((country) => ruleOf(country) === "national").map(({ id }) => id);
  assert.deepEqual(national, ["ae", "qa", "sa", "ru", "cn", "nz", "by"]);
});

test("every start in the world is possible and complete", () => {
  const jet = costOf(TEMPLATES.regional, evaluate(TEMPLATES.regional))!.price;
  const ids = COUNTRIES.flatMap(({ cities }) => cities.map(({ id }) => id));
  assert.equal(new Set(ids).size, ids.length);
  for (const country of COUNTRIES) {
    assert.ok(ABOUT[country.id], country.id);
    for (const city of country.cities) for (const backer of country.backers) {
      const none = found({ country: country.id, city: city.id, backer: backer.kind, extras: [] })!;
      const all = found({ country: country.id, city: city.id, backer: backer.kind, extras: backer.extras.map(({ id }) => id) })!;
      const where = `${country.id} ${city.id} ${backer.kind}`;
      // Enough to put a tenth down on two small jets.
      assert.ok(none.cash >= jet * 0.2, where);
      assert.ok(backer.extras.length === 0 || all.cash > none.cash, where);
      assert.equal(all.pledges.length, none.pledges.length + backer.extras.length, where);
      for (const pledge of all.pledges) {
        assert.ok(pledgeWords(pledge));
        if (pledge.kind === "homeCities") assert.ok(pledge.count <= country.cities.length, `${where}: more cities than there are`);
      }
    }
  }
});

test("more money always costs more of the airline", () => {
  for (const { id, backers } of COUNTRIES) for (let at = 1; at < backers.length; at += 1) {
    assert.ok(backers[at]!.money > backers[at - 1]!.money, id);
    assert.ok(backers[at]!.share > backers[at - 1]!.share, id);
  }
});

test("no city is better than another in the same country at all three things", () => {
  const found: string[] = [];
  for (const { cities } of COUNTRIES) for (const one of cities) for (const two of cities) {
    if (one.travellers > two.travellers && one.rivals < two.rivals && one.fees < two.fees) found.push(`${one.name} beats ${two.name}`);
  }
  assert.deepEqual(found, []);
});

test("every city is in its country, and every airport is named once", () => {
  const world = JSON.parse(readFileSync(new URL("../node_modules/world-atlas/countries-50m.json", import.meta.url), "utf8")) as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const shapes = feature(world, world.objects.countries).features;
  const airports = COUNTRIES.flatMap(({ cities }) => cities.map(({ airport }) => airport));
  assert.equal(new Set(airports).size, airports.length);
  const wrong: string[] = [];
  for (const { name, cities } of COUNTRIES) {
    const shape = shapes.find(({ properties }) => properties.name === name || (name === "United States" && properties.name === "United States of America"));
    assert.ok(shape, name);
    const rings = (shape.geometry.type === "MultiPolygon" ? shape.geometry.coordinates : [(shape.geometry as { coordinates: number[][][] }).coordinates]).map((polygon) => polygon[0]!);
    // Airports stand on shores and small islands: a quarter of a degree off is still there.
    const near = [0, 0.12, 0.25].flatMap((far) => Array.from({ length: far ? 12 : 1 }, (_, at) => [far * Math.cos(at * Math.PI / 6), far * Math.sin(at * Math.PI / 6)] as const));
    for (const { name: city, lat, lon } of cities) {
      if (!near.some(([up, along]) => rings.some((ring) => inside(ring, lon + along, lat + up)))) wrong.push(`${city}, ${name}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("investors like a big city, a government a small one", () => {
  const { cities, backers } = COUNTRIES.find(({ id }) => id === "sa")!;
  const [big, small] = [cities.find(({ id }) => id === "ruh")!, cities.find(({ id }) => id === "ahb")!];
  const by = (kind: string) => backers.find((backer) => backer.kind === kind)!;
  assert.ok(moneyFrom(by("investors"), big) > moneyFrom(by("investors"), small));
  assert.ok(moneyFrom(by("state"), big) < moneyFrom(by("state"), small));
});

test("there are easier and harder countries, and nonsense is refused", () => {
  assert.equal(new Set(COUNTRIES.map(difficultyOf)).size, 3);
  assert.equal(found({ country: "us", city: "par", backer: "own", extras: [] }), null);
  assert.equal(found({ country: "us", city: "nyc", backer: "state", extras: [] }), null);
});
