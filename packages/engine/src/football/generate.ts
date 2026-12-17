// A new world from one seed: 92 fictional clubs in four tiers, their
// players, managers and grounds, and the first season's fixtures.
import { CLUB_SUFFIXES, COLOURS, GROUND_PATTERNS, NATIONALITIES, REAL_TOWNS, TOWN_ROOTS, TOWN_STEMS } from "./data.js";
import { POSITION_WEIGHTS, playerLevel, weightedRating } from "./ratings.js";
import { Rng, rngFor } from "./rng.js";
import { scheduleSeason } from "./calendar.js";
import { drawCups } from "./cups.js";
import { styleTactics, setBudgets } from "./ai.js";
import { expectedIncome, weeklyWages } from "./finance.js";
import {
  ATTRIBUTES, FORMATIONS, FOOTBALL_RULES,
  type Attribute, type Attributes, type Club, type Familiarity, type Foot, type Ground, type Manager,
  type Personality, type Player, type Position, type Stand, type StandSize, type Style, type World
} from "./types.js";

export const TIER_SIZES: Record<1 | 2 | 3 | 4, number> = { 1: 20, 2: 24, 3: 24, 4: 24 };

/** The average level of a club's squad by tier; the spread inside a tier
 *  (CLUB_SPREAD) makes the tiers overlap. */
export const TIER_LEVEL: Record<1 | 2 | 3 | 4, number> = { 1: 13.6, 2: 12.0, 3: 10.6, 4: 9.3 };
const CLUB_SPREAD = 0.75;
const TIER_REPUTATION: Record<1 | 2 | 3 | 4, number> = { 1: 75, 2: 55, 3: 40, 4: 28 };
const TIER_CASH: Record<1 | 2 | 3 | 4, number> = { 1: 12_000_000, 2: 2_500_000, 3: 700_000, 4: 250_000 };

/** A squad of 25: who plays where. */
const SQUAD_SHAPE: readonly Position[] = [
  "GK", "GK", "GK",
  "CB", "CB", "CB", "CB", "FB", "FB", "FB", "FB",
  "DM", "DM", "CM", "CM", "CM", "WM", "WM", "AM",
  "W", "W", "ST", "ST", "ST", "ST"
];

/** Positions a player of one position can usually also play. */
const RELATED: Record<Position, Position[]> = {
  GK: [],
  CB: ["DM", "FB"],
  FB: ["WM", "CB"],
  DM: ["CM", "CB"],
  CM: ["DM", "AM"],
  WM: ["W", "FB"],
  AM: ["CM", "W"],
  W: ["WM", "AM", "ST"],
  ST: ["W", "AM"]
};

export const STAND_CAPACITY = [0, 1800, 3500, 9000, 17000];

export function pickNationality(rng: Rng): string {
  const codes = Object.keys(NATIONALITIES);
  return codes[rng.weighted(codes.map((code) => NATIONALITIES[code].weight))];
}

export function personName(rng: Rng, nationality: string) {
  // An imported nationality has no names of its own: English ones stand in.
  const pool = (NATIONALITIES[nationality] ?? NATIONALITIES.ENG).names;
  return { first: rng.pick(pool.first), last: rng.pick(pool.last) };
}

const clamp = (value: number, min = 1, max = 20) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Attributes for a position at a level: the attributes that matter there sit
 *  above the level, the rest below, then everything shifts so the position
 *  rating is the level. */
export function attributesFor(rng: Rng, position: Position, level: number): Attributes {
  const weights = POSITION_WEIGHTS[position];
  const attrs = {} as Attributes;
  for (const key of ATTRIBUTES) {
    const weight = weights[key] ?? 0;
    attrs[key] = level + (weight ? 0.4 * weight : -2.5) + rng.normal() * 1.4;
  }
  if (position === "GK") {
    for (const key of ["dribbling", "shooting", "crossing", "tackling", "heading"] as Attribute[]) attrs[key] -= 4;
  } else {
    attrs.goalkeeping = 1 + rng.next() * 3;
  }
  for (let pass = 0; pass < 3; pass++) {
    const shift = level - weightedRating(attrs, position);
    for (const key of ATTRIBUTES) if (key !== "goalkeeping" || position === "GK") attrs[key] = clamp(attrs[key] + shift);
  }
  for (const key of ATTRIBUTES) attrs[key] = round1(clamp(attrs[key]));
  return attrs;
}

/** What a player of a level earns a week: steep, because a Premier Division
 *  squad costs about forty times a Third Division one. */
/** How good the world's footballers are: the mean level of every club's best
 *  fourteen (the youngsters coming through don't pull it down). */
