import assert from "node:assert/strict";
import { test } from "vitest";
import { LOOKS } from "@isputnik/games-engine/aviation/airline/looks";
import { COMING, EARLIER, STANDARD as NOW } from "@isputnik/games-engine/aviation/airline/market";
import { sectionAt } from "@isputnik/games-engine/aviation/design/layout";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import { soundDesign } from "@isputnik/games-engine/aviation/design/sound";
import { dressed } from "../src/games/aviation/scene/dress";

const STANDARD = [...EARLIER, ...NOW, ...COMING];

test("every aircraft in the shop has its own look", () => {
  assert.deepEqual(STANDARD.map(({ id }) => id).filter((id) => !LOOKS[id]), []);
  assert.equal(Object.keys(LOOKS).length, STANDARD.length);
});

test("a look changes no figure", () => {
  for (const { id, design } of STANDARD) {
    const { look, ...plain } = design;
    assert.ok(look, id);
    assert.deepEqual(evaluate(design), evaluate(plain), id);
  }
});

test("every body is closed at the nose and has no step in it", () => {
  for (const { id, design } of STANDARD) {
    const { layout } = dressed(design, evaluate(design));
    let last = sectionAt(design, layout, 0);
    assert.ok(last.top - last.bottom < 0.01, `${id} is open at the nose`);
    const step = design.length / 4000;
    for (let x = step; x <= design.length; x += step) {
      const next = sectionAt(design, layout, x);
      assert.ok([next.top, next.bottom, next.half].every(Number.isFinite), `${id} at ${x}`);
      assert.ok(next.top >= next.bottom && next.half >= 0, `${id} is inside out at ${x}`);
      // The nose is blunt and the tail end round: a step only counts between them.
      if (x > design.length * 0.02 && x < design.length * 0.97) {
        assert.ok(Math.abs(next.top - last.top) < 0.05 && Math.abs(next.bottom - last.bottom) < 0.05, `${id} steps at ${x.toFixed(1)}`);
      }
      last = next;
    }
  }
});

test("wheels reach the ground and engines clear it", () => {
  for (const { id, design } of STANDARD) {
    const { layout } = dressed(design, evaluate(design));
    for (const { y } of layout.engines) assert.ok(y - layout.nacelleRadius > layout.ground + 0.3, id);
    if (design.look?.propeller) assert.ok(layout.engines[0]!.y - design.look.propeller / 2 > layout.ground + 0.4, `${id}'s propeller`);
  }
});

test("a stored design keeps only the looks the designer offers", () => {
  const design = { ...STANDARD[0]!.design };
  assert.deepEqual(soundDesign({ ...design, look: { nose: "tall", tip: "split", chevrons: true, fan: 90, deck: "hump" } })?.look, { nose: "tall", tip: "split", chevrons: true });
  assert.equal(soundDesign({ ...design, look: { nose: "hooked" } })?.look, undefined);
  assert.equal(soundDesign({ ...design, look: null })?.look, undefined);
});
