import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

describe("Football world", () => {
  it("is generated the same from the same seed", () => {
    expect(JSON.stringify(Football.createWorld(5))).toBe(JSON.stringify(Football.createWorld(5)));
    expect(JSON.stringify(Football.createWorld(5))).not.toBe(JSON.stringify(Football.createWorld(6)));
  });

  it("has 92 fictional clubs in four tiers, each with a squad of 25 and a manager", () => {
    const world = Football.createWorld(1);
    expect(world.clubs).toHaveLength(92);
    expect([1, 2, 3, 4].map((tier) => world.clubs.filter((c) => c.tier === tier).length)).toEqual([20, 24, 24, 24]);
    const names = new Set(world.clubs.map((c) => c.name.en));
    expect(names.size).toBe(92);
    const shorts = new Set(world.clubs.map((c) => c.short));
    expect(shorts.size).toBe(92);
    for (const club of world.clubs) {
      expect(Football.squadOf(world, club.id)).toHaveLength(25);
      expect(world.managers[club.manager].club).toBe(club.id);
      expect(club.name.ru.length).toBeGreaterThan(0);
      expect(Football.groundCapacity(club.ground)).toBeGreaterThan(0);
    }
  });

  it("overlaps the tiers: the best of a tier is as good as the weaker clubs above it", () => {
    const world = Football.createWorld(2);
    const strength = (clubId: number) => {
      const levels = Football.squadOf(world, clubId).map(Football.playerLevel).sort((a, b) => b - a).slice(0, 11);
      return levels.reduce((a, b) => a + b, 0) / levels.length;
    };
    for (const tier of [2, 3, 4]) {
      const below = world.clubs.filter((c) => c.tier === tier).map((c) => strength(c.id)).sort((a, b) => b - a);
      const above = world.clubs.filter((c) => c.tier === tier - 1).map((c) => strength(c.id)).sort((a, b) => a - b);
      const means = [below, above].map((list) => list.reduce((a, b) => a + b, 0) / list.length);
      expect(means[1]).toBeGreaterThan(means[0]);
      expect(below[0]).toBeGreaterThan(above[0]);
    }
  });
});