export function meanLevel(world: World): number {
  const byClub = new Map<number, number[]>();
  for (const key in world.players) {
    const player = world.players[key];
    if (player.club === null) continue;
    const list = byClub.get(player.club) ?? [];
    list.push(playerLevel(player));
    byClub.set(player.club, list);
  }
  let sum = 0;
  let count = 0;
  for (const list of byClub.values()) {
    for (const level of list.sort((a, b) => b - a).slice(0, 14)) {
      sum += level;
      count++;
    }
  }
  return count ? sum / count : 0;
}

export function wageFor(level: number, age: number, shift = 0): number {
  const base = 480 * Math.exp(0.74 * (level - shift - 9.3));
  const ageFactor = age < 21 ? 0.55 : age > 32 ? 0.8 : 1;
  return Math.max(100, Math.round((base * ageFactor) / 10) * 10);
}

/** What a player is worth on the market. */
export function valueFor(level: number, potential: number, age: number, shift = 0): number {
  const effective = Math.max(level, level + (potential - level) * (age < 24 ? 0.5 : 0));
  const ageFactor = age <= 23 ? 1.3 : age <= 28 ? 1 : age <= 31 ? 0.6 : 0.25;
  return Math.max(0, Math.round((wageFor(effective, 25, shift) * 52 * 2.2 * ageFactor) / 1000) * 1000);
}

export function makePlayer(rng: Rng, id: number, season: number, position: Position, level: number, age: number, club: number | null): Player {
  const nationality = pickNationality(rng);
  const { first, last } = personName(rng, nationality);
  const positions: Partial<Record<Position, Familiarity>> = { [position]: 2 };
  for (const other of RELATED[position]) if (rng.chance(0.45)) positions[other] = rng.chance(0.25) ? 2 : 1;
  const footRoll = rng.next();
  const foot: Foot = footRoll < 0.68 ? "R" : footRoll < 0.92 ? "L" : "B";
  const attrs = attributesFor(rng, position, level);
  const growth = age < 24 ? (24 - age) * (0.15 + rng.next() * 0.45) : 0;
  const potential = round1(clamp(level + growth));
  return {
    id, first, last, nationality, age, foot, positions, attrs, potential,
    fitness: 100, morale: 50, injury: 0, suspension: 0, yellows: 0,
    club,
    contract: { wage: wageFor(level, age), until: season + rng.int(0, 3) },
    stats: { apps: 0, goals: 0, assists: 0, ratingSum: 0 }
  };
}

export function ageForSquad(rng: Rng): number {
  // 17–35, most in their mid-twenties.
  return clamp(Math.round(25 + rng.normal() * 3.6), 17, 35);
}

function townName(rng: Rng, taken: Set<string>) {
  for (;;) {
    const stem = rng.pick(TOWN_STEMS);
    const root = rng.pick(TOWN_ROOTS);
    const en = stem[0] + root[0];
    if (REAL_TOWNS.has(en.toLowerCase()) || taken.has(en)) continue;
    taken.add(en);
    return { en, ru: stem[1] + root[1], stem };
  }
}

function makeGround(rng: Rng, town: { en: string; ru: string; stem: [string, string] }, reputation: number): Ground {
  const [patternEn, patternRu] = rng.pick(GROUND_PATTERNS);
  const fill = (pattern: string, lang: 0 | 1) =>
    pattern.replace("{town}", lang === 0 ? town.en : town.ru).replace("{stem}", town.stem[lang]);
  const average = reputation / 22;
  const stand = (bias: number): Stand => {
    const size = clamp(Math.round(average + bias + rng.normal() * 0.5), 0, 4) as StandSize;
    return { size, roof: size >= 2 || rng.chance(0.3) };
  };
  const main = stand(0.6);
  if (main.size < 2) main.size = 2;
  return {
    name: { en: fill(patternEn, 0), ru: fill(patternRu, 1) },
    stands: [main, stand(0.1), stand(-0.4), stand(-0.4)],
    floodlights: reputation > 20 || rng.chance(0.7)
  };
}

export function groundCapacity(ground: Ground): number {
  return ground.stands.reduce((sum, stand, side) => sum + STAND_CAPACITY[stand.size] * (side < 2 ? 1 : 0.7), 0);
}

export function makeManager(rng: Rng, id: number, club: number | null, level: number): Manager {
  const nationality = rng.chance(0.75) ? "ENG" : pickNationality(rng);
  const { first, last } = personName(rng, nationality);
  const styles: Style[] = ["possession", "direct", "counter", "defensive"];
  const personalities: Personality[] = ["thrifty", "ambitious", "youth"];
  return {
    id, first, last, nationality,
    age: rng.int(36, 64),
    formation: rng.pick(FORMATIONS),
    style: rng.pick(styles),
    tactical: Math.round(clamp(level - 1 + rng.normal() * 2.5, 4, 20)),
    personality: rng.pick(personalities),
    club
  };
}

