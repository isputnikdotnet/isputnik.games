// Roster import (docs/football-plan.md › Roster import): a member's own clubs
// and players, as a JSON file, laid over a newly generated world. The file is
// only ever read as data: checked field by field here, in the browser before it
// is sent and on the server again, and never run.

import { ageForSquad, fitWages, makePlayer, meanLevel, TIER_LEVEL, TIER_SIZES } from "./generate.js";
import { NATIONALITIES } from "./data.js";
import { playerLevel } from "./ratings.js";
import { rngFor } from "./rng.js";
import { POSITIONS, type Club, type Position, type World } from "./types.js";

export const ROSTER_FORMAT = "football-dynasty-roster";
export const ROSTER_VERSION = 1;
/** Players a club's squad must have when the file gives one. */
export const ROSTER_SQUAD = { min: 18, max: 40, goalkeepers: 2 } as const;

/** A name in both languages; a plain string serves both. */
export type RosterName = string | { en: string; ru?: string };

export interface RosterPlayer {
  first?: string;
  last: string;
  position: Position;
  /** 16–40; generated when missing. */
  age?: number;
  /** 1–20, how good he is now; the club's level when missing. */
  level?: number;
  /** A nationality code the game knows (ENG, SCO, …); generated when missing. */
  nationality?: string;
}

export interface RosterClub {
  name: RosterName;
  /** 2–4 capital letters or digits; made from the name when missing. */
  short?: string;
  ground?: RosterName;
  /** Two colours, #rrggbb. */
  colours?: [string, string];
  /** 1 (the top) to 4; clubs without one fill the divisions from the top. */
  tier?: 1 | 2 | 3 | 4;
  /** The squad; generated players stay when missing. */
  players?: RosterPlayer[];
}

export interface Roster {
  format: typeof ROSTER_FORMAT;
  version: typeof ROSTER_VERSION;
  clubs: RosterClub[];
}

/** One thing wrong with a file: where (as a path), and a message key with its values. */
export interface RosterProblem {
  path: string;
  problem: "format" | "version" | "type" | "missing" | "text" | "short" | "colour" | "tier" | "number" | "position" | "nationality" | "squad" | "goalkeepers" | "tooMany" | "tierFull" | "duplicate";
  /** A limit the message names (a count or a range). */
  limit?: string;
}

const TEXT_MAX = 40;
const SQUAD_PROBLEMS_MAX = 50;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Printable text without control characters, 1–40 long once trimmed. */
function goodText(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const text = value.trim();
  // eslint-disable-next-line no-control-regex
  return text.length >= 1 && text.length <= TEXT_MAX && !/[\u0000-\u001f\u007f-\u009f]/.test(text);
}

function checkName(value: unknown, path: string, problems: RosterProblem[]): void {
  if (typeof value === "string") {
    if (!goodText(value)) problems.push({ path, problem: "text", limit: `1–${TEXT_MAX}` });
    return;
  }
  if (!isObject(value)) {
    problems.push({ path, problem: value === undefined ? "missing" : "type" });
    return;
  }
  if (!goodText(value.en)) problems.push({ path: `${path}.en`, problem: "text", limit: `1–${TEXT_MAX}` });
  if (value.ru !== undefined && !goodText(value.ru)) problems.push({ path: `${path}.ru`, problem: "text", limit: `1–${TEXT_MAX}` });
}

function checkNumber(value: unknown, path: string, min: number, max: number, problems: RosterProblem[]): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) problems.push({ path, problem: "number", limit: `${min}–${max}` });
}

