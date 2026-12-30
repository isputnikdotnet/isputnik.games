import assert from "node:assert/strict";
import { test } from "vitest";
import { PRESETS, bareOf, cabinOf, comfortOf, couldHave, presetsIn, withCabin } from "../../src/aviation/airline/cabins.ts";
import { decide } from "../../src/aviation/airline/decisions.ts";
import { CONTRACT, CONTRACT_MONTHS, conditionsOf, happen } from "../../src/aviation/airline/events.ts";
import { begin, pass, type State } from "../../src/aviation/airline/game.ts";
import { EARLIER, STANDARD, modelOf } from "../../src/aviation/airline/market.ts";
import { heirOf, rivalOf, rivalsNow, rivalsOf } from "../../src/aviation/airline/rivals.ts";
import { itemsIn, rivalMenus } from "../../src/aviation/airline/service.ts";
import { SINCE, TALKED, cheapFrom, fuelIn, screensIn } from "../../src/aviation/airline/times.ts";
import { COUNTRIES } from "../../src/aviation/airline/world.ts";
import { STARTS, TODAY } from "../../src/aviation/airline/years.ts";
import { sensible } from "./player.ts";

const start = (year: number, country = "de", city = "fra") => begin({ country, city, backer: "own", extras: [], year }, 5)!;
const at = (state: State, year: number): State => ({ ...state, month: (year - state.began) * 12 });

test("fuel has a price for each year, and today's is as it was", () => {
  for (let year = 1960; year < TODAY; year += 1) assert.ok(fuelIn(year) >= 0.5 && fuelIn(year) <= 1.6, `${year}`);
  assert.deepEqual([fuelIn(1960), fuelIn(1965), fuelIn(1974), fuelIn(TODAY), fuelIn(TODAY + 20)], [0.6, 0.55, 0.9, 1, 1]);
  const { state } = start(1970);
  assert.equal(conditionsOf(at(state, 1974)).fuel, 0.9);
  // Signed in December 1973, for the price of 1973.
  const signed = { ...at(state, 1974), contract: 47 + CONTRACT_MONTHS };
  assert.ok(Math.abs(conditionsOf(signed).fuel - CONTRACT * fuelIn(1973)) < 1e-9);
  assert.equal(conditionsOf({ ...signed, month: signed.contract }).fuel, fuelIn(1975));
});

test("a cabin has only what there was", () => {
  assert.deepEqual([1964, 1965, 1990].map(screensIn), [0, 1, 2]);
  assert.deepEqual(presetsIn(TODAY), PRESETS.map(({ id, code }) => ({ id, code })));
  for (const year of STARTS) {
    const codes = presetsIn(year).map(({ code }) => code);
    assert.equal(new Set(codes).size, codes.length);
    assert.ok(codes.every((code) => couldHave(code, year)), `${year}`);
  }
  const { founding, home, state } = start(1960);
  const [plain, modern] = [presetsIn(1960)[1]!.code, PRESETS[1].code];
  const rent = (code: string) => decide(founding, home, state, { do: "rent", model: withCabin("pr98t", code) });
  assert.equal(rent(modern).refused, "nothing");
  const had = rent(plain).state!;
  assert.equal(decide(founding, home, had, { do: "refit", model: withCabin("pr98t", plain), cabin: modern, count: 1 }).refused, "nothing");
  assert.equal(decide(founding, home, had, { do: "saveCabin", name: "Mine", code: modern }).refused, "nothing");
  assert.ok(decide(founding, home, at(had, 2010), { do: "saveCabin", name: "Mine", code: modern }).state);
});

test("a wide aircraft of its time has the cabin of its time, and nobody expected more", () => {
  for (const model of EARLIER) {
    const cabin = cabinOf(model);
    assert.ok(cabin.screens <= screensIn(model.from!) && (!cabin.beds || model.from! >= SINCE.beds) && !cabin.wifi, model.name);
  }
  assert.ok(STANDARD.filter(({ aisles }) => aisles > 1).every((model) => cabinOf(model).beds && cabinOf(model).screens === 2));
  const giant = modelOf("pr366");
  assert.ok(comfortOf(giant, 8, 1970) > comfortOf(giant, 8, TODAY) + 0.4);
  assert.equal(bareOf(giant.id), "pr366");
});

test("films and wifi are offered once they exist", () => {
  assert.ok(!itemsIn(1960).includes("films") && itemsIn(1965).includes("films") && !itemsIn(2007).includes("wifi") && itemsIn(2008).includes("wifi"));
  const large = rivalsOf("de")[0]!;
  assert.equal(rivalMenus(large, "short", 1970).economy!.meal, 0);
  assert.ok(rivalMenus(large, "short").economy!.meal! > 0);
});

test("cheap airlines come when tickets are free, and there are always two large ones before", () => {
  for (const { id } of COUNTRIES) {
    const now = (year: number, began = 1960) => rivalsNow(id, {}, (year - began) * 12, began);
    const before = now(cheapFrom(id) - 1);
    assert.ok(before.length >= 2 && before.every(({ kind }) => kind === "large"), id);
    assert.ok(now(cheapFrom(id)).length > before.length && before.every((each) => now(cheapFrom(id)).includes(each)), id);
    assert.deepEqual(rivalsNow(id, {}, 0), rivalsOf(id));
    // The one that takes the place of a bankrupt one is somebody new, and no cheap one too early.
    const heir = heirOf(id, {}, before[0]!, 1960)!;
    assert.ok(heir && heir.kind === "large" && !before.includes(heir) && rivalOf(id, heir.name) === heir, id);
  }
});

test("no fast trains and no surprises with fuel before their time", () => {
  const { home, state } = start(1960, "fr", "par");
  const seen = (year: number): Set<string> => new Set(Array.from({ length: 600 }, (_, seed) => happen(home, { ...at(state, year), month: at(state, year).month + 7, seed })?.kind ?? "none"));
  const [early, late] = [seen(1970), seen(1985)];
  assert.ok(!early.has("train") && late.has("train"));
  for (const kinds of [early, late]) assert.ok(!kinds.has("dearFuel") && !kinds.has("cheapFuel") && kinds.has("boom"));
  assert.ok(seen(TODAY + 1).has("dearFuel"));
});

test("the turn of the year tells what is new", () => {
  const { founding, home, state } = start(1960);
  const told = (year: number): string[] => pass(founding, home, { ...state, month: (year - 1960) * 12 - 1 }).news.map(({ kind }) => kind);
  assert.ok(told(1965).includes("films") && told(1990).includes("screens") && told(1998).includes("beds") && told(2008).includes("wifi"));
  assert.ok(told(cheapFrom("de")).includes("cheapCome") && told(1974).includes("fuelUp") && told(1986).includes("fuelDown"));
  assert.ok(fuelIn(1966) / fuelIn(1965) - 1 < TALKED && !told(1966).some((kind) => kind.startsWith("fuel")));
});

test.each([[1970, "ca", "tor"], [1985, "de", "fra"], [2000, "nz", "akl"]] as const)("a sensible airline of %s lives in %s", (year, country, city) => {
  const { state, years } = sensible({ country, city, backer: "own", extras: [], year }, 4, 7919);
  assert.ok(!state.closed && years[3]! > 0, years.map(Math.round).join());
});
