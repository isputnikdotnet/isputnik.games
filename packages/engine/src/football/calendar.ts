// The season's calendar. A season has 46 league dates, six of them midweek;
// tiers 2–4 play on every one, the Premier Division's 38 rounds sit on 38 of
// them spread evenly. The two cups have midweek dates of their own between
// league weekends, the National Cup's final the Saturday after the league
// ends, and three playoff dates follow (two semi-final legs and a final) for
// tiers 2–4. Dates are numbered in order through all of it.
import { rngFor } from "./rng.js";
import type { Fixture, World } from "./types.js";

export const LEAGUE_DATES = 46;

export type Cup = "nationalCup" | "leagueCup";
export const CUPS: readonly Cup[] = ["nationalCup", "leagueCup"];
/** A cup's rounds in order. The League Cup's semi-final has two legs. */
export const CUP_ROUNDS: Record<Cup, readonly string[]> = {
  nationalCup: ["r1", "r2", "r3", "r4", "qf", "sf", "final"],
  leagueCup: ["r1", "r2", "r3", "r4", "qf", "sf", "sf", "final"]
};
/** The league date (0-based) each cup date follows: midweek in that week,
 *  never a week that has a midweek league date. The National Cup's final
 *  follows the last league date by a week. */
const CUP_AFTER: Record<Cup, readonly number[]> = {
  nationalCup: [5, 9, 15, 22, 29, 37, 45],
  leagueCup: [1, 7, 13, 20, 27, 30, 35, 42]
};

/** League dates that fall midweek, three or four days after the one before. */
const MIDWEEK = new Set([4, 11, 18, 25, 33, 40]);

export type DateKind =
  | { kind: "league"; round: number }
  | { kind: "cup"; cup: Cup; round: number }
  | { kind: "playoff"; leg: 0 | 1 | 2 };

/** Every date of the season, in order, and the day (0 = the opening Saturday) it falls on. */
const CALENDAR: readonly (DateKind & { day: number })[] = (() => {
  const leagueDays: number[] = [];
  let day = 0;
  for (let round = 0; round < LEAGUE_DATES; round++) {
    if (round > 0) day += MIDWEEK.has(round) ? 3 : MIDWEEK.has(round - 1) ? 4 : 7;
    leagueDays.push(day);
  }
  const dates: (DateKind & { day: number })[] = leagueDays.map((d, round) => ({ kind: "league" as const, round, day: d }));
  for (const cup of CUPS) {
    CUP_AFTER[cup].forEach((after, round) => {
      const last = after === LEAGUE_DATES - 1;
      dates.push({ kind: "cup", cup, round, day: leagueDays[after] + (last ? 7 : 3) });
    });
  }
  dates.sort((a, b) => a.day - b.day);
  let end = dates[dates.length - 1].day;
  for (const leg of [0, 1, 2] as const) {
    end += 7;
    dates.push({ kind: "playoff", leg, day: end });
  }
  return dates;
})();

export const SEASON_DATES = CALENDAR.length;
export const DATE_DAYS: readonly number[] = CALENDAR.map((d) => d.day);
/** The date each league round is played on. */
export const LEAGUE_AT: readonly number[] = CALENDAR.flatMap((d, date) => (d.kind === "league" ? [date] : []));
export const PLAYOFF_DATES = CALENDAR.flatMap((d, date) => (d.kind === "playoff" ? [date] : [])) as unknown as readonly [number, number, number];
/** The dates of each cup's rounds, in order. */
export const CUP_DATES: Record<Cup, readonly number[]> = {
  nationalCup: CALENDAR.flatMap((d, date) => (d.kind === "cup" && d.cup === "nationalCup" ? [date] : [])),
  leagueCup: CALENDAR.flatMap((d, date) => (d.kind === "cup" && d.cup === "leagueCup" ? [date] : []))
};

/** What is played on a date. */
export function dateKind(date: number): DateKind {
  const found = CALENDAR[Math.min(Math.max(0, date), SEASON_DATES - 1)];
  const { day: _day, ...kind } = found;
  return kind;
}

/** League rounds played before a date: its own round for a league date. */
export function leagueBefore(date: number): number {
  let count = 0;
  for (const at of LEAGUE_AT) if (at < date) count++;
  return count;
}

export function isMidweek(date: number): boolean {
  const kind = dateKind(date);
  if (kind.kind === "league") return MIDWEEK.has(kind.round);
  if (kind.kind === "cup") return CUP_AFTER[kind.cup][kind.round] !== LEAGUE_DATES - 1;
  return false;
}

/** The transfer window: preseason (before date 0 is played), the first four
 *  league rounds, and five rounds around the halfway point (with the cup
 *  dates among them). */
export function windowOpen(phase: World["phase"], date: number): boolean {
  if (phase === "finished") return true;
  if (phase !== "season") return false;
  const round = leagueBefore(date);
  return round < 4 || (round >= 22 && round < 27);
}

/** Dates in an old world's numbering (rules 1: 46 league dates, then the
 *  three playoff dates) in this calendar's. */
export function datesFromRules1(date: number): number {
  if (date < LEAGUE_DATES) return LEAGUE_AT[date];
  if (date < LEAGUE_DATES + 3) return PLAYOFF_DATES[date - LEAGUE_DATES];
  return SEASON_DATES + (date - LEAGUE_DATES - 3);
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

/** The dates a tier's league rounds are played on, in order. */
export function tierDates(rounds: number): number[] {
  return Array.from({ length: rounds }, (_, round) => LEAGUE_AT[Math.floor((round * LEAGUE_DATES) / rounds)]);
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
