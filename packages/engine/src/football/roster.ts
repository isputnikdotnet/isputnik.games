// Roster import (docs/football-plan.md › Roster import): a member's own clubs
// and players, as a JSON file, laid over a newly generated world. The file is
// only ever read as data: checked field by field here, in the browser before it
// is sent and on the server again, and never run.
//
// Version 1: clubs (name, short name, ground, colours, division) and squads
// (names, positions, ages, levels). Version 2 adds the file's name and season,
// a club's reputation, money, stadium size and manager, and a player's
// attributes, potential, other positions, foot, shirt number and contract.
// Pictures — a player's photo, a club's crest (its logo), its stadium's image —
// name picture files: the pictures themselves are uploaded with the roster
// (the server keeps them), never fetched from anywhere. Market values are
// accepted and not used.

import { ageForSquad, attributesFor, fitWages, makePlayer, meanLevel, STAND_CAPACITY, TIER_LEVEL, TIER_SIZES } from "./generate.js";
import { styleTactics, setBudgets } from "./ai.js";
import { NATIONS } from "./data.js";

const KNOWN_NATIONS = new Set(NATIONS);
import { playerLevel, weightedRating } from "./ratings.js";
import { rngFor } from "./rng.js";
import { ATTRIBUTES, FORMATIONS, POSITIONS, type Attribute, type Club, type Foot, type Formation, type Ground, type Position, type StandSize, type World } from "./types.js";

export const ROSTER_FORMAT = "football-dynasty-roster";
/** The newest version; every older one is still read. */
export const ROSTER_VERSION = 2;
/** Players a club's squad must have when the file gives one. */
export const ROSTER_SQUAD = { min: 18, max: 40, goalkeepers: 2 } as const;
/** The biggest ground the game can build: four stands at their largest. */
export const ROSTER_CAPACITY_MAX = Math.round(STAND_CAPACITY[4] * 2 + STAND_CAPACITY[4] * 0.7 * 2);

/** A name in both languages; a plain string serves both. */
export type RosterName = string | { en: string; ru?: string };

export interface RosterPlayer {
  /** The file's own id, for messages. */
  id?: string;
  first?: string;
  last: string;
  position: Position;
  /** Other positions he can play. */
  secondaryPositions?: Position[];
  /** 16–40; generated when missing. */
  age?: number;
  /** 1–20, how good he is now; the club's level when missing. With
   *  attributes, it is only used for the ones left out. */
  level?: number;
  /** 1–20, how good he can become; never below his level. */
  potential?: number;
  /** FIFA's three-letter code (ENG, SCO, EGY, …; data.ts › NATIONS); generated when missing. */
  nationality?: string;
  preferredFoot?: "right" | "left" | "both";
  /** 1–99, unique in the club. */
  number?: number;
  /** Any of the game's attributes, 1–20; the rest are generated to fit. */
  attributes?: Partial<Record<Attribute, number>>;
  contract?: {
    weeklyWage?: number;
    /** YYYY-MM-DD; needs the file's season. */
    expires?: string;
  };
  /** His picture's file name ("239837.png"); a path or address counts by its
   *  last part. The picture comes with the roster, picked beside the file. */
  photo?: string;
  /** Accepted, not used: the game works values out. */
  marketValue?: number;
}

export interface RosterClub {
  /** The file's own id, for messages. */
  id?: string;
  name: RosterName;
  /** 2–4 capital letters or digits; made from the name when missing. */
  short?: string;
  ground?: RosterName;
  /** Two colours, #rrggbb. */
  colours?: [string, string];
  /** 1 (the top) to 4; clubs without one fill the divisions from the top. */
  tier?: 1 | 2 | 3 | 4;
  /** 1–100; the division's usual when missing. */
  reputation?: number;
  /** capacity sizes the ground; image is the file name of a photo of it. */
  stadium?: { capacity?: number; image?: string };
  finances?: { balance?: number; transferBudget?: number; weeklyWageBudget?: number };
  coach?: { first?: string; last: string; nationality?: string; level?: number; formation?: Formation };
  /** The club's logo picture's file name, worn in place of the drawn crest. */
  crest?: string;
  /** The squad; generated players stay when missing. */
  players?: RosterPlayer[];
}

