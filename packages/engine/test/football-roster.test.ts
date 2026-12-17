import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

const SHAPE: Football.Position[] = ["GK", "GK", "CB", "CB", "CB", "FB", "FB", "DM", "CM", "CM", "WM", "WM", "AM", "W", "W", "ST", "ST", "ST"];

const squad = (prefix: string): Football.RosterPlayer[] =>
  SHAPE.map((position, i) => ({ first: "Ann", last: `${prefix}${i}`, position, age: 20 + (i % 12), ...(i === 0 ? { level: 17, nationality: "SCO" } : {}) }));

const roster = (clubs: Football.RosterClub[]): Football.Roster => ({ format: Football.ROSTER_FORMAT, version: Football.ROSTER_VERSION, clubs });

describe("Football: roster import", () => {
  it("accepts a good file and says what is wrong with a bad one", () => {
    expect(Football.checkRoster(roster([{ name: "Riverside", players: squad("R") }, { name: { en: "Hill Town", ru: "Хилл Таун" }, tier: 4 }]))).toEqual([]);
    expect(Football.checkRoster({ clubs: [] })).toEqual([{ path: "format", problem: "format" }]);
    expect(Football.checkRoster({ format: Football.ROSTER_FORMAT, version: 9, clubs: [] })[0].problem).toBe("version");
    const problems = Football.checkRoster(roster([
      { name: "" },
      { name: "Twin", short: "toolong", colours: ["red", "#ffffff"], tier: 5 as 1 },
      { name: "twin", players: [{ last: "Solo", position: "XX" as "GK", age: 70 }] }
    ]));
    const said = problems.map((p) => `${p.path} ${p.problem}`);
    expect(said).toEqual(expect.arrayContaining([
      "clubs[0].name text",
      "clubs[1].short short",
      "clubs[1].colours colour",
      "clubs[1].tier tier",
      "clubs[2].name duplicate",
      "clubs[2].players squad",
      "clubs[2].players[0].position position",
      "clubs[2].players[0].age number",
      "clubs[2].players goalkeepers"
    ]));
    // Text with control characters is refused; nothing in a file is ever run.
    expect(Football.checkRoster(roster([{ name: "Bad\u0007Name" }]))[0].problem).toBe("text");
    const crowded = roster(Array.from({ length: 21 }, (_, i) => ({ name: `Top ${i}`, tier: 1 as const })));
    expect(Football.checkRoster(crowded).map((p) => p.problem)).toContain("tierFull");
  });

  it("lays the clubs over a new world, the strongest places first", () => {
    const world = Football.createWorld(31);
    const strongest = world.clubs.filter((c) => c.tier === 1).sort((a, b) => b.reputation - a.reputation)[0];
    const bottom = world.clubs.filter((c) => c.tier === 4).sort((a, b) => b.reputation - a.reputation)[0];
    const before = Object.keys(world.players).length;
    Football.applyRoster(world, roster([
      { name: "Riverside Albion", short: "RVA", colours: ["#112233", "#ffeedd"], players: squad("R") },
      { name: { en: "Hill Town", ru: "Хилл Таун" }, tier: 4, ground: "The Hill" }
    ]));
    const river = Football.clubById(world, strongest.id);
    expect(river.name).toEqual({ en: "Riverside Albion", ru: "Riverside Albion" });
    expect(river.short).toBe("RVA");
    expect(river.crest.primary).toBe("#112233");
    expect(river.ground.name.en).toBe("Riverside Albion Stadium");
    const players = Football.squadOf(world, river.id);
    expect(players).toHaveLength(SHAPE.length);
    expect(players.map((p) => p.last).sort()).toEqual(SHAPE.map((_, i) => `R${i}`).sort());
    const star = players.find((p) => p.last === "R0")!;
    expect(star.nationality).toBe("SCO");
    expect(Football.playerLevel(star)).toBeGreaterThan(15);
    // The generated squad went; the others keep theirs.
    expect(Object.keys(world.players).length).toBe(before - 25 + SHAPE.length);
    const hill = Football.clubById(world, bottom.id);
    expect(hill.name.ru).toBe("Хилл Таун");
    expect(hill.ground.name).toEqual({ en: "The Hill", ru: "The Hill" });
    expect(Football.squadOf(world, hill.id)).toHaveLength(25);
    // Fixtures and cups were made with the clubs' ids: they still hold.
    expect(world.fixtures.some((f) => f.home === river.id || f.away === river.id)).toBe(true);
    // A season plays as usual.
    Football.playSeason(world);
    expect(world.history).toHaveLength(1);
  });

  it("only over a new world", () => {
    const world = Football.createWorld(32);
    Football.takeClub(world, Football.clubOffers(world)[0]);
    expect(() => Football.applyRoster(world, roster([{ name: "Late" }]))).toThrow();
  });
});
