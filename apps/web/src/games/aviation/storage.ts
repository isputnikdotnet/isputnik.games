import { soundDesign as sound } from "@isputnik/games-engine/aviation/design/sound";
import type { Design } from "@isputnik/games-engine/aviation/design/types";

// What stays on the device: the drawing being worked on and the brief it is for.
// Everything finished is the server's (server.ts).

const key = (member: string, of: "draft" | "brief"): string => `isputnik-games-aviation-${of}-${member}`;

function read(at: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(at) ?? "null");
  } catch {
    return null;
  }
}

function write(at: string, value: unknown): boolean {
  try {
    localStorage.setItem(at, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadDraft = (member: string): Design | null => sound(read(key(member, "draft")));
export const saveDraft = (member: string, design: Design): boolean => write(key(member, "draft"), design);

/** The brief being worked on. */
export function loadActive(member: string): string | null {
  const kept = read(key(member, "brief"));
  return typeof kept === "string" ? kept : null;
}
export const storeActive = (member: string, brief: string | null): boolean => write(key(member, "brief"), brief);

/** The aircraft of its own whose first flight a player has seen, for each airline. */
const flightKey = (airline: string): string => `isputnik-games-aviation-flown-${airline}`;
export function sawFlight(airline: string, model: string): boolean {
  const seen = read(flightKey(airline));
  return Array.isArray(seen) && seen.includes(model);
}
export const storeFlight = (airline: string, models: readonly string[]): boolean => write(flightKey(airline), models);