export interface Roster {
  format: typeof ROSTER_FORMAT;
  version: 1 | 2;
  /** The file's name, shown on the world. */
  name?: string;
  /** "2025/26": the season the world starts in, for contract dates. */
  season?: string;
  /** Only "GBP". */
  currency?: string;
  /** Only 20. */
  attributeScale?: number;
  clubs: RosterClub[];
}

/** One thing wrong with a file: where (as a path), and a message key with its values. */
export interface RosterProblem {
  path: string;
  problem:
    | "format" | "version" | "type" | "missing" | "text" | "short" | "colour" | "tier" | "number" | "position" | "nationality"
    | "squad" | "goalkeepers" | "tooMany" | "tierFull" | "duplicate"
    | "currency" | "scale" | "season" | "date" | "needsSeason" | "expired" | "attribute" | "foot" | "formation" | "potential" | "shirt";
  /** A limit the message names (a count or a range). */
  limit?: string;
}

const TEXT_MAX = 40;
const ID_MAX = 80;
const PROBLEMS_MAX = 50;
const MONEY_MAX = 10_000_000_000;
const SEASON = /^(\d{4})\/(\d{2})$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const FEET: Record<string, Foot> = { right: "R", left: "L", both: "B" };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Printable text without control characters, 1–max long once trimmed. */
function goodText(value: unknown, max = TEXT_MAX): value is string {
  if (typeof value !== "string") return false;
  const text = value.trim();
  // eslint-disable-next-line no-control-regex
  return text.length >= 1 && text.length <= max && !/[\u0000-\u001f\u007f-\u009f]/.test(text);
}

/** The first year of a "2025/26" season, or null. */
function seasonStart(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = SEASON.exec(value);
  if (!match) return null;
  const start = Number(match[1]);
  return (start + 1) % 100 === Number(match[2]) ? start : null;
}

/** The last season (1 = the world's first) a contract ending on a date covers. */
function contractUntil(start: number, expires: string): number {
  const [, year, month] = DATE.exec(expires)!.map(Number);
  // A season ends in the summer: a contract to the end of June covers the season ending then.
  const endYear = month >= 6 ? year : year - 1;
  return endYear - start;
}

function goodDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Checks a parsed file. No problems means it is a Roster. */
export function checkRoster(input: unknown): RosterProblem[] {
  const problems: RosterProblem[] = [];
  const add = (path: string, problem: RosterProblem["problem"], limit?: string) => {
    problems.push(limit === undefined ? { path, problem } : { path, problem, limit });
  };
  const name = (value: unknown, path: string) => {
    if (typeof value === "string") {
      if (!goodText(value)) add(path, "text", `1–${TEXT_MAX}`);
      return;
    }
    if (!isObject(value)) {
      add(path, value === undefined ? "missing" : "type");
      return;
    }
    if (!goodText(value.en)) add(`${path}.en`, "text", `1–${TEXT_MAX}`);
    if (value.ru !== undefined && !goodText(value.ru)) add(`${path}.ru`, "text", `1–${TEXT_MAX}`);
  };
  const num = (value: unknown, path: string, min: number, max: number, whole = false) => {
    if (value === undefined) return;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (whole && !Number.isInteger(value))) add(path, "number", `${min}–${max}`);
  };
  const text = (value: unknown, path: string, max = TEXT_MAX) => {
    if (value !== undefined && !goodText(value, max)) add(path, "text", `1–${max}`);
  };
  const nationality = (value: unknown, path: string) => {
    if (value !== undefined && (typeof value !== "string" || !KNOWN_NATIONS.has(value))) add(path, "nationality", "ENG, SCO, WAL, NIR, IRL, FRA, BRA… (FIFA's three-letter codes)");
  };

  if (!isObject(input) || input.format !== ROSTER_FORMAT) return [{ path: "format", problem: "format" }];
  if (input.version !== 1 && input.version !== 2) return [{ path: "version", problem: "version", limit: "1, 2" }];
  text(input.name, "name", ID_MAX);
  if (input.season !== undefined && seasonStart(input.season) === null) add("season", "season");
  if (input.currency !== undefined && input.currency !== "GBP") add("currency", "currency");
  if (input.attributeScale !== undefined && input.attributeScale !== 20) add("attributeScale", "scale");
  const start = seasonStart(input.season);
  if (!Array.isArray(input.clubs) || input.clubs.length === 0) return [...problems, { path: "clubs", problem: input.clubs === undefined ? "missing" : "type" }];
  const total = Object.values(TIER_SIZES).reduce((a, b) => a + b, 0);
  if (input.clubs.length > total) return [...problems, { path: "clubs", problem: "tooMany", limit: String(total) }];
  const perTier: Record<number, number> = {};
  const names = new Set<string>();
  const clubIds = new Set<string>();
  const playerIds = new Set<string>();
  input.clubs.forEach((club: unknown, index: number) => {
    if (problems.length > PROBLEMS_MAX) return;
    const at = `clubs[${index}]`;
    if (!isObject(club)) {
      add(at, "type");
      return;
    }
    if (club.id !== undefined) {
      if (!goodText(club.id, ID_MAX)) add(`${at}.id`, "text", `1–${ID_MAX}`);
      else if (clubIds.has(club.id)) add(`${at}.id`, "duplicate");
      else clubIds.add(club.id);
    }
    name(club.name, `${at}.name`);
    const en = typeof club.name === "string" ? club.name.trim() : isObject(club.name) && typeof club.name.en === "string" ? club.name.en.trim() : "";
    if (en && names.has(en.toLowerCase())) add(`${at}.name`, "duplicate");
    names.add(en.toLowerCase());
    if (club.short !== undefined && (typeof club.short !== "string" || !/^[A-Z0-9]{2,4}$/.test(club.short))) add(`${at}.short`, "short");
    if (club.ground !== undefined) name(club.ground, `${at}.ground`);
    if (club.colours !== undefined) {
      const colours = club.colours;
      if (!Array.isArray(colours) || colours.length !== 2 || !colours.every((c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c))) add(`${at}.colours`, "colour");
    }
    if (club.tier !== undefined) {
      if (club.tier !== 1 && club.tier !== 2 && club.tier !== 3 && club.tier !== 4) add(`${at}.tier`, "tier");
      else {
        perTier[club.tier] = (perTier[club.tier] ?? 0) + 1;
        if (perTier[club.tier] === TIER_SIZES[club.tier] + 1) add(`${at}.tier`, "tierFull", String(TIER_SIZES[club.tier]));
      }
    }
    num(club.reputation, `${at}.reputation`, 1, 100);
    text(club.crest, `${at}.crest`, 300);
    if (club.stadium !== undefined) {
      if (!isObject(club.stadium)) add(`${at}.stadium`, "type");
      else {
        num(club.stadium.capacity, `${at}.stadium.capacity`, 1000, ROSTER_CAPACITY_MAX, true);
        text(club.stadium.image, `${at}.stadium.image`, 300);
      }
    }
    if (club.finances !== undefined) {
      if (!isObject(club.finances)) add(`${at}.finances`, "type");
      else {
        num(club.finances.balance, `${at}.finances.balance`, -MONEY_MAX, MONEY_MAX);
        num(club.finances.transferBudget, `${at}.finances.transferBudget`, 0, MONEY_MAX);
        num(club.finances.weeklyWageBudget, `${at}.finances.weeklyWageBudget`, 0, MONEY_MAX / 52);
      }
    }
    if (club.coach !== undefined) {
      const coach = club.coach;
      if (!isObject(coach)) add(`${at}.coach`, "type");
      else {
        if (!goodText(coach.last)) add(`${at}.coach.last`, coach.last === undefined ? "missing" : "text", `1–${TEXT_MAX}`);
        text(coach.first, `${at}.coach.first`);
        nationality(coach.nationality, `${at}.coach.nationality`);
        num(coach.level, `${at}.coach.level`, 1, 20);
        if (coach.formation !== undefined && !(FORMATIONS as readonly unknown[]).includes(coach.formation)) add(`${at}.coach.formation`, "formation", FORMATIONS.join(", "));
      }
    }
    if (club.players === undefined) return;
    if (!Array.isArray(club.players)) {
      add(`${at}.players`, "type");
      return;
    }
    if (club.players.length < ROSTER_SQUAD.min || club.players.length > ROSTER_SQUAD.max) add(`${at}.players`, "squad", `${ROSTER_SQUAD.min}–${ROSTER_SQUAD.max}`);
    let keepers = 0;
    const shirts = new Set<number>();
    club.players.forEach((player: unknown, n: number) => {
      if (problems.length > PROBLEMS_MAX) return;
      const p = `${at}.players[${n}]`;
      if (!isObject(player)) {
        add(p, "type");
        return;
      }
      if (player.id !== undefined) {
        if (!goodText(player.id, ID_MAX)) add(`${p}.id`, "text", `1–${ID_MAX}`);
        else if (playerIds.has(player.id)) add(`${p}.id`, "duplicate");
        else playerIds.add(player.id);
      }
      if (!goodText(player.last)) add(`${p}.last`, player.last === undefined ? "missing" : "text", `1–${TEXT_MAX}`);
      text(player.first, `${p}.first`);
      if (!(POSITIONS as readonly unknown[]).includes(player.position)) add(`${p}.position`, "position", POSITIONS.join(", "));
      if (player.position === "GK") keepers++;
      if (player.secondaryPositions !== undefined) {
        const others = player.secondaryPositions;
        if (!Array.isArray(others) || others.length > POSITIONS.length || !others.every((o) => (POSITIONS as readonly unknown[]).includes(o))) {
          add(`${p}.secondaryPositions`, "position", POSITIONS.join(", "));
        }
      }
      num(player.age, `${p}.age`, 16, 40);
      num(player.level, `${p}.level`, 1, 20);
      num(player.potential, `${p}.potential`, 1, 20);
      if (typeof player.potential === "number" && typeof player.level === "number" && player.potential < player.level) add(`${p}.potential`, "potential");
      nationality(player.nationality, `${p}.nationality`);
      if (player.preferredFoot !== undefined && (typeof player.preferredFoot !== "string" || !FEET[player.preferredFoot])) add(`${p}.preferredFoot`, "foot");
      if (player.number !== undefined) {
        num(player.number, `${p}.number`, 1, 99, true);
        if (typeof player.number === "number" && shirts.has(player.number)) add(`${p}.number`, "shirt");
        if (typeof player.number === "number") shirts.add(player.number);
      }
      text(player.photo, `${p}.photo`, 300);
      num(player.marketValue, `${p}.marketValue`, 0, MONEY_MAX);
      if (player.attributes !== undefined) {
        if (!isObject(player.attributes)) add(`${p}.attributes`, "type");
        else {
          for (const [key, value] of Object.entries(player.attributes)) {
            if (!(ATTRIBUTES as readonly string[]).includes(key)) add(`${p}.attributes.${key}`, "attribute", ATTRIBUTES.join(", "));
            else num(value, `${p}.attributes.${key}`, 1, 20);
          }
        }
      }
      if (player.contract !== undefined) {
        const contract = player.contract;
        if (!isObject(contract)) add(`${p}.contract`, "type");
        else {
          num(contract.weeklyWage, `${p}.contract.weeklyWage`, 0, 10_000_000);
          if (contract.expires !== undefined) {
            if (!goodDate(contract.expires)) add(`${p}.contract.expires`, "date");
            else if (start === null) add(`${p}.contract.expires`, "needsSeason");
            else if (contractUntil(start, contract.expires) < 1) add(`${p}.contract.expires`, "expired");
          }
        }
      }
    });
    if (keepers < ROSTER_SQUAD.goalkeepers) add(`${at}.players`, "goalkeepers", String(ROSTER_SQUAD.goalkeepers));
  });
  return problems.slice(0, PROBLEMS_MAX);
}

