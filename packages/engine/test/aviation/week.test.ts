import assert from "node:assert/strict";
import { test } from "vitest";
import { HOURS } from "../../src/aviation/airline/economy.ts";
import { begin, busy, most, plan, rent } from "../../src/aviation/airline/game.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { timetable, weekOf } from "../../src/aviation/airline/week.ts";

const { home, state } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] } as never, 5)!;
const fleet = (count: number) => rent({ ...state, cash: 500 }, "ax180", count).state!;
const fly = (count: number, flights: number) => ["lhr", "fco"].reduce((now, to) => plan(home, now, { to, model: "ax180", flights, price: 1 }).state!, fleet(count));

test("one aircraft can fly two routes as long as both fit into its week", () => {
  const two = fly(1, 5);
  const week = weekOf(home, two, "ax180");
  assert.equal(week.tasks.length, 2);
  assert.ok(Math.abs(week.used - busy(home, two, "ax180")) < 1e-9 && Math.abs(week.used + week.free - HOURS) < 1e-9);
  // What is said to be free is what the game lets you plan.
  for (const { to, flights, each } of week.tasks) assert.equal(most(home, two, placeOf(to)!, "ax180"), flights + Math.floor(week.free / each + 1e-6));
});

test("the timetable flies every flight, and no aircraft does two things at once", () => {
  for (const [count, flights] of [[1, 5], [2, 9], [3, 14]] as const) {
    const week = weekOf(home, fly(count, flights), "ax180");
    const rows = timetable(week);
    assert.equal(rows.length, count);
    for (const row of rows) row.forEach(({ start, hours }, at) => assert.ok(start + hours <= (row[at + 1]?.start ?? HOURS) + 1e-6));
    week.tasks.forEach(({ flights: times, each }, task) => {
      const flown = rows.flat().filter((trip) => trip.task === task).reduce((sum, { hours }) => sum + hours, 0);
      assert.ok(Math.abs(flown - times * each) < 1e-6);
    });
  }
  assert.deepEqual(timetable(weekOf(home, fleet(1), "ax180")), [[]]);
});
