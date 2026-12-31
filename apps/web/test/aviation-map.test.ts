import assert from "node:assert/strict";
import { test } from "vitest";
import { onMap, shortest, unrolled } from "../src/games/aviation/scene/map";

test("a shore across the date line has no jump in it", () => {
  assert.deepEqual(unrolled([[178, 60], [-179, 61], [-178, 60], [178, 60]]), [[178, 60], [181, 61], [182, 60], [178, 60]]);
  const pole = unrolled([[-180, -80], [-60, -75], [60, -70], [180, -80], [-180, -80]]);
  assert.ok(pole.length === 5 || pole.at(-1)![1] === -90);
  for (let at = 1; at < pole.length; at += 1) assert.ok(Math.abs(pole[at]![0] - pole[at - 1]![0]) <= 360);
});

test("places are where they should be on the map", () => {
  assert.deepEqual(onMap(0, 0), [0.5, 0.5]);
  assert.ok(onMap(60, 0)[1] < onMap(30, 0)[1]);
  assert.ok(onMap(90, 0)[1] > 0);
  assert.equal(onMap(0, 180)[0], 1);
});

test("a route goes the short way round", () => {
  const way = shortest({ lat: 35.5, lon: 139.8 }, { lat: 34, lon: -118.4 });
  assert.ok(Math.abs(way.at(-1)![0] - 241.6) < 0.01);
  assert.ok(way.every(([lon], at) => at === 0 || Math.abs(lon - way[at - 1]![0]) < 10));
  assert.ok(Math.max(...way.map(([, lat]) => lat)) > 45);
  assert.equal(shortest({ lat: 1, lon: 2 }, { lat: 1, lon: 2 }).length, 2);
});