const nameOf = (value: RosterName): { en: string; ru: string } =>
  typeof value === "string" ? { en: value.trim(), ru: value.trim() } : { en: value.en.trim(), ru: (value.ru ?? value.en).trim() };

/** A short name from the club's: its first letters, unused by any other club. */
function shortFor(name: string, taken: Set<string>): string {
  const letters = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const base = letters.length >= 3 ? letters : (letters + "XXX").slice(0, 3);
  let short = base.slice(0, 3);
  for (let n = 3; taken.has(short) && n < base.length; n++) short = base.slice(0, 2) + base[n];
  for (let n = 2; taken.has(short); n++) short = base.slice(0, 2) + n;
  return short;
}

/** Four stands as near a capacity as the game's sizes allow, the main stand
 *  the biggest, the ends no bigger than the sides. */
export function standsFor(capacity: number): Ground["stands"] {
  let best: StandSize[] = [2, 2, 1, 1];
  let gap = Infinity;
  const sizes = [0, 1, 2, 3, 4] as StandSize[];
  for (const main of sizes.slice(2)) for (const opposite of sizes) for (const end of sizes) {
    if (opposite > main || end > opposite) continue;
    const total = STAND_CAPACITY[main] + STAND_CAPACITY[opposite] + STAND_CAPACITY[end] * 0.7 * 2;
    const miss = Math.abs(total - capacity);
    if (miss < gap) {
      gap = miss;
      best = [main, opposite, end, end];
    }
  }
  return best.map((size) => ({ size, roof: size >= 2 })) as Ground["stands"];
}

