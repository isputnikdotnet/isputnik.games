import assert from "node:assert/strict";
import { test } from "node:test";
import { COUNTRIES, type Country } from "../src/airline/world.ts";
import { careless, sensible } from "./player.ts";

const biggest = ({ cities }: Country) => [...cities].sort((one, two) => two.travellers - one.travellers || two.people - one.people)[0]!;

/** A sensible start from each country's biggest city grows, whoever pays, but not at
 *  once and not without end; a careless one goes bankrupt. Split over files so that
 *  they run beside each other. */
export function checkCountries(from: number, to: number): void {
  for (const country of COUNTRIES.slice(from, to)) test(`${country.name} can be won and lost`, () => {
    for (const { kind, extras } of country.backers) {
      const choice = { country: country.id, city: biggest(country).id, backer: kind, extras: extras.map(({ id }) => id) };
      const { state, years: [first, , third], low } = sensible(choice, 3);
      const what = `${country.id} ${kind}: ${first!.toFixed(1)}, ${third!.toFixed(1)}`;
      assert.ok(!state.closed && low > 0, `${what}: went into debt`);
      assert.ok(third! > 15, `${what}: too hard`);
      assert.ok(first! < 60 && third! < 250, `${what}: too easy`);
    }
    const own = { country: country.id, city: biggest(country).id, backer: "own" as const, extras: [] };
    const lost = [77, 154, 231].filter((seed) => careless(own, 4, seed).state.closed).length;
    assert.ok(lost >= 2, `careless survived in ${country.id}`);
  });
}
