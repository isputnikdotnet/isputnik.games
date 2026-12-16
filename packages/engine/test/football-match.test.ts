import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";
import type { Formation, Player, Style } from "../src/football/types.js";

const { ACTION, SHOT } = Football;

const world = Football.createWorld(11);

/** Two copies of one club's squad, the away copy made `boost` better on
 *  every attribute: evenly matched sides when boost is 0. */
function mirrored(seed: number, clubIndex: number, boost = 0, setups?: [[Formation, Style], [Formation, Style]]): Football.MatchInput {
  const club = world.clubs[clubIndex % world.clubs.length];
  const squad = Football.squadOf(world, club.id);
  const players: Record<number, Player> = {};
  const side = (offset: number, which: 0 | 1): Football.MatchSide => {
    const tactics = setups ? Football.styleTactics(setups[which][0], setups[which][1]) : club.tactics;
    const lineup = Football.pickLineup(squad, tactics.formation);
    const copy = (id: number) => {
      const player = structuredClone(world.players[id]);
      player.id = id + offset;
      if (offset && boost) for (const key of Football.ATTRIBUTES) player.attrs[key] = Math.min(20, player.attrs[key] + boost);
      players[player.id] = player;
      return player.id;
    };
    return { club: which + 1, tactics, eleven: lineup.eleven.map(copy), bench: lineup.bench.map(copy), tactical: 10 };
  };
  return { seed, home: side(0, 0), away: side(100_000, 1), players, neutral: true };
}

function leagueInput(seed: number, n: number): Football.MatchInput {
  const rng = new Football.Rng(seed);
  const tier = rng.int(1, 4);
  const clubs = world.clubs.filter((c) => c.tier === tier);
  const home = rng.pick(clubs);
  let away = rng.pick(clubs);
  while (away === home) away = rng.pick(clubs);
  const fixture = { id: n, seed: rng.int(1, 2 ** 31), home: home.id, away: away.id, competition: "league" } as Football.Fixture;
  return Football.matchInput(world, fixture);
}

