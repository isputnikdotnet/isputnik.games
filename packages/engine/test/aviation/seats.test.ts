import assert from "node:assert/strict";
import { test } from "vitest";
import { begin, soundState } from "../../src/aviation/airline/game.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { codeOf, readCabin, withCabin } from "../../src/aviation/airline/cabins.ts";
import { modelOf } from "../../src/aviation/airline/market.ts";
import { PLAIN_LOOK, SEAT_IDS, SEAT_KINDS, SEAT_PATCH, heavier, lookOf, seatIn } from "../../src/aviation/airline/seats.ts";

const { founding, home, state } = begin({ country: "de", city: "fra", backer: "investors", extras: [] }, 5)!;

test("every seat can be put in, and is found in its class again", () => {
  const plain = readCabin("31-20r-111")!;
  for (const id of SEAT_IDS) assert.equal(seatIn({ ...plain, ...SEAT_PATCH[id] }, SEAT_KINDS[id].of), id);
});

test("heavy seats burn more fuel, light ones less", () => {
  const plain = readCabin("30-20b-111")!;
  const all = (patch: object) => { const { fuel, seats } = modelOf(withCabin("ax325", codeOf({ ...plain, ...patch }))); return fuel * seats; };
  assert.ok(heavier(plain, { economy: 100, business: 0 }) === 0 && heavier({ ...plain, seat: "slim" }, { economy: 100, business: 0 }) === -200);
  assert.ok(all({ seat: "slim" }) !== all({}));
});

test("seat colours are kept for each class, and nonsense is not", () => {
  const look = { ...PLAIN_LOOK, own: false, fabric: "#6b1730" };
  const next = decide(founding, home, state, { do: "seatLook", of: ["business", "economy"], look }).state!;
  assert.deepEqual([lookOf(next.seats, "business"), lookOf(next.seats, "economy"), lookOf(next.seats, "first")], [look, look, PLAIN_LOOK]);
  assert.equal(next.cash, state.cash);
  assert.deepEqual(soundState(home, next)!.seats, next.seats);
  assert.equal(decide(founding, home, state, { do: "seatLook", of: ["economy"], look: { ...look, fabric: "red" } }).refused, "nothing");
  const { seats: _, ...old } = state;
  assert.deepEqual(soundState(home, old)!.seats, {});
});