/** Checks a parsed file. No problems means it is a Roster. */
export function checkRoster(input: unknown): RosterProblem[] {
  const problems: RosterProblem[] = [];
  if (!isObject(input) || input.format !== ROSTER_FORMAT) return [{ path: "format", problem: "format" }];
  if (input.version !== ROSTER_VERSION) return [{ path: "version", problem: "version", limit: String(ROSTER_VERSION) }];
  if (!Array.isArray(input.clubs) || input.clubs.length === 0) return [{ path: "clubs", problem: input.clubs === undefined ? "missing" : "type" }];
  const total = Object.values(TIER_SIZES).reduce((a, b) => a + b, 0);
  if (input.clubs.length > total) return [{ path: "clubs", problem: "tooMany", limit: String(total) }];
  const perTier: Record<number, number> = {};
  const names = new Set<string>();
  input.clubs.forEach((club: unknown, index: number) => {
    const at = `clubs[${index}]`;
    if (!isObject(club)) {
      problems.push({ path: at, problem: "type" });
      return;
    }
    checkName(club.name, `${at}.name`, problems);
    const en = typeof club.name === "string" ? club.name.trim() : isObject(club.name) && typeof club.name.en === "string" ? club.name.en.trim() : "";
    if (en && names.has(en.toLowerCase())) problems.push({ path: `${at}.name`, problem: "duplicate" });
    names.add(en.toLowerCase());
    if (club.short !== undefined && (typeof club.short !== "string" || !/^[A-Z0-9]{2,4}$/.test(club.short))) problems.push({ path: `${at}.short`, problem: "short" });
    if (club.ground !== undefined) checkName(club.ground, `${at}.ground`, problems);
    if (club.colours !== undefined) {
      const colours = club.colours;
      if (!Array.isArray(colours) || colours.length !== 2 || !colours.every((c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c))) {
        problems.push({ path: `${at}.colours`, problem: "colour" });
      }
    }
    if (club.tier !== undefined) {
      if (club.tier !== 1 && club.tier !== 2 && club.tier !== 3 && club.tier !== 4) problems.push({ path: `${at}.tier`, problem: "tier" });
      else {
        perTier[club.tier] = (perTier[club.tier] ?? 0) + 1;
        if (perTier[club.tier] === TIER_SIZES[club.tier] + 1) problems.push({ path: `${at}.tier`, problem: "tierFull", limit: String(TIER_SIZES[club.tier]) });
      }
    }
    if (club.players === undefined) return;
    if (!Array.isArray(club.players)) {
      problems.push({ path: `${at}.players`, problem: "type" });
      return;
    }
    if (club.players.length < ROSTER_SQUAD.min || club.players.length > ROSTER_SQUAD.max) {
      problems.push({ path: `${at}.players`, problem: "squad", limit: `${ROSTER_SQUAD.min}–${ROSTER_SQUAD.max}` });
    }
    let keepers = 0;
    club.players.forEach((player: unknown, n: number) => {
      if (problems.length > SQUAD_PROBLEMS_MAX) return;
      const p = `${at}.players[${n}]`;
      if (!isObject(player)) {
        problems.push({ path: p, problem: "type" });
        return;
      }
      if (!goodText(player.last)) problems.push({ path: `${p}.last`, problem: player.last === undefined ? "missing" : "text", limit: `1–${TEXT_MAX}` });
      if (player.first !== undefined && !goodText(player.first)) problems.push({ path: `${p}.first`, problem: "text", limit: `1–${TEXT_MAX}` });
      if (!(POSITIONS as readonly unknown[]).includes(player.position)) problems.push({ path: `${p}.position`, problem: "position", limit: POSITIONS.join(", ") });
      if (player.position === "GK") keepers++;
      checkNumber(player.age, `${p}.age`, 16, 40, problems);
      checkNumber(player.level, `${p}.level`, 1, 20, problems);
      if (player.nationality !== undefined && (typeof player.nationality !== "string" || !NATIONALITIES[player.nationality])) {
        problems.push({ path: `${p}.nationality`, problem: "nationality", limit: Object.keys(NATIONALITIES).join(", ") });
      }
    });
    if (keepers < ROSTER_SQUAD.goalkeepers) problems.push({ path: `${at}.players`, problem: "goalkeepers", limit: String(ROSTER_SQUAD.goalkeepers) });
  });
  return problems.slice(0, SQUAD_PROBLEMS_MAX);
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
  const targets = places(world, roster);
  const changed = new Set(targets.map((c) => c.id));
  const shorts = new Set(world.clubs.filter((c) => !changed.has(c.id)).map((c) => c.short));
  const touched: Club[] = [];
  roster.clubs.forEach((entry, index) => {
    const club = targets[index];
    club.name = nameOf(entry.name);
    club.short = entry.short && !shorts.has(entry.short) ? entry.short : shortFor(club.name.en, shorts);
    shorts.add(club.short);
    club.ground = {
      ...club.ground,
      name: entry.ground ? nameOf(entry.ground) : { en: `${club.name.en} Stadium`, ru: `Стадион «${club.name.ru}»` }
    };
    if (entry.colours) club.crest = { ...club.crest, primary: entry.colours[0].toLowerCase(), secondary: entry.colours[1].toLowerCase() };
    if (!entry.players) return;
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
      world.players[player.id] = player;
    }
    touched.push(club);
  });
  fitWages(world, touched);
  world.levelBase = meanLevel(world);
}
