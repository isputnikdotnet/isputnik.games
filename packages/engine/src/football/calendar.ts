// The season's calendar. A season has 46 league dates, six of them midweek;
// tiers 2–4 play on every one, the Premier Division's 38 rounds sit on 38 of
// them spread evenly. Three playoff dates follow (two semi-final legs and a
// final) for tiers 2–4.
import { rngFor } from "./rng.js";
import type { Fixture, World } from "./types.js";

export const LEAGUE_DATES = 46;
export const PLAYOFF_DATES = [46, 47, 48] as const;
export const SEASON_DATES = 49;

/** League dates that fall midweek, three or four days after the one before. */
const MIDWEEK = new Set([4, 11, 18, 25, 33, 40]);

/** The day of the season (0 = the opening Saturday) each date falls on. */
export const DATE_DAYS: readonly number[] = (() => {
  const days: number[] = [];
  let day = 0;
  for (let date = 0; date < SEASON_DATES; date++) {
    if (date > 0) day += MIDWEEK.has(date) ? 3 : MIDWEEK.has(date - 1) ? 4 : 7;
    days.push(day);
  }
  return days;
})();

export function isMidweek(date: number): boolean {
  return MIDWEEK.has(date);
}

/** The transfer window: preseason (before date 0 is played), the first four
 *  dates, and five dates around the halfway point. */
export function windowOpen(phase: World["phase"], date: number): boolean {
  if (phase === "finished") return true;
  if (phase !== "season") return false;
  return date < 4 || (date >= 22 && date < 27);
}

/** Double round-robin: rounds of pairs [home, away],
 *  each club home and away against every other, home and away alternating. */
export function roundRobin(clubs: readonly number[]): [number, number][][] {
  // Berger tables: the last club meets the round's own club, home and away
  // in turn; the other pairs alternate by slot, so nobody has more than
  // three in a row at home or away.
  const n = clubs.length;
  const m = n - 1;
  const first: [number, number][][] = [];
  for (let round = 0; round < m; round++) {
    const pairs: [number, number][] = [];
    pairs.push(round % 2 === 0 ? [clubs[m], clubs[round]] : [clubs[round], clubs[m]]);
    for (let i = 1; i < n / 2; i++) {
      const a = clubs[(round + i) % m];
      const b = clubs[(round - i + m) % m];
      pairs.push(i % 2 === 1 ? [b, a] : [a, b]);
    }
    first.push(pairs);
  }
  const second = first.map((pairs) => pairs.map(([h, a]) => [a, h] as [number, number]));
  return [...first, ...second];
}

/** League dates a tier plays on, in order. */
export function tierDates(rounds: number): number[] {
  return Array.from({ length: rounds }, (_, round) => Math.floor((round * LEAGUE_DATES) / rounds));
}

/** Writes the season's league fixtures into the world. */
export function scheduleSeason(world: World): void {
  const rng = rngFor(world.seed, "schedule", world.season);
  world.fixtures = [];
  for (const tier of [1, 2, 3, 4] as const) {
    const clubs = rng.shuffle(world.clubs.filter((club) => club.tier === tier).map((club) => club.id));
    const rounds = roundRobin(clubs);
    const dates = tierDates(rounds.length);
    rounds.forEach((pairs, round) => {
      for (const [home, away] of pairs) {
        world.fixtures.push(newFixture(world, "league", tier, dates[round], home, away));
      }
    });
  }
}

export function newFixture(world: World, competition: Fixture["competition"], tier: Fixture["tier"], date: number, home: number, away: number, extra: Partial<Fixture> = {}): Fixture {
  const id = world.nextId.fixture++;
  return {
    id, season: world.season, competition, tier, date, home, away,
    seed: rngFor(world.seed, "match", world.season, id).state,
    score: null, summary: null,
    ...extra
  };
}