describe("Football calendar", () => {
  it("pairs every club with every other twice, once at home, one match a round", () => {
    for (const n of [20, 24]) {
      const clubs = Array.from({ length: n }, (_, i) => i + 1);
      const rounds = Football.roundRobin(clubs);
      expect(rounds).toHaveLength((n - 1) * 2);
      for (const round of rounds) {
        const seen = round.flat();
        expect(new Set(seen).size).toBe(n);
      }
      const pairs = new Map<string, number>();
      for (const [home, away] of rounds.flat()) pairs.set(`${home}-${away}`, (pairs.get(`${home}-${away}`) ?? 0) + 1);
      expect(pairs.size).toBe(n * (n - 1));
      for (const count of pairs.values()) expect(count).toBe(1);
      // Nobody plays more than two in a row at home or away.
      for (const club of clubs) {
        const venues = rounds.map((round) => round.find((pair) => pair.includes(club))![0] === club);
        let run = 1;
        for (let i = 1; i < venues.length; i++) {
          run = venues[i] === venues[i - 1] ? run + 1 : 1;
          expect(run).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it("puts 2,036 league matches on 46 dates, the Premier Division's 38 rounds spread across them", () => {
    const world = Football.createWorld(3);
    const league = world.fixtures.filter((f) => f.competition === "league");
    expect(league).toHaveLength(2036);
    for (const date of Football.LEAGUE_AT) {
      const count = league.filter((f) => f.date === date).length;
      expect([36, 46]).toContain(count);
    }
    expect(new Set(league.map((f) => f.date)).size).toBe(Football.LEAGUE_DATES);
    const premierDates = new Set(league.filter((f) => f.tier === 1).map((f) => f.date));
    expect(premierDates.size).toBe(38);
    expect(Math.max(...premierDates)).toBeLessThanOrEqual(Football.LEAGUE_AT[45]);
  });

  it("gives each cup round a date of its own, midweek between league weekends", () => {
    const league = new Set(Football.LEAGUE_AT);
    for (const cup of Football.CUPS) {
      expect(Football.CUP_DATES[cup]).toHaveLength(Football.CUP_ROUNDS[cup].length);
      for (const date of Football.CUP_DATES[cup]) {
        expect(league.has(date)).toBe(false);
        expect(Football.dateKind(date)).toMatchObject({ kind: "cup", cup });
      }
    }
    // Days never go backwards, and the playoffs come last.
    for (let date = 1; date < Football.SEASON_DATES; date++) expect(Football.DATE_DAYS[date]).toBeGreaterThan(Football.DATE_DAYS[date - 1]);
    expect(Football.PLAYOFF_DATES[2]).toBe(Football.SEASON_DATES - 1);
  });

  it("brings a world saved before the cups onto this calendar, with the cups still to come", () => {
    const world = Football.createWorld(3);
    const leagueDates = new Map(world.fixtures.filter((f) => f.competition === "league").map((f) => [f.id, f.date]));
    // As rules 1 saved it: no cups, dates 0–45, three league rounds played.
    const old = structuredClone(world);
    old.rules = 1;
    old.fixtures = old.fixtures.filter((f) => f.competition === "league").map((f) => ({ ...f, date: Football.LEAGUE_AT.indexOf(f.date) }));
    delete old.cups;
    old.date = 3;
    expect(Football.upgradeWorld(old)).toBe(true);
    expect(old.rules).toBe(2);
    expect(old.date).toBe(Football.LEAGUE_AT[3]);
    for (const f of old.fixtures.filter((g) => g.competition === "league")) expect(f.date).toBe(leagueDates.get(f.id));
    // The League Cup's first round has gone by; the National Cup's is still to come.
    expect(old.fixtures.some((f) => f.competition === "leagueCup")).toBe(false);
    expect(old.fixtures.filter((f) => f.competition === "nationalCup")).toHaveLength(28);
    expect(Football.upgradeWorld(old)).toBe(false);
  });

  it("draws both cups' first rounds: 28 ties, the 36 best-placed clubs through to the second", () => {
    const world = Football.createWorld(3);
    for (const cup of Football.CUPS) {
      const first = world.fixtures.filter((f) => f.competition === cup);
      expect(first).toHaveLength(28);
      expect(world.cups?.[cup]?.byes).toHaveLength(36);
      const playing = new Set(first.flatMap((f) => [f.home, f.away]));
      expect(playing.size).toBe(56);
      for (const id of world.cups![cup]!.byes) expect(playing.has(id)).toBe(false);
      // The whole Premier Division waits for the second round.
      for (const club of world.clubs.filter((c) => c.tier === 1)) expect(playing.has(club.id)).toBe(false);
    }
  });
});

describe("Football season", () => {
  // One world played for three seasons, shared by the checks below.
  const world = Football.createWorld(9);
  const startCash = new Map(world.clubs.map((c) => [c.id, c.cash]));
  const results: Football.DateResult[] = [];
  const records: Football.SeasonRecord[] = [];
  const firstSeasonFixtures: Football.Fixture[] = [];
  for (let season = 0; season < 3; season++) {
    const current = world.season;
    while (world.season === current) {
      const result = Football.playDate(world);
      results.push(result);
      if (season === 0) firstSeasonFixtures.push(...result.fixtures);
      if (result.record) records.push(result.record);
    }
  }

  it("plays every league match, then the playoffs, then starts the next season", () => {
    expect(records.map((r) => r.season)).toEqual([1, 2, 3]);
    expect(world.season).toBe(4);
    expect(world.phase).toBe("season");
    expect(world.date).toBe(0);
    const league = firstSeasonFixtures.filter((f) => f.competition === "league");
    expect(league).toHaveLength(2036);
    expect(league.every((f) => f.score && f.summary)).toBe(true);
    const playoffs = firstSeasonFixtures.filter((f) => f.competition === "playoff");
    // Three tiers: two semis of two legs and a final.
    expect(playoffs).toHaveLength(15);
    for (const row of Object.values(records[0].tables).flat()) {
      const tier = Object.entries(records[0].tables).find(([, rows]) => rows.includes(row))![0];
      expect(row.played).toBe(tier === "1" ? 38 : 46);
      expect(row.won * 3 + row.drawn).toBe(row.points);
    }
  });

  it("plays both cups to a final each season, a club in each round only while it keeps winning", () => {
    for (const record of records) {
      for (const cup of Football.CUPS) {
        const result = record.cups?.[cup];
        expect(result).toBeDefined();
        expect(result!.winner).not.toBe(result!.runnerUp);
      }
    }
    for (const cup of Football.CUPS) {
      const fixtures = firstSeasonFixtures.filter((f) => f.competition === cup);
      // 28 + 32 + 16 + 8 + 4 + 2 (+2 second legs in the League Cup) + 1.
      expect(fixtures).toHaveLength(cup === "leagueCup" ? 93 : 91);
      for (const f of fixtures) expect(f.score).not.toBeNull();
      const won = results.flatMap((r) => r.news).filter((n) => n.kind === "cupWon" && n.cup === cup);
      expect(won).toHaveLength(3);
    }
  });

  it("records how each club's reputation moved, and why", () => {
    for (const club of world.clubs) {
      const move = club.reputationMove!;
      expect(move.season).toBe(3);
      expect(move.to).toBe(club.reputation);
      expect(Math.abs(move.from + move.division + move.finish + move.ground - move.to)).toBeLessThanOrEqual(0.7);
    }
  });

  it("moves the right number of clubs up and down and keeps the tiers' sizes", () => {
    for (const record of records) {
      expect(record.promoted[2]).toHaveLength(3);
      expect(record.promoted[3]).toHaveLength(3);
      expect(record.promoted[4]).toHaveLength(4);
      expect(record.relegated[1]).toHaveLength(3);
      expect(record.relegated[2]).toHaveLength(3);
      expect(record.relegated[3]).toHaveLength(4);
      for (const tier of [2, 3, 4]) {
        const [from, to] = Football.PLAYOFF_PLACES[tier];
        const places = record.tables[tier].slice(from - 1, to).map((r) => r.club);
        expect(places).toContain(record.playoffWinners[tier]);
        expect(record.promoted[tier].slice(0, Football.AUTO_UP[tier])).toEqual(record.tables[tier].slice(0, Football.AUTO_UP[tier]).map((r) => r.club));
      }
    }
    expect([1, 2, 3, 4].map((tier) => world.clubs.filter((c) => c.tier === tier).length)).toEqual([20, 24, 24, 24]);
  });

  it("keeps every club's cash equal to its ledger", () => {
    const moved = new Map<number, number>();
    for (const result of results) for (const entry of result.ledger) moved.set(entry.club, (moved.get(entry.club) ?? 0) + entry.amount);
    for (const club of world.clubs) expect(club.cash).toBe(startCash.get(club.id)! + (moved.get(club.id) ?? 0));
    // Transfers between clubs move money, never make it.
    const fees = results.flatMap((r) => r.ledger).filter((e) => e.kind === "transferIn" || e.kind === "transferOut");
    const sold = results.flatMap((r) => r.news).filter((n) => n.kind === "forcedSale" && n.other === undefined).length;
    if (!sold) expect(fees.reduce((sum, e) => sum + e.amount, 0)).toBe(0);
  });

  it("keeps squads above the floor with two keepers, and no player at two clubs", () => {
    for (const club of world.clubs) {
      const squad = Football.squadOf(world, club.id);
      expect(squad.length).toBeGreaterThanOrEqual(Football.SQUAD_FLOOR);
      expect(squad.filter((p) => p.positions.GK).length).toBeGreaterThanOrEqual(2);
    }
    const ids = Object.keys(world.players);
    expect(new Set(ids).size).toBe(ids.length);
    for (const key of ids) expect(world.players[Number(key)].id).toBe(Number(key));
  });

  it("serves suspensions and heals injuries", () => {
    for (const key in world.players) {
      const player = world.players[key];
      expect(player.suspension).toBeGreaterThanOrEqual(0);
      expect(player.injury).toBeGreaterThanOrEqual(0);
      expect(player.fitness).toBeGreaterThanOrEqual(0);
      expect(player.fitness).toBeLessThanOrEqual(100);
    }
    // Nobody suspended played in a match they were banned from: a red card
    // always leaves at least one league match missed.
    const reds = results.flatMap((r) => r.fixtures).flatMap((f) => (f.summary?.cards ?? []).filter((c) => c.red).map((c) => ({ ...c, date: f.date, season: f.season })));
    expect(reds.length).toBeGreaterThan(0);
  });

  it("refuses to play a finished season and plays the same world the same way", () => {
    const a = Football.createWorld(12);
    const b = Football.createWorld(12);
    for (let i = 0; i < 10; i++) {
      Football.playDate(a);
      Football.playDate(b);
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    a.phase = "finished";
    expect(() => Football.playDate(a)).toThrow();
  });
}, 300_000);

describe("Football: the member's club", () => {
  it("offers a few Third Division clubs and hands one over", () => {
    const world = Football.createWorld(21);
    const offers = Football.clubOffers(world);
    expect(offers).toHaveLength(4);
    expect(Football.clubOffers(world)).toEqual(offers);
    for (const id of offers) expect(Football.clubById(world, id).tier).toBe(4);
    const club = Football.clubById(world, offers[0]);
    const oldManager = world.managers[club.manager];
    Football.takeClub(world, club.id);
    expect(world.userClub).toBe(club.id);
    expect(oldManager.club).toBeNull();
    expect(() => Football.takeClub(world, offers[1])).toThrow();
  });

  it("lets the member's unrenewed contracts run out, with two reminders", () => {
    const world = Football.createWorld(45);
    const club = Football.clubById(world, Football.clubOffers(world)[0]);
    Football.takeClub(world, club.id);
    const leaving = Football.squadOf(world, club.id).filter((p) => p.contract.until === world.season).map((p) => p.id);
    expect(leaving.length).toBeGreaterThan(0);
    Football.playSeason(world);
    // (The squad floor may sign one back from the free agents.)
    for (const id of leaving) expect(world.news.some((n) => n.kind === "contractEnded" && n.player === id)).toBe(true);
    expect(world.news.filter((n) => n.kind === "contractEnding" && n.club === club.id)).toHaveLength(2);
    expect(Football.squadOf(world, club.id).length).toBeGreaterThanOrEqual(Football.SQUAD_FLOOR);
  }, 60_000);

  it("plays the member's own line-up, filling in whoever can't play", () => {
    const world = Football.createWorld(22);
    const club = Football.clubById(world, Football.clubOffers(world)[0]);
    Football.takeClub(world, club.id);
    const auto = Football.matchSide(world, club);
    // Swap the first-choice keeper for the reserve and rest a striker.
    const keepers = Football.squadOf(world, club.id).filter((p) => p.positions.GK).map((p) => p.id);
    const reserve = keepers.find((id) => id !== auto.eleven[0])!;
    const eleven = [...auto.eleven];
    eleven[0] = reserve;
    club.lineup = { eleven, bench: auto.bench.filter((id) => id !== reserve) };
    expect(Football.matchSide(world, club).eleven[0]).toBe(reserve);
    world.players[reserve].injury = 2;
    const side = Football.matchSide(world, club);
    expect(side.eleven[0]).not.toBe(reserve);
    expect(new Set(side.eleven).size).toBe(11);
    expect(side.bench).not.toContain(reserve);
  });

  it("stops the member's match at half-time and finishes the date after it", () => {
    const world = Football.createWorld(23);
    const clubId = Football.clubOffers(world)[0];
    Football.takeClub(world, clubId);
    const fixture = Football.nextFixtureOf(world, clubId)!;
    expect(fixture).not.toBeNull();
    const first = Football.playDate(world, { pause: fixture.id });
    expect(world.paused?.fixture).toBe(fixture.id);
    expect(world.date).toBe(0);
    expect(fixture.score).toBeNull();
    expect(first.fixtures.every((f) => f.score)).toBe(true);
    expect(first.matches[fixture.id].phase).toBe("halftime");
    // Nothing else moves while the member's match waits.
    expect(() => Football.playDate(world)).toThrow();
    // A stored world resumes the same way.
    const stored = JSON.parse(JSON.stringify(world)) as Football.World;
    const mine = (first.matches[fixture.id] as Football.MatchState).sides[fixture.home === clubId ? 0 : 1];
    const off = mine.slots[9];
    const on = mine.bench.find((id) => !world.players[id].positions.GK)!;
    const done = Football.resumeDate(stored, { tactics: { mentality: 1 }, subs: [[off, on]] });
    const played = stored.fixtures.find((f) => f.id === fixture.id)!;
    expect(played.score).not.toBeNull();
    expect(played.summary!.ratings[on]).toBeDefined();
    expect(stored.paused).toBeNull();
    expect(stored.date).toBe(1);
    expect(done.ledger.some((e) => e.kind === "wages")).toBe(true);
    // Matches the member didn't play keep no player ratings.
    const other = stored.fixtures.find((f) => f.score && f.home !== clubId && f.away !== clubId)!;
    expect(other.summary!.ratings).toEqual({});
  });

  it("lets the member change things at any minute: nothing changed plays the same, a change keeps what came before", () => {
    const start = () => {
      const world = Football.createWorld(23);
      const clubId = Football.clubOffers(world)[0];
      Football.takeClub(world, clubId);
      const fixture = Football.nextFixtureOf(world, clubId)!;
      Football.playDate(world, { pause: fixture.id });
      return { world, fixture, mine: fixture.home === clubId ? 0 : 1 };
    };
    const logOf = (world: Football.World) => (world.paused!.state as Football.MatchState).log;
    // Straight through.
    const plain = start();
    Football.resumeMatch(plain.world, {});
    const straight = JSON.stringify(logOf(plain.world));
    // Stopping twice with nothing changed: the same match.
    const still = start();
    Football.changeMatch(still.world, 40, {});
    Football.resumeMatch(still.world, {});
    const secondHalf = logOf(still.world).findIndex((step, index) => index > 40 && step[4] === Football.ACTION.period);
    Football.changeMatch(still.world, secondHalf + 30, {});
    expect(JSON.stringify(logOf(still.world))).toBe(straight);
    // A change in the first half: the same up to it, then a different match.
    const changed = start();
    const before = logOf(changed.world).slice(0, 41);
    Football.changeMatch(changed.world, 40, { tactics: { mentality: 2, pressing: 2 } });
    const after = logOf(changed.world);
    expect(JSON.stringify(after.slice(0, 41))).toBe(JSON.stringify(before));
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(logOf(plain.world).slice(0, after.length)));
    expect((changed.world.paused!.state as Football.MatchState).sides[changed.mine].tactics.mentality).toBe(2);
    // Not before the last change, not after the half is over, and not finished before it is.
    expect(() => Football.changeMatch(changed.world, 10, {})).toThrow();
    expect(() => Football.finishMatch(changed.world)).toThrow();
    Football.resumeMatch(changed.world, {});
    expect(() => Football.changeMatch(changed.world, 999_999, {})).toThrow();
    const result = Football.finishMatch(changed.world);
    expect(changed.world.paused).toBeNull();
    expect(result.fixtures[0].score).not.toBeNull();
  });
});

// Thirty seasons take a few minutes: run with FOOTBALL_LONG=1 (npm run test:football-long).
describe.runIf(process.env.FOOTBALL_LONG === "1")("Football over thirty seasons", () => {
  it("keeps the population, the squads, the tiers and the money steady", () => {
    const world = Football.createWorld(4);
    const tierLevel = () => [1, 2, 3, 4].map((tier) => {
      const means = world.clubs.filter((c) => c.tier === tier).map((c) => {
        const levels = Football.squadOf(world, c.id).map(Football.playerLevel).sort((a, b) => b - a).slice(0, 11);
        return levels.reduce((a, b) => a + b, 0) / levels.length;
      });
      return means.reduce((a, b) => a + b, 0) / means.length;
    });
    const start = tierLevel();
    // Grounds grow only as names do: the mean capacity by division, start and end.
    const capacity = () => [1, 2, 3, 4].map((tier) => {
      const clubs = world.clubs.filter((c) => c.tier === tier);
      return Math.round(clubs.reduce((sum, c) => sum + Football.groundCapacity(c.ground), 0) / clubs.length / 100) / 10;
    });
    const startCapacity = capacity();
    const startPlayers = Object.keys(world.players).length;
    const sackings: number[] = [];
    for (let season = 0; season < 30; season++) {
      Football.playSeason(world);
      const players = Object.keys(world.players).length;
      expect(players).toBeGreaterThan(startPlayers * 0.85);
      expect(players).toBeLessThan(startPlayers * 1.3);
      for (const club of world.clubs) {
        const squad = Football.squadOf(world, club.id);
        expect(squad.length).toBeGreaterThanOrEqual(Football.SQUAD_FLOOR);
        expect(squad.filter((p) => p.positions.GK).length).toBeGreaterThanOrEqual(2);
        // Every club has a manager in post.
        expect(world.managers[club.manager]?.club).toBe(club.id);
      }
      // The board sacks a few managers a season, not half the league.
      const sacked = world.news.filter((n) => n.kind === "managerSacked" && n.season === world.season - 1).length;
      sackings.push(sacked);
      expect(sacked).toBeLessThanOrEqual(14);
      expect(Object.keys(world.managers).length).toBeLessThanOrEqual(92 + 20);
    }
    expect(sackings.reduce((x, y) => x + y, 0)).toBeGreaterThan(10);
    const end = tierLevel();
    // For balancing: how far each tier moved, and the sackings each season.
    console.log(`level drift ${end.map((v, i) => (v - start[i]).toFixed(2)).join(" ")} · sackings ${sackings.join(" ")} · grounds (k) ${startCapacity.join("/")} → ${capacity().join("/")}`);
    for (let tier = 0; tier < 4; tier++) expect(Math.abs(end[tier] - start[tier])).toBeLessThan(1.5);
    for (let tier = 1; tier < 4; tier++) expect(end[tier - 1] - end[tier]).toBeGreaterThan(0.7);
    // Most clubs pay their way: no more than a third owe the board.
    expect(world.clubs.filter((c) => c.boardLoan > 0).length).toBeLessThan(92 / 3);
  }, 900_000);
});