describe("Football match engine", () => {
  it("plays the same match from the same seed and inputs", () => {
    const a = Football.playMatch(leagueInput(1, 1));
    const b = Football.playMatch(leagueInput(1, 1));
    expect(a.log).toEqual(b.log);
    expect(a.score).toEqual(b.score);
  });

  it("resumes the second half from a stored half-time state as if it never stopped", () => {
    const input = leagueInput(2, 2);
    const straight = Football.startMatch(input);
    Football.playPeriod(straight, input.players);
    Football.playPeriod(straight, input.players);

    const stored = Football.startMatch(input);
    Football.playPeriod(stored, input.players);
    expect(stored.phase).toBe("halftime");
    const reloaded = JSON.parse(JSON.stringify(stored)) as Football.MatchState;
    Football.playPeriod(reloaded, input.players);
    expect(reloaded.log).toEqual(straight.log);
    expect(reloaded.score).toEqual(straight.score);
  });

  it("never rewrites the first half when changes are made at half-time", () => {
    const input = leagueInput(3, 3);
    const state = Football.startMatch(input);
    Football.playPeriod(state, input.players);
    const firstHalf = JSON.parse(JSON.stringify(state.log));
    const off = state.sides[0].slots[5];
    const on = state.sides[0].bench.find((id) => !input.players[id].positions.GK)!;
    Football.applyHalfTime(state, input.players, 0, { tactics: { mentality: 2 }, subs: [[off, on]] });
    expect(state.sides[0].tactics.mentality).toBe(2);
    expect(state.sides[0].slots).toContain(on);
    Football.playPeriod(state, input.players);
    expect(state.log.slice(0, firstHalf.length)).toEqual(firstHalf);
    expect(state.phase).toBe("finished");
    expect(state.log.some((step) => step[4] === ACTION.sub && step[5] === off && step[6] === on)).toBe(true);
  });

  it("refuses changes while the ball is in play", () => {
    const input = leagueInput(4, 4);
    const state = Football.startMatch(input);
    expect(() => Football.applyHalfTime(state, input.players, 0, { tactics: { mentality: 1 } })).toThrow();
  });

  it("reads the score, goals and statistics from the log", () => {
    for (let n = 0; n < 40; n++) {
      const state = Football.playMatch(leagueInput(100 + n, n));
      const summary = Football.summarize(state);
      const goals = [0, 1].map((side) => summary.goals.filter((g) => g.club === state.sides[side].club).length);
      expect(goals).toEqual(state.score);
      const shotGoals = state.log.filter((s) => s[4] === ACTION.shot && s[7] === SHOT.goal && s[9] >= 0).length;
      expect(shotGoals).toBe(state.score[0] + state.score[1]);
      for (const t of summary.stats) expect(t.onTarget).toBeLessThanOrEqual(t.shots);
      expect(summary.stats[0].possession + summary.stats[1].possession).toBe(100);
      const minutes = summary.goals.map((g) => g.minute);
      expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
      for (const g of summary.goals) expect(g.assist).not.toBe(g.player);
      for (const rating of Object.values(summary.ratings)) {
        expect(rating).toBeGreaterThanOrEqual(30);
        expect(rating).toBeLessThanOrEqual(100);
      }
      // Every step's zone and lane are there for the 2D view.
      for (const step of state.log) {
        expect(step[2]).toBeGreaterThanOrEqual(0);
        expect(step[2]).toBeLessThanOrEqual(4);
        expect([0, 1, 2]).toContain(step[3]);
      }
    }
  });

  it("settles a level knockout tie with extra time and penalties", () => {
    let shootouts = 0;
    for (let n = 0; n < 60; n++) {
      const input = { ...mirrored(500 + n, n), knockout: {} };
      const state = Football.playMatch(input);
      expect(state.phase).toBe("finished");
      if (state.score[0] === state.score[1]) {
        expect(state.shootout).not.toBeNull();
        expect(state.shootout![0]).not.toBe(state.shootout![1]);
        shootouts++;
      }
      // Extra time is played only when the 90 minutes end level.
      const extra = state.log.findIndex((s) => s[4] === ACTION.period && s[7] === 3);
      if (extra >= 0) {
        const at90 = state.log.slice(0, extra).filter((s) => s[4] === ACTION.shot && s[7] === SHOT.goal);
        expect(at90.filter((s) => s[1] === 0).length).toBe(at90.filter((s) => s[1] === 1).length);
      }
    }
    expect(shootouts).toBeGreaterThan(0);
  });

  it("lands on real football's averages over many league matches (calibration)", () => {
    const n = 4000;
    const t = { goals: 0, home: 0, draw: 0, away: 0, nil: 0, shots: 0, yellows: 0 };
    for (let i = 0; i < n; i++) {
      const state = Football.playMatch(leagueInput(10_000 + i, i));
      const summary = Football.summarize(state);
      const [h, a] = state.score;
      t.goals += h + a;
      if (h > a) t.home++;
      else if (h === a) t.draw++;
      else t.away++;
      if (h + a === 0) t.nil++;
      t.shots += summary.stats[0].shots + summary.stats[1].shots;
      t.yellows += summary.stats[0].yellows + summary.stats[1].yellows;
    }
    expect(t.goals / n).toBeGreaterThanOrEqual(2.5);
    expect(t.goals / n).toBeLessThanOrEqual(2.9);
    expect(t.home / n).toBeGreaterThanOrEqual(0.43);
    expect(t.home / n).toBeLessThanOrEqual(0.47);
    expect(t.draw / n).toBeGreaterThanOrEqual(0.24);
    expect(t.draw / n).toBeLessThanOrEqual(0.28);
    expect(t.away / n).toBeGreaterThanOrEqual(0.27);
    expect(t.away / n).toBeLessThanOrEqual(0.31);
    expect(t.shots / n / 2).toBeGreaterThanOrEqual(11);
    expect(t.shots / n / 2).toBeLessThanOrEqual(14);
    expect(t.yellows / n).toBeGreaterThanOrEqual(3);
    expect(t.yellows / n).toBeLessThanOrEqual(4.5);
    expect(t.nil / n).toBeGreaterThanOrEqual(0.06);
    expect(t.nil / n).toBeLessThanOrEqual(0.09);
  }, 120_000);

  it("lets a side 3 points better on every attribute win about two times in three", () => {
    const n = 2000;
    let wins = 0;
    for (let i = 0; i < n; i++) {
      const state = Football.playMatch(mirrored(20_000 + i, i, 3));
      if (state.score[1] > state.score[0]) wins++;
    }
    expect(wins / n).toBeGreaterThanOrEqual(0.65);
    expect(wins / n).toBeLessThanOrEqual(0.75);
  }, 60_000);

  it("has no formation and style that beats the field (tactics tournament)", () => {
    const styles: Style[] = ["possession", "direct", "counter", "defensive"];
    const setups: [Formation, Style][] = Football.FORMATIONS.flatMap((f) => styles.map((s) => [f, s] as [Formation, Style]));
    const points = setups.map(() => ({ won: 0, drawn: 0, played: 0 }));
    const per = 20;
    let seed = 30_000;
    for (let i = 0; i < setups.length; i++) {
      for (let j = i + 1; j < setups.length; j++) {
        for (let k = 0; k < per; k++) {
          const flip = k % 2 === 1;
          const pair: [[Formation, Style], [Formation, Style]] = flip ? [setups[j], setups[i]] : [setups[i], setups[j]];
          const state = Football.playMatch(mirrored(seed++, 30, 0, pair));
          const [a, b] = flip ? [state.score[1], state.score[0]] : state.score;
          points[i].played++;
          points[j].played++;
          if (a > b) points[i].won++;
          else if (a < b) points[j].won++;
          else {
            points[i].drawn++;
            points[j].drawn++;
          }
        }
      }
    }
    for (const p of points) {
      // Share of the points on offer, a draw counting half.
      expect((p.won + p.drawn / 2) / p.played).toBeLessThanOrEqual(0.6);
    }
  }, 120_000);

  it("helps a side that changes well at half-time", () => {
    // A side two goals down that goes all-out scores more after the break than one that doesn't.
    let pushed = 0;
    let stayed = 0;
    for (let i = 0; i < 400; i++) {
      for (const push of [true, false]) {
        const input = mirrored(40_000 + i, i);
        const state = Football.startMatch(input);
        Football.playPeriod(state, input.players);
        state.score = [2, 0];
        if (push) Football.applyHalfTime(state, input.players, 1, { tactics: { mentality: 2 } });
        else Football.applyHalfTime(state, input.players, 1, { tactics: { mentality: -2 } });
        Football.playPeriod(state, input.players);
        if (push) pushed += state.score[1];
        else stayed += state.score[1];
      }
    }
    expect(pushed).toBeGreaterThan(stayed);
  }, 60_000);
});
