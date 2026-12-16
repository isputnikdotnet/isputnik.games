import { describe, expect, it } from "vitest";
import { Football } from "../src/index.js";

function career(seed: number) {
  const world = Football.createWorld(seed);
  const clubId = Football.clubOffers(world)[0];
  Football.takeClub(world, clubId);
  return { world, club: Football.clubById(world, clubId) };
}

describe("Football training", () => {
  it("starts a career with two coaches, a free pool, and their wages on the bill", () => {
    const { world, club } = career(71);
    const staff = Football.staffOf(world, club.id);
    expect(staff).toHaveLength(2);
    expect(Football.freeCoaches(world).length).toBe(12);
    const players = Football.squadOf(world, club.id).reduce((sum, p) => sum + p.contract.wage, 0);
    expect(Football.weeklyWages(world, club.id)).toBe(players + staff.reduce((sum, c) => sum + c.wage, 0));
    // AI clubs train as an average staff.
    const other = world.clubs.find((c) => c.id !== club.id)!;
    expect(Football.coachingOf(world, other.id)).toMatchObject({ development: 10, fitness: 10, discipline: 10, motivation: 10 });
    expect(Football.growthFactor(Football.coachingOf(world, other.id))).toBeCloseTo(1);
  });

  it("hires, renews and lets coaches go", () => {
    const { world, club } = career(72);
    club.wageBudget *= 2;
    const news: Football.News[] = [];
    const best = Football.freeCoaches(world).sort((a, b) => b.development - a.development)[0];
    Football.hireCoach(world, best.id, news);
    expect(Football.coachingOf(world, club.id).development).toBe(Math.max(...Football.staffOf(world, club.id).map((c) => c.development)));
    expect(news.at(-1)).toMatchObject({ kind: "coachHired", coach: best.id });
    // Three is the staff.
    expect(() => Football.hireCoach(world, Football.freeCoaches(world)[0].id, news)).toThrow(Football.TransferRefused);
    // Not before his last season.
    expect(() => Football.renewCoach(world, best.id)).toThrow(Football.TransferRefused);
    world.season = best.until;
    const wage = best.wage;
    expect(Football.renewCoach(world, best.id).until).toBe(world.season + 2);
    expect(best.wage).toBeGreaterThanOrEqual(wage);
    const cash = club.cash;
    const out: Football.LedgerEntry[] = [];
    const cost = Football.dismissCoach(world, best.id, out, news);
    expect(cost).toBeGreaterThan(0);
    expect(club.cash).toBe(cash - cost);
    expect(best.club).toBeNull();
  });

  it("turns staff and training into effects", () => {
    const { world, club } = career(73);
    const base = { development: 10, fitness: 10, discipline: 10, motivation: 10, training: Football.DEFAULT_TRAINING };
    const great = { ...base, development: 20, fitness: 20, discipline: 20, motivation: 20 };
    expect(Football.growthFactor(great)).toBeGreaterThan(Football.growthFactor(base));
    expect(Football.injuryFactor(great)).toBeLessThan(Football.injuryFactor(base));
    expect(Football.benchFactor(great)).toBeLessThan(Football.benchFactor(base));
    expect(Football.moraleTarget(great)).toBeGreaterThan(50);
    const hard = { ...base, training: { focus: "balanced" as const, intensity: 2 as const } };
    expect(Football.growthFactor(hard)).toBeGreaterThan(1);
    expect(Football.recoveryFactor(hard)).toBeLessThan(1);
    expect(Football.injuryFactor(hard)).toBeGreaterThan(1);

    // A focus brings its attributes on more: the same young player, twice.
    const young = Football.squadOf(world, club.id).sort((a, b) => a.age - b.age)[0];
    young.potential = 18;
    const grow = (training: Football.Training) => {
      const copy = structuredClone(young);
      Football.develop(copy, Football.rngFor(1, "grow"), { ...base, training });
      return copy;
    };
    const attack = grow({ focus: "attack", intensity: 1 });
    const defence = grow({ focus: "defence", intensity: 1 });
    expect(attack.attrs.shooting - defence.attrs.shooting).toBeGreaterThan(0);
    expect(defence.attrs.tackling - attack.attrs.tackling).toBeGreaterThan(0);
  });
});