/** Which generated club each of the file's clubs replaces: those with a
 *  division first, in their division's order of reputation; the rest fill
 *  what is left from the top. */
function places(world: World, roster: Roster): Club[] {
  const free: Record<number, Club[]> = {};
  for (const tier of [1, 2, 3, 4]) free[tier] = world.clubs.filter((c) => c.tier === tier).sort((a, b) => b.reputation - a.reputation || a.id - b.id);
  const chosen: (Club | null)[] = roster.clubs.map((club) => (club.tier ? free[club.tier].shift()! : null));
  return chosen.map((club) => {
    if (club) return club;
    const tier = [1, 2, 3, 4].find((t) => free[t].length > 0)!;
    return free[tier].shift()!;
  });
}

/** Lays a checked roster over a world made a moment ago (season 1, before
 *  any match and before the member chooses a club). */
export function applyRoster(world: World, roster: Roster): void {
  if (world.season !== 1 || world.date !== 0 || world.userClub !== null || world.fixtures.some((f) => f.score)) {
    throw new Error("A roster is laid over a new world only");
  }
  const rng = rngFor(world.seed, "roster");
  const start = seasonStart(roster.season);
  const targets = places(world, roster);
  const changed = new Set(targets.map((c) => c.id));
  const shorts = new Set(world.clubs.filter((c) => !changed.has(c.id)).map((c) => c.short));
  const fitted: Club[] = [];
  const budgeted: Club[] = [];
  roster.clubs.forEach((entry, index) => {
    const club = targets[index];
    club.name = nameOf(entry.name);
    club.short = entry.short && !shorts.has(entry.short) ? entry.short : shortFor(club.name.en, shorts);
    shorts.add(club.short);
    club.ground = {
      ...club.ground,
      name: entry.ground ? nameOf(entry.ground) : { en: `${club.name.en} Stadium`, ru: `Стадион «${club.name.ru}»` }
    };
    if (entry.stadium?.capacity) {
      club.ground.stands = standsFor(entry.stadium.capacity);
      club.ground.floodlights = club.ground.floodlights || entry.stadium.capacity >= 5000;
    }
    if (entry.colours) club.crest = { ...club.crest, primary: entry.colours[0].toLowerCase(), secondary: entry.colours[1].toLowerCase() };
    const logo = entry.crest === undefined ? null : photoName(entry.crest);
    if (logo) club.crest = { ...club.crest, logo };
    const groundPhoto = entry.stadium?.image === undefined ? null : photoName(entry.stadium.image);
    if (groundPhoto) club.ground.photo = groundPhoto;
    if (entry.reputation !== undefined) club.reputation = Math.round(entry.reputation);
    if (entry.finances?.balance !== undefined) club.cash = Math.round(entry.finances.balance);
    if (entry.coach) {
      const manager = world.managers[club.manager];
      if (manager) {
        manager.last = entry.coach.last.trim();
        manager.first = entry.coach.first?.trim() ?? "";
        if (entry.coach.nationality) manager.nationality = entry.coach.nationality;
        if (entry.coach.level !== undefined) manager.tactical = Math.round(entry.coach.level);
        if (entry.coach.formation) manager.formation = entry.coach.formation;
        club.tactics = styleTactics(manager.formation, manager.style);
      }
    }
    let ownWages = false;
    if (entry.players) {
      // The new squad, at the level the club's generated one had.
      const old = Object.values(world.players).filter((p) => p.club === club.id);
      const level = old.length ? old.map(playerLevel).reduce((a, b) => a + b, 0) / old.length : TIER_LEVEL[club.tier];
      for (const player of old) delete world.players[player.id];
      for (const given of entry.players) {
        const age = given.age !== undefined ? Math.round(given.age) : ageForSquad(rng);
        const shift = age < 21 ? -1.8 : age < 24 ? -0.6 : age > 31 ? -0.3 : 0.4;
        const wanted = given.level ?? Math.min(19, Math.max(3, level + shift + rng.normal() * 1.1));
        const player = makePlayer(rng, world.nextId.player++, world.season, given.position, wanted, age, club.id);
        player.last = given.last.trim();
        player.first = given.first?.trim() ?? "";
        if (given.nationality) player.nationality = given.nationality;
        if (given.preferredFoot) player.foot = FEET[given.preferredFoot];
        if (given.secondaryPositions) {
          player.positions = { [given.position]: 2 };
          for (const other of given.secondaryPositions) if (other !== given.position) player.positions[other] = 1;
        }
        if (given.number !== undefined) player.number = given.number;
        const photo = given.photo === undefined ? null : photoName(given.photo);
        if (photo) player.photo = photo;
        const attrs = given.attributes;
        if (attrs && Object.keys(attrs).length) {
          // The ones given as given; the rest generated at the level they make together.
          for (const key of ATTRIBUTES) if (attrs[key] !== undefined) player.attrs[key] = attrs[key]!;
          if (given.level === undefined) {
            const fill = attributesFor(rng, given.position, weightedRating(player.attrs, given.position));
            for (const key of ATTRIBUTES) if (attrs[key] === undefined) player.attrs[key] = fill[key];
          }
        }
        player.potential = Math.max(playerLevel(player), given.potential ?? player.potential);
        if (given.contract?.weeklyWage !== undefined) {
          player.contract.wage = Math.round(given.contract.weeklyWage);
          ownWages = true;
        }
        if (given.contract?.expires && start !== null) player.contract.until = world.season - 1 + contractUntil(start, given.contract.expires);
        world.players[player.id] = player;
      }
    }
    // Wages the file gives are kept; generated ones are fitted to the income.
    if (entry.players && !ownWages) fitted.push(club);
    else budgeted.push(club);
  });
  fitWages(world, fitted);
  for (const club of budgeted) setBudgets(world, club);
  // The file's own budgets for the first season, over the board's.
  roster.clubs.forEach((entry, index) => {
    const club = targets[index];
    if (entry.finances?.transferBudget !== undefined) club.transferBudget = Math.round(entry.finances.transferBudget);
    if (entry.finances?.weeklyWageBudget !== undefined) club.wageBudget = Math.round(entry.finances.weeklyWageBudget);
  });
  world.levelBase = meanLevel(world);
  if (roster.name || roster.season) world.roster = { ...(roster.name ? { name: roster.name.trim() } : {}), ...(roster.season ? { season: roster.season } : {}) };
}

/** A photo's name as rosters and uploads are matched on: the last part of a
 *  path or address, without a query, in lower case. Null when nothing is left. */
export function photoName(value: string): string | null {
  const last = value.split(/[?#]/)[0].split(/[\\/]/).pop()?.trim().toLowerCase() ?? "";
  return last && last.length <= 120 ? last : null;
}
