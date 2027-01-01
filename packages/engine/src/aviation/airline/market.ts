import { ENGINES, LIMITS, TEMPLATES } from "../design/catalog.js";
import { settle } from "../design/future.js";
import type { Design, Livery } from "../design/types.js";
import { bareOf, cabinIn, fit, readCabin, type Cabin } from "./cabins.js";
import { seedOf } from "./chance.js";
import { COMING_ROWS, LAST_YEARS } from "./coming.js";
import { EARLIER_ROWS, SOLD_FROM } from "./earlier.js";
import { LOOKS, usualLook } from "./looks.js";
import { yearNow } from "./years.js";

// What the makers sell. The makers and names are invented; the figures are rounded
// from airliners that fly today, so that each aircraft is good at what its kind is
// good at. The player can put a list of their own in its place (lists.ts).

export type Power = "wing" | "tail" | "propeller";

/** An aircraft as a spec sheet says it: one line of a list. */
export interface Spec {
  id: string;
  maker: string;
  name: string;
  /** The country it is built in: the id of a home country, or any other name. */
  country: string;
  seats: number;
  /** How many of the seats are in business class. */
  business: number;
  /** And in first class, in a cabin that has one. */
  first?: number;
  /** Kilometres with a full cabin. */
  range: number;
  /** Metres of runway. */
  runway: number;
  /** Kilometres an hour. */
  speed: number;
  /** Tonnes at take-off. */
  weight: number;
  /** Litres to take one seat 100 km. */
  fuel: number;
  /** Millions of dollars. */
  price: number;
  /** Metres. */
  length: number;
  width: number;
  span: number;
  engines: 2 | 4;
  power: Power;
  /** The first and the last year in which it can be bought; without one there is no end. */
  from?: number;
  until?: number;
}

export interface Model extends Spec {
  economy: number;
  /** Seats in economy plus. */
  plus?: number;
  aisles: number;
  /** Millions of dollars a month. */
  lease: number;
  /** Its shape, for the hangar. */
  design: Design;
  /** The airline's cabin, and the maker's that it takes the place of, with its business seats. */
  fitted?: { cabin: Cabin; instead: Cabin; were: number };
}

/** Renting costs more in the end than owning, but asks for no money first. */
export const LEASE = 0.0095;
/** Paid when an aircraft is rented, in months of rent. Given up when it goes back. */
export const DEPOSIT = 3;

const PLAIN: Livery = { base: "#f4f6f8", accent: "#8fa3ad", tail: "#5d7480", belly: "#d5dae0", title: "" };
const within = (key: "length" | "diameter" | "span" | "area" | "cruiseMach" | "distance", value: number): number => Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], value));

/** A shape as near to the spec sheet as the designer can draw. */
function shapeOf({ id, name, length, width, span, weight, speed, range, engines, power, business }: Spec): Design {
  const wide = width >= 5;
  const base = TEMPLATES[engines === 4 ? "jumbo" : wide ? "wide" : "narrow"];
  const thrust = (weight * 9.81 * (wide ? 0.27 : 0.3)) / engines;
  const engine = power === "propeller" ? "o75" : ENGINES.filter(({ open }) => !open).sort((one, two) => Math.abs(one.thrust - thrust) - Math.abs(two.thrust - thrust))[0]!.id;
  const look = LOOKS[id] ?? usualLook(power);
  return settle({
    ...base, ...(look ? { look } : {}), name, livery: PLAIN, engine, engines,
    length: within("length", length), diameter: within("diameter", width), span: within("span", span),
    area: within("area", (weight * 1000) / (power === "propeller" ? 370 : wide ? 670 : 630)),
    sweep: power === "propeller" ? 3 : wide ? 32 : 25, tip: power === "propeller" ? "none" : wide ? "raked" : "winglet",
    place: power === "tail" ? "tail" : "wing", cruiseMach: within("cruiseMach", speed / (295.1 * 3.6)), distance: within("distance", range),
    businessRows: Math.min(14, Math.round(business / (wide ? 6 : 4)))
  });
}

export const modelFrom = (spec: Spec): Model => ({ ...spec, economy: spec.seats - spec.business, aisles: spec.width >= 5 ? 2 : 1, lease: spec.price * LEASE, design: shapeOf(spec) });

