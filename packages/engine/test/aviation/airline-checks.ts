import assert from "node:assert/strict";
import { test } from "vitest";
import { difficultyOf } from "../../src/aviation/airline/founding.ts";
import { COUNTRIES, type Country } from "../../src/aviation/airline/world.ts";
import { careless, sensible } from "./player.ts";

const biggest = ({ cities }: Country) => [...cities].sort((one, two) => two.travellers - one.travellers || two.people - one.people)[0]!;
const SEEDS = [7919, 23757, 39595];

/** From each country's biggest city a sensible airline grows and keeps its promises,
 *  whatever happens in the world; a careless one goes bankrupt. Split over files so
 *  that they run beside each other. */
export function checkCountries(from: number, to: number): void {
  const total = (years: number[]): number => years.reduce((all, each) => all + each, 0);
  for (const country of COUNTRIES.slice(from, to)) {
    const city = biggest(country).id;
    test(`${country.name} can be won with backers`, () => {
      for (const { kind, extras } of country.backers.filter((backer) => backer.kind !== "own")) {
        const choice = { country: country.id, city, backer: kind, extras: extras.map(({ id }) => id) };
        const { state, years } = sensible(choice, 5);
        const what = `${country.id} ${kind}: ${years.map(Math.round).join(", ")}`;
        assert.ok(!state.closed, `${what}: went bankrupt`);
        assert.ok(total(years) > 0 && total(years) < 1400, what);
        // The computer player doesn't look where its aircraft are built.
        const broken = (judged: Record<string, boolean>): string[] => Object.entries(judged).filter(([key, kept]) => !kept && !key.startsWith("homeBuilt")).map(([key]) => key);
        // One very unlucky future may break a promise; then two others must not.
        if (broken(state.judged).length) for (const seed of SEEDS.slice(0, 2)) assert.deepEqual(broken(sensible(choice, 5, seed).state.judged), [], what);
      }
    });
    test(`${country.name} can be won and lost with own money`, () => {
      // Your own little money is a risk even for the sensible: one in three may fail.
      const own = { country: country.id, city, backer: "own" as const, extras: [] };
      const games = SEEDS.map((seed) => sensible(own, 3, seed));
      assert.ok(games.filter(({ state }) => state.closed).length <= 1, `${country.id}: own money is hopeless`);
      const mean = total(games.flatMap(({ years }) => years)) / SEEDS.length;
      const [low, high] = { easy: [100, 600], medium: [30, 240], hard: [-20, 100] }[difficultyOf(country)]!;
      assert.ok(mean > low! && mean < high!, `${country.id} is not ${difficultyOf(country)}: ${Math.round(mean)}`);
      const lost = [77, 154, 231].filter((seed) => careless(own, 4, seed).state.closed).length;
      assert.ok(lost >= 2, `careless survived in ${country.id}`);
    });
  }
}
