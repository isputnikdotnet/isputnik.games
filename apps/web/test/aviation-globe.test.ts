import assert from "node:assert/strict";
import { test } from "vitest";
import { onGlobe, unrolled } from "../src/games/aviation/scene/globe";

test("a shore across the date line has no jump in it", () => {
  assert.deepEqual(unrolled([[178, 60], [-179, 61], [-178, 60], [178, 60]]), [[178, 60], [181, 61], [182, 60], [178, 60]]);
  const pole = unrolled([[-180, -80], [-60, -75], [60, -70], [180, -80], [-180, -80]]);
  assert.ok(pole.length === 5 || pole.at(-1)![1] === -90);
  for (let at = 1; at < pole.length; at += 1) assert.ok(Math.abs(pole[at]![0] - pole[at - 1]![0]) <= 360);
});

test("places are where they should be on the globe", () => {
  assert.ok(onGlobe(90, 0).y > 0.999);
  assert.ok(onGlobe(0, 0).x > 0.999);
  assert.ok(onGlobe(0, 90).z < -0.999);
});
