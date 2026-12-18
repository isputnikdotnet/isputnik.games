import { describe, expect, it, vi } from "vitest";
import { Football } from "../src/index.js";

// Whole worlds are made and seasons played here: well inside 20 s alone, but
// past it on a busy machine or CI runner (the v0.38.0 image build failed so).
vi.setConfig({ testTimeout: 90_000 });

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

  it("reads a version 2 file: money, ground, manager, attributes, shirts and contracts", () => {
    // The example a member brought, its squad filled out to the minimum.
    const ann: Football.RosterPlayer = {
      id: "player-10001", first: "Ann", last: "Smith", position: "GK", secondaryPositions: [], age: 24, nationality: "ENG",
      preferredFoot: "right", level: 13, potential: 16, number: 1, photo: "players/player-10001.webp",
      attributes: { pace: 8, stamina: 12, strength: 14, passing: 11, dribbling: 6, shooting: 3, tackling: 5, heading: 7, goalkeeping: 15, vision: 12, positioning: 14, composure: 13, workRate: 14 },
      contract: { weeklyWage: 18000, expires: "2029-06-30" },
      marketValue: 4500000
    };
    const file = {
      format: Football.ROSTER_FORMAT, version: 2, name: "English Football Database", season: "2025/26", currency: "GBP", attributeScale: 20,
      clubs: [
        {
          id: "riverside-albion", name: { en: "Riverside Albion", ru: "Риверсайд Альбион" }, short: "RVA", tier: 1 as const,
          colours: ["#1d4ed8", "#ffffff"] as [string, string], crest: "crests/riverside-albion.webp", ground: { en: "Mill Lane", ru: "Милл-Лейн" },
          stadium: { capacity: 32000, image: "stadiums/riverside.webp" }, reputation: 15,
          finances: { balance: 45000000, transferBudget: 12000000, weeklyWageBudget: 750000 },
          coach: { first: "David", last: "Morgan", nationality: "ENG", level: 15, formation: "4-3-3" as const },
          players: [ann]
        },
        { name: "Hill Town", tier: 4 as const }
      ]
    };
    // As sent, one keeper is too few players.
    expect(Football.checkRoster(file).map((p) => `${p.path} ${p.problem}`)).toEqual(["clubs[0].players squad", "clubs[0].players goalkeepers"]);
    file.clubs[0].players = [ann, ...squad("R").slice(1).map((p, i) => ({ ...p, number: i + 2, attributes: { pace: 15 } }))];
    expect(Football.checkRoster(file)).toEqual([]);

    const world = Football.createWorld(33);
    const target = world.clubs.filter((c) => c.tier === 1).sort((a, b) => b.reputation - a.reputation)[0];
    Football.applyRoster(world, file as Football.Roster);
    const club = Football.clubById(world, target.id);
    expect(club.reputation).toBe(15);
    expect(club.cash).toBe(45000000);
    expect(club.transferBudget).toBe(12000000);
    expect(club.wageBudget).toBe(750000);
    expect(Math.abs(Football.groundCapacity(club.ground) - 32000)).toBeLessThan(3000);
    expect(club.ground.name.ru).toBe("Милл-Лейн");
    const manager = world.managers[club.manager];
    expect([manager.first, manager.last, manager.tactical, manager.formation]).toEqual(["David", "Morgan", 15, "4-3-3"]);
    expect(club.tactics.formation).toBe("4-3-3");
    const smith = Football.squadOf(world, club.id).find((p) => p.last === "Smith")!;
    expect(smith.attrs.goalkeeping).toBe(15);
    expect(smith.attrs.pace).toBe(8);
    expect(smith.attrs.crossing).toBeGreaterThanOrEqual(1);
    expect(smith.foot).toBe("R");
    expect(smith.number).toBe(1);
    expect(smith.positions).toEqual({ GK: 2 });
    expect(smith.potential).toBe(16);
    // Wages as given; to June 2029 from 2025/26 is four seasons.
    expect(smith.contract).toEqual({ wage: 18000, until: 4 });
    expect(world.roster).toEqual({ name: "English Football Database", season: "2025/26" });
    Football.playSeason(world);
    expect(world.history).toHaveLength(1);
  });

  it("says what is wrong with a version 2 file", () => {
    const bad = {
      format: Football.ROSTER_FORMAT, version: 2, season: "2025/27", currency: "EUR", attributeScale: 100,
      clubs: [{
        id: "a", name: "A", stadium: { capacity: 90000 }, reputation: 0, coach: { last: "C", formation: "4-4-1" },
        players: [
          { id: "p", last: "X", position: "GK", number: 5, preferredFoot: "upside", level: 14, potential: 10, attributes: { speed: 12, pace: 30 }, contract: { expires: "2029-02-30" } },
          { id: "p", last: "Y", position: "GK", number: 5 }
        ]
      }, { id: "a", name: "B" }]
    };
    const said = Football.checkRoster(bad).map((p) => `${p.path} ${p.problem}`);
    expect(said).toEqual(expect.arrayContaining([
      "season season", "currency currency", "attributeScale scale",
      "clubs[0].stadium.capacity number", "clubs[0].reputation number", "clubs[0].coach.formation formation",
      "clubs[0].players[0].preferredFoot foot", "clubs[0].players[0].potential potential",
      "clubs[0].players[0].attributes.speed attribute", "clubs[0].players[0].attributes.pace number",
      "clubs[0].players[0].contract.expires date", "clubs[0].players[1].id duplicate", "clubs[0].players[1].number shirt",
      "clubs[1].id duplicate"
    ]));
    // A contract date needs the file's season, and must outlast the first one.
    const dated = (season: string | undefined, expires: string) => Football.checkRoster({
      format: Football.ROSTER_FORMAT, version: 2, ...(season ? { season } : {}),
      clubs: [{ name: "C", players: squad("D").map((p, i) => (i ? p : { ...p, contract: { expires } })) }]
    }).map((p) => p.problem);
    expect(dated(undefined, "2028-06-30")).toEqual(["needsSeason"]);
    expect(dated("2025/26", "2026-01-31")).toEqual(["expired"]);
    expect(dated("2025/26", "2026-06-30")).toEqual([]);
  });

  it("sizes a ground to a capacity", () => {
    for (const capacity of [3000, 12000, 32000, Football.ROSTER_CAPACITY_MAX]) {
      const ground = { name: { en: "", ru: "" }, stands: Football.standsFor(capacity), floodlights: true };
      expect(Math.abs(Football.groundCapacity(ground) - capacity) / capacity).toBeLessThan(0.25);
    }
  });
});

