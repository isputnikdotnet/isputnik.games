import assert from "node:assert/strict";
import { test } from "vitest";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world50 from "world-atlas/countries-50m.json";
import { PLACES } from "@isputnik/games-engine/aviation/airline/places";
import { COUNTRIES } from "@isputnik/games-engine/aviation/airline/world";
import { CITIES, COUNTRY_NAMES } from "../src/games/aviation/locales/places.ru";

function inside(ring: number[][], x: number, y: number): boolean {
  let odd = false;
  for (let at = 0, before = ring.length - 1; at < ring.length; before = at, at += 1) {
    const [[ax, ay], [bx, by]] = [ring[at] as [number, number], ring[before] as [number, number]];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

test("every city is in its country", () => {
  const world = world50 as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const shapes = feature(world, world.objects.countries).features;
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

test("every city and country has a Russian name, and no name is left over", () => {
  assert.deepEqual(Object.keys(CITIES).sort(), PLACES.map(({ id }) => id).sort());
  assert.deepEqual(Object.keys(COUNTRY_NAMES).sort(), [...new Set(PLACES.map(({ country }) => country))].sort());
});