export function createWorld(seed: number): World {
  const rng = rngFor(seed, "world");
  const world: World = {
    rules: FOOTBALL_RULES,
    seed,
    season: 1,
    phase: "season",
    date: 0,
    userClub: null,
    clubs: [],
    players: {},
    managers: {},
    fixtures: [],
    history: [],
    news: [],
    nextId: { player: 1, manager: 1, fixture: 1 }
  };

  const towns = new Set<string>();
  const shorts = new Set<string>();
  let clubId = 1;
  for (const tier of [1, 2, 3, 4] as const) {
    for (let i = 0; i < TIER_SIZES[tier]; i++) {
      const id = clubId++;
      const level = TIER_LEVEL[tier] + rng.normal() * CLUB_SPREAD;
      const reputation = Math.round(clamp(TIER_REPUTATION[tier] + (level - TIER_LEVEL[tier]) * 6 + rng.normal() * 4, 5, 99));
      const town = townName(rng, towns);
      const [suffixEn, suffixRu] = rng.pick(CLUB_SUFFIXES);
      const name = suffixEn === "FC"
        ? { en: `${town.en} FC`, ru: `${suffixRu} ${town.ru}` }
        : { en: `${town.en} ${suffixEn}`, ru: `${town.ru} ${suffixRu}` };
      let short = town.en.slice(0, 3).toUpperCase();
      for (let n = 3; shorts.has(short) && n < town.en.length; n++) short = (town.en.slice(0, 2) + town.en[n]).toUpperCase();
      shorts.add(short);
      const primary = rng.pick(COLOURS);
      let secondary = rng.pick(COLOURS);
      while (secondary === primary) secondary = rng.pick(COLOURS);
      const manager = makeManager(rng, world.nextId.manager++, id, level);
      world.managers[manager.id] = manager;
      const club: Club = {
        id, name, short,
        crest: { shape: rng.int(0, 3), primary, secondary, emblem: rng.int(0, 11), pattern: rng.int(0, 3) },
        ground: makeGround(rng, town, reputation),
        tier,
        reputation,
        manager: manager.id,
        personality: manager.personality,
        tactics: styleTactics(manager.formation, manager.style),
        cash: Math.round(TIER_CASH[tier] * (0.6 + rng.next() * 0.8)),
        boardLoan: 0,
        transferBan: false,
        wageBudget: 0,
        transferBudget: 0
      };
      world.clubs.push(club);
      for (const position of SQUAD_SHAPE) {
        const age = ageForSquad(rng);
        // Younger players sit below the club's level, prime ones at or above it.
        const ageShift = age < 21 ? -1.8 : age < 24 ? -0.6 : age > 31 ? -0.3 : 0.4;
        const playerLevel = clamp(level + ageShift + rng.normal() * 1.1, 3, 19);
        const player = makePlayer(rng, world.nextId.player++, world.season, position, playerLevel, age, id);
        world.players[player.id] = player;
      }
    }
  }
  // Free agents: a pool of 60 the clubs can sign from at any time.
  for (let i = 0; i < 60; i++) {
    const position = rng.pick(SQUAD_SHAPE);
    const age = ageForSquad(rng);
    const player = makePlayer(rng, world.nextId.player++, world.season, position, clamp(8 + rng.normal() * 1.5, 3, 14), age, null);
    world.players[player.id] = player;
  }
  // Free managers, for clubs that sack theirs.
  for (let i = 0; i < 12; i++) {
    const manager = makeManager(rng, world.nextId.manager++, null, 9 + rng.next() * 4);
    world.managers[manager.id] = manager;
  }
  fitWages(world, world.clubs);
  world.levelBase = meanLevel(world);
  world.levelShift = 0;
  scheduleSeason(world);
  drawCups(world);
  return world;
}

/** Wages priced by level alone come out above what a club's income can carry:
 *  each club starts with its bill at what its board allows, and its budgets set. */
export function fitWages(world: World, clubs: Club[]): void {
  for (const club of clubs) {
    const allowed = (expectedIncome(world, club) * 0.8) / 52;
    const bill = weeklyWages(world, club.id);
    if (bill <= allowed) continue;
    const scale = allowed / bill;
    for (const key in world.players) {
      const player = world.players[key];
      if (player.club === club.id) player.contract.wage = Math.max(100, Math.round((player.contract.wage * scale) / 10) * 10);
    }
  }
  for (const club of clubs) setBudgets(world, club);
}

export { SQUAD_SHAPE };