describe("Football: roster nationalities", () => {
  it("keeps any FIFA nationality an imported player or manager carries, and refuses made-up ones", () => {
    const players = squad("n");
    players[0].nationality = "EGY";
    players[1].nationality = "NIR";
    const good = roster([{ name: "Nile Rovers", tier: 1, coach: { last: "Ferreira", nationality: "BRA" }, players }]);
    expect(Football.checkRoster(good)).toEqual([]);
    const world = Football.createWorld(61);
    Football.applyRoster(world, good);
    const club = world.clubs.find((c) => (typeof c.name === "string" ? c.name : c.name.en) === "Nile Rovers")!;
    const nations = Football.squadOf(world, club.id).map((p) => p.nationality);
    expect(nations).toContain("EGY");
    expect(nations).toContain("NIR");
    players[0].nationality = "XXX";
    expect(Football.checkRoster(roster([{ name: "Nile Rovers", players }])).map((p) => p.problem)).toEqual(["nationality"]);
    expect(Football.NATIONS.length).toBe(160);
  });
});

describe("Football: roster pictures", () => {
  it("keeps the names of a club's logo and its ground's photo", () => {
    const good = roster([{ name: "Logo Town", tier: 1, crest: "C:\\logos\\Logo-Town.PNG", stadium: { capacity: 12000, image: "https://x.invalid/grounds/logo_park.jpg?v=2" }, players: squad("l") }]);
    expect(Football.checkRoster(good)).toEqual([]);
    const world = Football.createWorld(62);
    Football.applyRoster(world, good);
    const club = world.clubs.find((c) => (typeof c.name === "string" ? c.name : c.name.en) === "Logo Town")!;
    expect(club.crest.logo).toBe("logo-town.png");
    expect(club.ground.photo).toBe("logo_park.jpg");
    expect(world.clubs.filter((c) => c.crest.logo).length).toBe(1);
  });
});
