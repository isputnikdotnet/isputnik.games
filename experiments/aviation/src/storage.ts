import { begin, soundState } from "./airline/game.ts";
import { readAircraft, readAirlines, writeAircraft, writeAirlines } from "./airline/lists.ts";
import { STANDARD, sell, type Model } from "./airline/market.ts";
import { nameRivals, type Named } from "./airline/rivals.ts";
import type { Airline } from "./airline/airline.ts";
import { ENGINES, LIMITS, OWN, TECHS, TEMPLATES } from "./engine/catalog.ts";
import { evaluate } from "./engine/performance.ts";
import { settle } from "./engine/future.ts";
import type { Design } from "./engine/types.ts";

// The experiment keeps designs in this browser. In the real game they would be
// the server's, like football careers.

export interface Saved {
  id: string;
  savedAt: string;
  design: Design;
}

const DRAFT = "aviation-experiment.draft";
const ANSWERS = "aviation-experiment.briefs";
const AIRLINE = "aviation-experiment.airline";
const LISTS = "aviation-experiment.lists";
const SAVED = "aviation-experiment.designs";

/** A stored design made safe to use: anything missing or out of bounds falls
 *  back to the starting aircraft's. */
export function sound(value: unknown): Design | null {
  if (typeof value !== "object" || value === null) return null;
  const given = value as Partial<Design>;
  const base = TEMPLATES.narrow;
  const design: Design = { ...base, livery: { ...base.livery } };
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const number = given[key];
    if (typeof number === "number" && Number.isFinite(number)) design[key] = Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], number));
  }
  if (typeof given.name === "string" && given.name.trim()) design.name = given.name.slice(0, 40);
  if (given.material === "aluminium" || given.material === "lithium" || given.material === "composite") design.material = given.material;
  if (given.tip === "none" || given.tip === "winglet" || given.tip === "raked") design.tip = given.tip;
  if (given.engines === 2 || given.engines === 4) design.engines = given.engines;
  if (given.body === "tube" || given.body === "blended") design.body = given.body;
  if (typeof given.strut === "boolean") design.strut = given.strut;
  if (given.place === "wing" || given.place === "tail" || given.place === "buried" || given.place === "top") design.place = given.place;
  if (typeof given.ownTech === "string" && Object.hasOwn(TECHS, given.ownTech)) design.ownTech = given.ownTech;
  if (given.engine === OWN || ENGINES.some((engine) => engine.id === given.engine)) design.engine = given.engine!;
  for (const key of ["base", "accent", "tail", "belly"] as const) {
    const colour = given.livery?.[key];
    if (typeof colour === "string" && /^#[0-9a-f]{6}$/i.test(colour)) design.livery[key] = colour;
  }
  if (typeof given.livery?.title === "string") design.livery.title = given.livery.title.slice(0, 24);
  const whole = settle(design);
  // Kept before a design said how far it must fly: as far as it did.
  if (typeof given.distance !== "number") whole.distance = Math.min(LIMITS.distance[1], Math.max(LIMITS.distance[0], Math.floor((evaluate(whole).range ?? 0) / 100) * 100));
  return whole;
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The best aircraft handed in for each brief, and the brief being worked on. */
export type Answers = Record<string, Design>;

export function loadBriefs(): { active: string | null; answers: Answers } {
  const kept = read(ANSWERS) as { active?: unknown; answers?: unknown } | null;
  const answers: Answers = {};
  if (typeof kept?.answers === "object" && kept.answers) for (const [id, value] of Object.entries(kept.answers)) {
    const design = sound(value);
    if (design) answers[id] = design;
  }
  return { active: typeof kept?.active === "string" ? kept.active : null, answers };
}
export const storeBriefs = (active: string | null, answers: Answers): boolean => write(ANSWERS, { active, answers });

/** The player's own lists; null where the game's own is used. */
export interface Lists { aircraft: Model[] | null; airlines: Named[] | null }
interface Kept { aircraft?: unknown; airlines?: unknown; old?: unknown }
const listOf = <Item>(value: unknown, reader: (text: string) => { items?: Item[] }): Item[] | null => (typeof value === "string" ? reader(value).items ?? null : null);

/** Puts the kept lists in use. Before loadAirline, which needs the aircraft. */
export function loadLists(): Lists {
  const kept = (read(LISTS) ?? {}) as Kept;
  const lists = { aircraft: listOf(kept.aircraft, readAircraft), airlines: listOf(kept.airlines, readAirlines) };
  sell(lists.aircraft ?? STANDARD, listOf(kept.old, readAircraft) ?? []);
  nameRivals(lists.airlines ?? []);
  return lists;
}

/** Keeps new lists and puts them in use. `flying` are the aircraft the airline has,
 *  which stay known when no list sells them any more. False when they can't be kept. */
export function storeLists({ aircraft, airlines }: Lists, flying: readonly Model[]): boolean {
  const stays = flying.filter(({ id }) => !STANDARD.some((model) => model.id === id) && !aircraft?.some((model) => model.id === id));
  const done = write(LISTS, { aircraft: aircraft && writeAircraft(aircraft), airlines: airlines && writeAirlines(airlines), old: stays.length ? writeAircraft(stays) : null });
  sell(aircraft ?? STANDARD, stays);
  nameRivals(airlines ?? []);
  return done;
}

export function loadAirline(): Airline | null {
  const kept = read(AIRLINE) as Partial<Airline> | null;
  const { choice, name, paint, state } = kept ?? {};
  if (!choice || typeof name !== "string" || !paint || !Array.isArray(choice.extras) ) return null;
  const first = begin(choice);
  if (!first) return null;
  if (![paint.base, paint.accent, paint.tail, paint.belly].every((colour) => typeof colour === "string" && /^#[0-9a-f]{6}$/i.test(colour))) return null;
  return { choice, name: name.slice(0, 24), paint, state: soundState(first.home, state) ?? first.state };
}
export const storeAirline = (airline: Airline | null): boolean => write(AIRLINE, airline);

export const loadDraft = (): Design | null => sound(read(DRAFT));
export const saveDraft = (design: Design): boolean => write(DRAFT, design);

export function loadSaved(): Saved[] {
  const list = read(SAVED);
  if (!Array.isArray(list)) return [];
  return list.flatMap((item: Partial<Saved>) => {
    const design = sound(item?.design);
    return design && typeof item.id === "string" ? [{ id: item.id, savedAt: String(item.savedAt ?? ""), design }] : [];
  });
}

export const storeSaved = (list: Saved[]): boolean => write(SAVED, list);

/** crypto.randomUUID is missing on a plain http address, which is how another
 *  device on the home network opens this. */
export const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");
