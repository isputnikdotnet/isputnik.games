import { begin, soundState } from "./airline/game.ts";
import { readAircraft, readAirlines, writeAircraft, writeAirlines } from "./airline/lists.ts";
import { STANDARD, isDrawn, sell, type Model } from "./airline/market.ts";
import { nameRivals, type Named } from "./airline/rivals.ts";
import type { Airline } from "./airline/airline.ts";
import { soundDesign as sound } from "./engine/sound.ts";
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
  const stays = flying.filter(({ id }) => !isDrawn(id) && !STANDARD.some((model) => model.id === id) && !aircraft?.some((model) => model.id === id));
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