export type Row = [id: string, maker: string, name: string, country: string, seats: number, business: number, range: number, runway: number, speed: number, weight: number, fuel: number, price: number, length: number, width: number, span: number, power?: Power, engines?: 2 | 4];
const ROWS: Row[] = [
  // Propellers: slow, thrifty, and happy with a short runway.
  ["cg42", "Cigogne", "Cigogne C42", "fr", 48, 0, 1300, 1100, 535, 18.6, 2.4, 17, 22.7, 2.8, 24.6, "propeller"],
  ["cg72", "Cigogne", "Cigogne C72", "fr", 72, 0, 1500, 1320, 510, 23, 1.9, 21, 27.2, 2.8, 27.1, "propeller"],
  ["td78", "Tundra", "Tundra T78", "ca", 78, 0, 2040, 1420, 650, 29.6, 2.4, 23, 32.8, 2.7, 28.4, "propeller"],
  // Small jets.
  ["td90", "Tundra", "Tundra J90", "ca", 88, 0, 2870, 1770, 830, 38.3, 2.9, 25, 36.2, 2.7, 24.9, "tail"],
  ["sb78", "Sabia", "Sabia S78", "Brazil", 78, 0, 3700, 1650, 830, 40.4, 2.95, 28, 31.7, 3, 28.7],
  ["sb106", "Sabia", "Sabia S106", "Brazil", 106, 4, 5250, 1620, 833, 56.4, 2.4, 33, 36.2, 3, 33.7],
  ["sb136", "Sabia", "Sabia S136", "Brazil", 136, 4, 4800, 1800, 833, 62, 2.1, 37, 41.5, 3, 35.1],
  ["lr90", "Long River", "Long River L90", "cn", 90, 0, 3000, 1700, 828, 43.5, 2.9, 26, 33.5, 3.3, 27.3, "tail"],
  ["tg98", "Taiga", "Taiga T98", "ru", 98, 0, 4500, 1730, 830, 49.5, 2.85, 28, 29.9, 3.4, 27.8],
  ["ax120", "Aurora", "Aurora AX-120", "ca", 120, 4, 6300, 1480, 829, 63, 2.3, 36, 35, 3.6, 35.1],
  ["ax145", "Aurora", "Aurora AX-145", "ca", 145, 8, 6200, 1890, 829, 71, 2.05, 42, 38.7, 3.6, 35.1],
  // One aisle: what most airlines live on.
  ["pr150", "Prairie", "Prairie P-150", "us", 150, 8, 7000, 1980, 839, 80, 2.3, 44, 35.6, 3.8, 35.9],
  ["pr178", "Prairie", "Prairie P-178", "us", 178, 8, 6500, 2300, 839, 82, 2.0, 50, 39.5, 3.8, 35.9],
  ["pr210", "Prairie", "Prairie P-210", "us", 210, 8, 5700, 2550, 839, 92, 1.85, 57, 43.8, 3.8, 35.9],
  ["ax180", "Aurora", "Aurora AX-180", "fr", 180, 8, 6300, 2050, 833, 79, 2.0, 51, 37.6, 3.95, 35.8],
  ["ax220", "Aurora", "Aurora AX-220", "fr", 220, 8, 5950, 2200, 833, 97, 1.8, 60, 44.5, 3.95, 35.8],
  ["ax200x", "Aurora", "Aurora AX-200XL", "fr", 200, 14, 8700, 2400, 833, 101, 2.0, 69, 44.5, 3.95, 35.8],
  ["lr168", "Long River", "Long River L168", "cn", 168, 8, 5000, 2060, 834, 76, 2.2, 45, 38.9, 3.95, 35.8],
  ["tg181", "Taiga", "Taiga T181", "ru", 181, 8, 5600, 2100, 850, 82, 2.12, 48, 42.2, 4.05, 35.9],
  ["tg200", "Taiga", "Taiga T200", "ru", 200, 8, 5000, 2300, 850, 108, 2.8, 43, 46.1, 3.8, 41.8],
  // Two aisles: for the long routes.
  ["ax300", "Aurora", "Aurora AX-300", "fr", 300, 30, 13300, 2770, 871, 251, 2.6, 121, 63.7, 5.65, 64],
  ["ax325", "Aurora", "Aurora AX-325", "fr", 325, 36, 15300, 2600, 903, 283, 2.4, 152, 66.8, 6, 64.8],
  ["ax370", "Aurora", "Aurora AX-370", "fr", 370, 42, 16000, 2750, 903, 319, 2.42, 172, 73.8, 6, 64.8],
  ["pr248", "Prairie", "Prairie Strato 248", "us", 248, 24, 13500, 2600, 903, 228, 2.42, 113, 56.7, 5.8, 60.1],
  ["pr296", "Prairie", "Prairie Strato 296", "us", 296, 30, 14000, 2800, 903, 254, 2.28, 134, 62.8, 5.8, 60.1],
  ["pr336", "Prairie", "Prairie Strato 336", "us", 336, 32, 11700, 2900, 903, 254, 2.2, 147, 68.3, 5.8, 60.1],
  ["pr365", "Prairie", "Prairie Titan 365", "us", 365, 40, 13600, 3050, 905, 351, 2.85, 150, 73.9, 6.2, 64.8],
  ["pr410", "Prairie", "Prairie Titan 410", "us", 410, 44, 13500, 3100, 905, 351, 2.4, 190, 76.7, 6.2, 71.8],
  // The giants.
  ["pr430", "Prairie", "Prairie Monarch", "us", 430, 50, 14300, 3100, 914, 448, 3.05, 172, 76.3, 6.5, 68.4, "wing", 4],
  ["ax525", "Aurora", "Aurora AX-525", "fr", 525, 76, 14800, 3000, 903, 575, 3.0, 230, 72.7, 7.1, 79.8, "wing", 4]
];

