import assert from "node:assert/strict";
import { test } from "vitest";
import { askedIn, difficultyOf, found, moneyFrom } from "../../src/aviation/airline/founding.ts";
import { COUNTRIES, ruleOf } from "../../src/aviation/airline/world.ts";
import { TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { costOf } from "../../src/aviation/design/cost.ts";
import { evaluate } from "../../src/aviation/design/performance.ts";

test("the government pays only where there are national airlines", () => {
  for (const country of COUNTRIES) {
    const kinds = country.backers.map(({ kind }) => kind);
    assert.equal(kinds.includes("state"), ruleOf(country) === "national", country.id);
    assert.ok(kinds.includes("own") && kinds.includes("investors"), country.id);
  }
  const national = COUNTRIES.filter((country) => ruleOf(country) === "national").map(({ id }) => id);
  assert.deepEqual(national, ["ae", "qa", "sa", "ru", "cn", "nz", "by"]);
});

test("a government asks more of an airline in a large city today than elsewhere or earlier", () => {
  for (const [id, large, small] of [["by", "msq", "gme"], ["ru", "mow", "yks"], ["nz", "akl", "wlg"]] as const) {
    const start = (city: string, year: 1960 | 2026) => found({ country: id, city, backer: "state", extras: [], year })!;
    const counts = (city: string, year: 1960 | 2026): number[] => start(city, year).pledges.map(({ count }) => count);
    const today = counts(large, 2026);
    assert.deepEqual(counts(small, 2026), counts(large, 1960), id);
    counts(small, 2026).forEach((count, at) => assert.ok(count < today[at]!, id));
    assert.ok(start(large, 2026).cash < start(large, 1960).cash, id);
  }
  const [msq] = COUNTRIES.find(({ id }) => id === "by")!.cities;
  assert.deepEqual(askedIn({ kind: "abroad", count: 9, year: 3 }, msq!, 1960), { kind: "abroad", count: 9, year: 3 });
});

test("every start in the world is possible and complete", () => {
  const jet = costOf(TEMPLATES.regional, evaluate(TEMPLATES.regional))!.price;
  const ids = COUNTRIES.flatMap(({ cities }) => cities.map(({ id }) => id));
  assert.equal(new Set(ids).size, ids.length);
  for (const country of COUNTRIES) {
    for (const city of country.cities) for (const backer of country.backers) {
      const none = found({ country: country.id, city: city.id, backer: backer.kind, extras: [] })!;
      const all = found({ country: country.id, city: city.id, backer: backer.kind, extras: backer.extras.map(({ id }) => id) })!;
      const where = `${country.id} ${city.id} ${backer.kind}`;
      // Enough to put a tenth down on two small jets.
      assert.ok(none.cash >= jet * 0.2, where);
      assert.ok(backer.extras.length === 0 || all.cash > none.cash, where);
      assert.equal(all.pledges.length, none.pledges.length + backer.extras.length, where);
      for (const pledge of all.pledges) {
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

test("every airport is named once", () => {
  const airports = COUNTRIES.flatMap(({ cities }) => cities.map(({ airport }) => airport));
  assert.equal(new Set(airports).size, airports.length);
});

test("investors like a big city, a government a small one", () => {
  const { cities, backers } = COUNTRIES.find(({ id }) => id === "sa")!;
  const [big, small] = [cities.find(({ id }) => id === "ruh")!, cities.find(({ id }) => id === "ahb")!];
  const by = (kind: string) => backers.find((backer) => backer.kind === kind)!;
  assert.ok(moneyFrom(by("investors"), big) > moneyFrom(by("investors"), small));
  assert.ok(moneyFrom(by("state"), big) < moneyFrom(by("state"), small));
});

test("there are easier and harder countries, and nonsense is refused", () => {
  assert.equal(new Set(COUNTRIES.map((country) => difficultyOf(country))).size, 3);
  assert.equal(found({ country: "us", city: "par", backer: "own", extras: [] }), null);
  assert.equal(found({ country: "us", city: "nyc", backer: "state", extras: [] }), null);
});
