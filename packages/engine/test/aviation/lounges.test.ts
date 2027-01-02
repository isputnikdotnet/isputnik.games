import assert from "node:assert/strict";
import { test } from "vitest";
import { nameAhead } from "../../src/aviation/airline/brand.js";
import { conditionsOf } from "../../src/aviation/airline/events.js";
import { begin, forecast, leaveBase, lounge, loungeCost, onceKnown, openBase, plan, rent, resultOf, soundState, type State } from "../../src/aviation/airline/game.js";
import { LOUNGES_MOST, costOfLounge, guestsAt, loungeIdeas, loungePoints, monthlyOfLounge, seatsOf, upgradeCost } from "../../src/aviation/airline/lounges.js";

const { founding, home, state: first } = begin({ country: "fi", city: "hel", backer: "investors", extras: [] } as never, 5)!;
let played: State = rent({ ...first, cash: 500 }, "ax180", 4).state!;
for (const to of ["lhr", "fco", "cdg", "ams", "vie", "ber"]) played = plan(home, played, { to, model: "ax180", flights: 5, price: 1 }).state ?? played;

test("a small lounge opens where the airline flies to, and brings business passengers there", () => {
  const open = lounge(home, played, "lhr", true).state!;
  assert.deepEqual([open.lounges, open.outposts, open.premium], [[], ["lhr"], []]);
  assert.equal(open.cash, played.cash - costOfLounge(home, played, "lhr", false));
  assert.ok(costOfLounge(home, played, "lhr", false) < loungeCost(played, home.id));
  const route = open.routes.find(({ to }) => to === "lhr")!;
  assert.ok(resultOf(home, open, route).business > resultOf(home, played, route).business);
  assert.ok(Math.abs(forecast(founding, home, open).brand - forecast(founding, home, played).brand - monthlyOfLounge(home, open, "lhr", false)) < 1e-9);
  assert.equal(nameAhead(open), nameAhead(played) + 1);
  // Nobody flies to Sydney, and nobody builds the same one twice.
  assert.equal(lounge(home, played, "syd", true).refused, "nothing");
  assert.equal(lounge(home, open, "lhr", true).refused, "nothing");
  assert.equal(lounge(home, { ...played, cash: 1 }, "lhr", true).refused, "noMoney");
});

test("a premium lounge costs more and does more, built so or made so later", () => {
  const plain = lounge(home, played, home.id, true).state!;
  const better = lounge(home, plain, home.id, true, true).state!;
  const atOnce = lounge(home, played, home.id, true, true).state!;
  assert.ok(Math.abs(better.cash - atOnce.cash) < 1e-9 && upgradeCost(home, plain, home.id) > 0);
  assert.deepEqual([better.lounges, better.premium], [atOnce.lounges, atOnce.premium]);
  assert.ok(conditionsOf(better, home.id).rich > conditionsOf(plain, home.id).rich);
  assert.equal(nameAhead(better), nameAhead(plain) + 2);
  assert.equal(lounge(home, better, home.id, true, true).refused, "nothing");
  const shut = lounge(home, better, home.id, false).state!;
  assert.deepEqual([shut.lounges, shut.premium], [[], []]);
});

test("many lounges add only so much to the name", () => {
  const all = { lounges: ["hel", "fco"], outposts: ["lhr", "cdg", "mad", "vie"], premium: ["hel", "fco", "lhr", "cdg", "mad", "vie"] };
  assert.equal(loungePoints(all), LOUNGES_MOST);
});

test("a city that becomes a base keeps its lounge, and it closes with the base", () => {
  const open = { ...lounge(home, played, "fco", true, true).state!, cash: 500 };
  const based = openBase(home, open, "fco").state!;
  assert.deepEqual([based.lounges, based.outposts, based.premium], [["fco"], [], ["fco"]]);
  const left = leaveBase(based);
  assert.deepEqual([left.lounges, left.outposts, left.premium], [[], [], []]);
});

test("its seats follow its guests, and there is always a seat", () => {
  const guests = guestsAt(home, played, home.id);
  assert.ok(guests > 0 && Math.abs(loungeIdeas(home, played).reduce((sum, each) => sum + each.guests, 0) - guests) < 1e-6);
  for (const each of [0, 300, 5000, 40_000]) for (const premium of [false, true]) { const { seats, used } = seatsOf(each, premium); assert.ok(seats >= 20 && used >= 0 && used <= 0.9); }
  assert.equal(seatsOf(0, false).used, 0);
});

test("lounges are kept with the airline; older ones have none elsewhere", () => {
  const state = lounge(home, lounge(home, played, "lhr", true, true).state!, home.id, true).state!;
  const read = soundState(home, JSON.parse(JSON.stringify(state)))!;
  assert.deepEqual([read.lounges, read.outposts, read.premium], [["hel"], ["lhr"], ["lhr"]]);
  const { outposts: _, premium: __, ...old } = state;
  const made = soundState(home, JSON.parse(JSON.stringify(old)))!;
  assert.deepEqual([made.lounges, made.outposts, made.premium], [["hel"], [], []]);
  const wrong = soundState(home, JSON.parse(JSON.stringify({ ...state, outposts: ["nowhere", 4, "hel", "lhr"], premium: ["fco", 1] })))!;
  assert.deepEqual([wrong.outposts, wrong.premium], [["lhr"], []]);
  assert.ok(Number.isFinite(onceKnown(founding, home, read)));
});