/** The game's own list. */
const specOf = ([id, maker, name, country, seats, business, range, runway, speed, weight, fuel, price, length, width, span, power = "wing", engines = 2]: Row): Spec =>
  ({ id, maker, name, country, seats, business, range, runway, speed, weight, fuel, price, length, width, span, power, engines });
export const STANDARD: readonly Model[] = ROWS.map((row) => modelFrom({ ...specOf(row), from: SOLD_FROM[row[0]]! }));
/** What was sold in earlier years, and isn't today. */
export const EARLIER: readonly Model[] = EARLIER_ROWS.map(([from, until, ...row]) => modelFrom({ ...specOf(row), from, until }));
/** What will be sold in later years. */
export const COMING: readonly Model[] = COMING_ROWS.map(([from, ...row]) => modelFrom({ ...specOf(row), from }));
/** Those that join any list, the player's own too, when their year comes. */
const OTHERS: readonly Model[] = [...EARLIER, ...COMING];
const GAMES: readonly Model[] = [...OTHERS, ...STANDARD];

/** What is on sale today: the game's own list, or the player's. For a year: `soldIn`. */
export let MODELS: readonly Model[] = STANDARD;
let known = new Map(GAMES.map((model) => [model.id, model]));
const byYear = new Map<number, readonly Model[]>();

/** The years in which an aircraft can be bought. One on a player's list that says nothing
 *  of them, but is one of the game's, keeps the game's; any other is always sold. */
export function saleOf(model: Spec): { from: number; until: number } {
  const game = model.from === undefined && model.until === undefined ? GAMES.find(({ id }) => id === model.id) : undefined;
  return { from: (game ?? model).from ?? -Infinity, until: (game ?? model).until ?? LAST_YEARS[model.id] ?? Infinity };
}
/** What can be bought in a year. The game's earlier and later aircraft stand beside the list of today. */
export function soldIn(year: number): readonly Model[] {
  const had = byYear.get(year);
  if (had) return had;
  const beside = (models: readonly Model[]): Model[] => models.filter(({ id }) => !MODELS.some((model) => model.id === id));
  const all = [...beside(EARLIER), ...MODELS, ...beside(COMING)];
  const sold = all.filter((model) => { const { from, until } = saleOf(model); return from <= year && until >= year; });
  byYear.set(year, sold);
  return sold;
}
/** What an airline can buy this month. */
export const soldNow = (state: { began: number; month: number }): readonly Model[] => soldIn(yearNow(state));
/** Aircraft whose first, or last, year on sale this is. */
export const newIn = (year: number): Model[] => soldIn(year).filter((model) => saleOf(model).from === year);
export const lastIn = (year: number): Model[] => soldIn(year).filter((model) => saleOf(model).until === year);

/** Puts a list on sale. The old ones are no longer sold, but still fly. */
export function sell(models: readonly Model[], old: readonly Model[] = []): void {
  MODELS = models;
  byYear.clear();
  known = new Map([...GAMES, ...old, ...models].map((model) => [model.id, model]));
}
const isBare = (id: string): boolean => known.has(id) || drawn.has(id);
export const isModel = (id: unknown): id is string => typeof id === "string" && isBare(bareOf(id)) && (cabinIn(id) === null || readCabin(cabinIn(id)) !== null);
/** Kept with the aircraft they are cut from, so another list starts afresh. */
const fittings = new WeakMap<Model, Map<string, Model>>();
export function modelOf(id: string): Model {
  // Asked for all the time: most have the cabin they came with.
  const plain = drawn.get(id) ?? known.get(id);
  if (plain) return plain;
  const bare = (drawn.get(bareOf(id)) ?? known.get(bareOf(id)))!;
  const code = cabinIn(id);
  if (code === null) return bare;
  let made = fittings.get(bare);
  if (!made) fittings.set(bare, (made = new Map()));
  let model = made.get(code);
  if (!model) made.set(code, (model = fit(bare, code, readCabin(code)!)));
  return model;
}

/** Aircraft players drew themselves. The same drawing always has the same id. */
const drawn = new Map<string, Model>();
/** Forgets them all; reading an airline finds its own again. */
export const forgetDrawn = (): void => drawn.clear();
export const isDrawn = (id: string): boolean => drawn.has(bareOf(id));
export function draw(spec: Spec, design: Design, aisles: number): Model {
  const id = `own-${seedOf(JSON.stringify([design, spec.country])).toString(36)}`;
  const model: Model = { ...spec, id, economy: spec.seats - spec.business, aisles, lease: spec.price * LEASE, design };
  drawn.set(id, model);
  return model;
}

/** Aircraft of the first list, and what flies in their place now. */
const FOLLOWED: Record<string, string> = { p50: "cg72", p100: "td90", ax90: "sb106", p240: "ax220", ax150: "ax200x", ax330: "ax325", ax500: "ax525", t95: "tg98", t210: "tg181", l190: "lr168", l290: "ax300" };
export const followed = (id: string): string => (isModel(id) ? id : (FOLLOWED[id] ?? id));
