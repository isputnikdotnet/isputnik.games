import assert from "node:assert/strict";
import { test } from "vitest";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { marketIn, marketOf } from "../../src/aviation/airline/economy.ts";
import { begin, pass, soundState, type State } from "../../src/aviation/airline/game.ts";
import { readAircraft, writeAircraft } from "../../src/aviation/airline/lists.ts";
import { MODELS, STANDARD, modelOf, sell, soldIn } from "../../src/aviation/airline/market.ts";
import { placeOf } from "../../src/aviation/airline/places.ts";
import { TODAY, eraOf, yearNow } from "../../src/aviation/airline/years.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";
import { sensible } from "./player.ts";

const choice = { country: "de", city: "fra", backer: "own", extras: [] } as const;
const start = (year?: number) => begin({ ...choice, extras: [], ...(year ? { year } : {}) }, 5)!;
const ids = (year: number): string[] => soldIn(year).map(({ id }) => id);

test("an airline that says no year starts today, and one kept from before years does too", () => {
  const { state, home, founding } = start();
  assert.equal(state.began, TODAY);
  assert.equal(founding.year, TODAY);
  const { began: _, ...before } = state;
  assert.equal(soundState(home, before)!.began, TODAY);
  assert.equal(soundState(home, start(1960).state)!.began, 1960);
  assert.equal(begin({ ...choice, extras: [], year: 1961 }), null);
});

test("only aircraft of the year can be had, and others keep flying", () => {
  assert.deepEqual(soldIn(TODAY), MODELS);
  assert.deepEqual(soldIn(TODAY + 30), MODELS);
  assert.ok(ids(1960).includes("pr140j") && !ids(1960).includes("ax180") && !ids(TODAY).includes("pr140j"));
  for (let year = 1960; year <= TODAY; year += 1) {
    assert.ok(soldIn(year).length >= 8, `${year}`);
    assert.ok(soldIn(year).some(({ range }) => range > 6000), `nothing for long routes in ${year}`);
  }
  const { founding, home, state } = start(1960);
  assert.equal(decide(founding, home, state, { do: "rent", model: "ax180" }).refused, "nothing");
  const got = decide(founding, home, state, { do: "rent", model: "pr98t" }).state!;
  const later: State = { ...got, month: 12 * 7 };
  assert.equal(yearNow(later), 1967);
  assert.equal(decide(founding, home, later, { do: "rent", model: "pr98t" }).refused, "nothing");
  assert.ok(decide(founding, home, later, { do: "plan", to: "lhr", model: "pr98t", flights: 7, price: 1 }).state);
});

test("the turn of the year tells what comes and goes", () => {
  const { founding, home, state } = start(1960);
  const told = (month: number): string[] => pass(founding, home, { ...state, month }).news.filter(({ kind }) => kind.endsWith("Sold")).map(({ kind, model }) => `${kind} ${model}`);
  assert.deepEqual(told(11), ["soonSold pr150j", "soonSold tg48", "lastSold pr95"].sort((one, two) => two.localeCompare(one)));
  assert.deepEqual(told(12), []);
  assert.ok(told(23).includes("nowSold pr150j"));
  const now = start();
  assert.deepEqual(pass(now.founding, now.home, { ...now.state, month: 11 }).news.filter(({ kind }) => kind.endsWith("Sold")), []);
});

test("fewer people fly in earlier years, for more money, and today is as it was", () => {
  const [from, to] = [placeOf("fra")!, placeOf("lhr")!];
  assert.equal(marketIn(from, to, TODAY), marketOf(from, to));
  assert.equal(marketIn(from, to, TODAY + 9), marketOf(from, to));
  for (let year = 1961; year <= TODAY; year += 1) {
    assert.ok(eraOf(year).people > eraOf(year - 1).people && eraOf(year).fare < eraOf(year - 1).fare, `${year}`);
    assert.ok(marketIn(from, to, year).people > marketIn(from, to, year - 1).people);
  }
});

test("an airline of an earlier year can't have an aircraft built that nobody could build then", () => {
  const { design } = suggest({ kind: "any", passengers: 150, distance: 3000, airport: "most", comfort: "standard" }, "thrifty");
  const rich = (year?: number) => { const { founding, home, state } = start(year); return decide(founding, home, { ...state, cash: 90_000 }, { do: "develop", design, part: 10 }); };
  assert.equal(rich(1960).refused, "noMakers");
  assert.ok(rich().state);
});

test("a list may say when its aircraft are sold", () => {
  const years = readAircraft(writeAircraft([modelOf("pr140j"), modelOf("ax180")])).items!;
  assert.deepEqual(years.map(({ from, until }) => [from, until]), [[1958, 1967], [2016, undefined]]);
  const plain = STANDARD.slice(0, 2).map(({ from: _, ...model }) => ({ ...model, name: `My ${model.name}` }));
  assert.ok(!writeAircraft(plain).includes("first_year"));
  const own = readAircraft(writeAircraft([...plain, { ...plain[0]!, id: "mine", name: "Mine" }])).items!;
  try {
    sell(own);
    // The game's years for its own aircraft under another name; any other is always sold.
    assert.ok(ids(1960).includes("mine") && !ids(1960).includes(plain[0]!.id) && ids(1960).includes("pr140j"));
    assert.deepEqual(ids(TODAY), own.map(({ id }) => id));
  } finally {
    sell(STANDARD);
  }
  assert.equal(readAircraft(writeAircraft([modelOf("pr140j")]).replace("1967", "1900")).wrong![0]!.code, "number");
});

test.each(["de", "jp", "ca", "by", "pl"])("a sensible airline of 1960 lives in %s", (country) => {
  const city = { de: "fra", jp: "hnd", ca: "tor", by: "msq", pl: "waw" }[country]!;
  const { state, years } = sensible({ country, city, backer: "own", extras: [], year: 1960 }, 3, 7919);
  assert.ok(!state.closed);
  assert.ok(years[2]! > -2, years.map(Math.round).join());
});
