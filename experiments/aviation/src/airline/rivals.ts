import { chance, seedOf } from "./chance.ts";
import type { Market } from "./economy.ts";
import type { Place } from "./places.ts";

// Rival airlines. They come where the player earns well, and give up after months
// of losing money: against low prices, or against many more flights than their own.

export interface Rival {
  name: string;
  /** A cheap one pushes the ticket down; a large one brings more flights. */
  kind: "cheap" | "large";
}

/** A rival on one of the player's routes. */
export interface Foe {
  rival: string;
  since: number;
  /** Months it has been losing money. */
  weary: number;
}

/** Losing money this long, a rival leaves... */
export const WEARY = 5;
/** ...and nobody tries again for this long. */
export const PEACE = 24;
/** A route earning less than this a month, in dollars, tempts nobody. */
export const TEMPTING = 220_000;
/** The player's flights, against the rival's, that a rival can't live with. */
export const CROWDED = 2.5;
/** The ticket, against the usual one, that a rival can't live with. */
export const LOW = 0.8;

// Invented names, none of them a real airline.
const CHEAP = ["Velmara", "Pipkin Air", "Zuzu Jet", "Corvane"];
const LARGE = ["Quillon Air", "Tamarisk Airways", "Pellandine", "Orlissa Airways"];

/** The three rivals of an airline in this country. */
export function rivalsOf(country: string): Rival[] {
  const at = seedOf(country);
  const cheap = (step: number): Rival => ({ name: CHEAP[(at + step) % CHEAP.length]!, kind: "cheap" });
  const large = (step: number): Rival => ({ name: LARGE[(at + step) % LARGE.length]!, kind: "large" });
  return [cheap(0), large(0), at % 2 ? cheap(1) : large(1)];
}
export const rivalOf = (country: string, name: string): Rival | undefined => rivalsOf(country).find((each) => each.name === name);

/** A rival's flights a week on a route. */
export const flightsOf = (rival: Rival, { people }: Market): number => (rival.kind === "large" ? 4 + (people / 150) * 0.3 : 3 + (people / 150) * 0.18);

/** The market once a rival has joined it. */
export const joined = (market: Market, rival: Rival): Market => ({ ...market, rivals: market.rivals + flightsOf(rival, market), fare: market.fare * (rival.kind === "cheap" ? 0.9 : 0.96) });

/** Whether the player makes it lose money. */
export const losing = (rival: Rival, market: Market, { flights, price, seats }: { flights: number; price: number; seats: number }): boolean =>
  price <= LOW || flights * (seats / 150) >= CROWDED * flightsOf(rival, market);

/** Which rival looks for a route this month, if any: more where it is crowded, and against a
 *  bigger airline. */
export function seeker(home: Place, routes: number, seed: number, month: number): Rival | null {
  if (chance(seed, month, 1) > (0.05 + 0.035 * home.rivals) * (1 + routes / 50)) return null;
  const all = rivalsOf(home.country);
  return all[Math.floor(chance(seed, month, 2) * all.length)]!;
}
