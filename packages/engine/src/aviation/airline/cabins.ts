import { appealIn } from "../design/pieces.js";
import type { Model } from "./market.js";
import { SEAT_KINDS, heavier, seatIn, weightBurn } from "./seats.js";
import { SINCE, screensIn, isThere, timely } from "./times.js";
import { TODAY } from "./years.js";

// What is inside an aircraft: the seats, and what passengers get. A cabin is written
// as a short code after the aircraft's id ("ax180~30-10r-111"), so the same aircraft
// with another cabin is a model of its own everywhere: in the fleet, on a route and
// on the price list. A cabin fits any aircraft; how many seats it gives differs.

export const LEGROOM = [28, 29, 30, 31, 32, 34] as const;
/** Percent of the floor given to business class. */
export const SHARES = [0, 5, 10, 15, 20, 30, 40, 50, 60] as const;
export interface Cabin {
  /** Inches from one economy seat to the next. */
  legroom: number;
  share: number;
  /** Business seats that turn into beds. */
  beds: boolean;
  /** Nothing, films on people's own phones, a screen at every seat, or a large sharp one. */
  screens: 0 | 1 | 2 | 3;
  wifi: boolean;
  /** Nothing, snacks, or hot meals. */
  food: 0 | 1 | 2;
  /** Seats in first class: a small room each. */
  first?: number;
  /** Economy seats that are not the usual ones: slim ones take less room, soft ones more. */
  seat?: "slim" | "soft";
  /** USB at every seat, or USB and a socket. */
  power?: 1 | 2;
  /** Soft coloured light, or one that follows the day, with stars at night. */
  light?: 1 | 2;
  /** Beds in business class with walls and a door. */
  doors?: true;
  /** Percent of the floor for economy plus: the same seats with a lot more legroom, for a dearer ticket. */
  plus?: 10 | 20 | 30;
}
export const PLUS_SHARES = [0, 10, 20, 30] as const;
/** Inches from one row of economy plus to the next. */
export const PLUS_ROOM = 36;
export const SEATS = ["slim", "usual", "soft"] as const;
export const FIRST_SEATS = [0, 4, 8, 12] as const;

export const PRESETS = [
  { id: "holiday", code: "31-10r-001-xs" },
  { id: "business", code: "30-20r-111-xu2" },
  { id: "comfort", code: "32-10r-102-xu1l1p1" },
  { id: "longHaul", code: "31-20b-212-xu1l1p1" }
] as const;
/** What they were before: aircraft fitted then keep the name. */
export const PRESETS_BEFORE: readonly { id: (typeof PRESETS)[number]["id"]; code: string }[] = [{ id: "holiday", code: "28-0r-000" }, { id: "business", code: "30-15r-111" }, { id: "comfort", code: "32-10r-212" }, { id: "longHaul", code: "32-30b-211" }];
/** The same with only what a cabin could have in that year. */
export const presetsIn = (year: number, of: typeof PRESETS_BEFORE = PRESETS): { id: (typeof PRESETS)[number]["id"]; code: string }[] => of.map(({ id, code }) => ({ id, code: codeOf(timely(readCabin(code)!, year)) }));

const SHAPE = /^(\d\d)-(\d\d?)([rb])-([0-3])([01])([012])(?:-([1-9]\d?)f)?(?:-x([so])?(?:u([12]))?(?:l([12]))?(d)?(?:p([123]))?)?$/;
/** What came later to the game stands at the end, and only when it is there: older codes stay as they are. */
const extrasOf = ({ seat, power, light, doors, beds, plus }: Cabin): string => (seat ? { slim: "s", soft: "o" }[seat] : "") + (power ? `u${power}` : "") + (light ? `l${light}` : "") + (doors && beds ? "d" : "") + (plus ? `p${plus / 10}` : "");
export function codeOf(cabin: Cabin): string {
  const { legroom, share, beds, screens, wifi, food, first } = cabin;
  const extras = extrasOf(cabin);
  return `${legroom}-${share}${beds ? "b" : "r"}-${screens}${wifi ? 1 : 0}${food}${first ? `-${first}f` : ""}${extras ? `-x${extras}` : ""}`;
}
export function readCabin(code: unknown): Cabin | null {
  const found = typeof code === "string" ? SHAPE.exec(code) : null;
  if (!found) return null;
  const legroom = Number(found[1]);
  const share = Number(found[2]);
  if (!(LEGROOM as readonly number[]).includes(legroom) || !(SHARES as readonly number[]).includes(share)) return null;
  const cabin: Cabin = { legroom, share, beds: found[3] === "b", screens: Number(found[4]) as Cabin["screens"], wifi: found[5] === "1", food: Number(found[6]) as Cabin["food"], ...(found[7] ? { first: Number(found[7]) } : {}),
    ...(found[8] ? { seat: found[8] === "s" ? "slim" : "soft" } : {}), ...(found[9] ? { power: Number(found[9]) as 1 | 2 } : {}), ...(found[10] ? { light: Number(found[10]) as 1 | 2 } : {}), ...(found[11] ? { doors: true } : {}), ...(found[12] ? { plus: (Number(found[12]) * 10) as 10 | 20 | 30 } : {}) };
  if (!(FIRST_SEATS as readonly number[]).includes(cabin.first ?? 0)) return null;
  return codeOf(cabin) === code ? cabin : null;
}
/** Whether a cabin could be had that year; the maker's own always. */
export const couldHave = (code: string | null, year: number): boolean => { const cabin = code === null ? null : readCabin(code); return !cabin || codeOf(timely(cabin, year)) === code; };

const MARK = "~";
/** The aircraft without its cabin, and the cabin's code: none is the maker's own. */
export const bareOf = (id: string): string => id.split(MARK)[0]!;
export const cabinIn = (id: string): string | null => (id.includes(MARK) ? id.slice(id.indexOf(MARK) + 1) : null);
export const withCabin = (id: string, code: string | null): string => (code === null ? bareOf(id) : bareOf(id) + MARK + code);

/** Economy seats that would fit in the place of one business seat. */
const ROOM = { recliner: 2.4, bed: 3.4, suite: 3.6, first: 6.5 };
/** Inches from one row to the next that a seat saves or needs. */
const DEEP = { slim: -1, soft: 1 };
const deep = ({ seat }: Cabin): number => (seat ? DEEP[seat] : 0);
/** First class gets no more of the floor than this. */
const MOST_FIRST = 0.2;
const roomOf = (beds: boolean, doors?: boolean): number => (beds ? (doors ? ROOM.suite : ROOM.bed) : ROOM.recliner);

/** As the maker sends it: two aisles are for long flights, one is for short ones. One that
 *  is no longer built keeps the cabin of the year it came out, and one of the airline's own
 *  the cabin of the year it was drawn in. */
export function makersCabin({ aisles, economy, business, from = TODAY, until, design }: Pick<Model, "aisles" | "economy" | "business" | "from" | "until" | "design">): Cabin {
  const wide = aisles > 1;
  const year = design?.year ?? (until === undefined ? TODAY : from);
  const beds = wide && year >= SINCE.beds;
  const taken = business * roomOf(beds);
  return { legroom: 30, share: Math.round((100 * taken) / (economy + taken)), beds, screens: wide ? (Math.min(2, screensIn(year)) as Cabin["screens"]) : 0, wifi: false, food: wide ? 2 : 1 };
}
export const cabinOf = (model: Model): Cabin => model.fitted?.cabin ?? makersCabin(model);

/** No more people may board than can leave by the doors in ninety seconds. */
export const mostSeats = ({ seats, aisles }: Pick<Model, "seats" | "aisles">): number => Math.round(seats * (aisles > 1 ? 1.3 : 1.15));

/** Millions for the seats and everything else inside. */
const fitting = ({ economy, business, first = 0, plus = 0 }: Pick<Model, "economy" | "business" | "first" | "plus">, { beds, doors, screens, wifi, food, seat, power, light }: Cabin): number =>
  economy * SEAT_KINDS[seat ?? "usual"].cost + business * SEAT_KINDS[seatIn({ beds, doors }, "business")].cost + first * SEAT_KINDS.first.cost + plus * SEAT_KINDS.premium.cost + (economy + business + plus) * ([0, 0.003, 0.018, 0.03][screens]! + [0, 0.0015, 0.005][power ?? 0]!) + [0, 0.2, 0.8][light ?? 0]! + (wifi ? 0.4 : 0) + [0, 0.05, 0.25][food]!;
/** What a new cabin costs in an aircraft that is already flying. */
export const refitCost = (model: Model): number => 0.2 + fitting(model, cabinOf(model));
/** Of that, the airline pays this part in a rented aircraft: its owner keeps what was built in. */
export const RENTED_PART = 1 / 3;

/** More fuel for the weight of the screens. */
const HEAVY = [0, 0.015, 0.03, 0.036] as const;
/** Of the fuel, this part goes with the people and seats aboard. */
const LOADED = 0.2;

/** The aircraft with another cabin in it. */
export function fit(bare: Model, code: string, cabin: Cabin): Model {
  const own = makersCabin(bare);
  const floor = bare.economy + bare.business * roomOf(own.beds);
  // Seats come in pairs.
  const first = Math.min(cabin.first ?? 0, 2 * Math.floor((floor * MOST_FIRST) / ROOM.first / 2));
  const left = floor - first * ROOM.first;
  const room = roomOf(cabin.beds, cabin.doors);
  const business = 2 * Math.floor((left * cabin.share) / 100 / room / 2);
  const most = mostSeats(bare);
  // Economy plus takes its part of what is left, and never all of it.
  const behind = left - business * room;
  const plus = cabin.plus ? Math.max(0, Math.min(most - business - first, Math.floor((Math.min(behind, (left * cabin.plus) / 100) * 30) / (PLUS_ROOM + deep(cabin))))) : 0;
  const economy = Math.max(0, Math.min(most - business - first - plus, Math.floor((behind * 30 - plus * (PLUS_ROOM + deep(cabin))) / (cabin.legroom + deep(cabin)))));
  const seats = economy + business + first + plus;
  const price = Math.max(bare.price * 0.6, bare.price + fitting({ economy, business, first, plus }, cabin) - fitting(bare, own));
  const burn = 1 - LOADED + (LOADED * seats) / bare.seats + HEAVY[cabin.screens] - HEAVY[own.screens] + weightBurn(heavier(cabin, { economy, business, first, plus }) - heavier(own, bare), bare.seats);
  return { ...bare, id: withCabin(bare.id, code), seats, economy, business, ...(first ? { first } : {}), ...(plus ? { plus } : {}), price, lease: (bare.lease * price) / bare.price, fuel: (bare.fuel * bare.seats * burn) / seats, fitted: { cabin, instead: own, were: bare.business } };
}

const POINTS: Record<number, number> = { 28: -1.1, 29: -0.5, 30: 0, 31: 0.4, 32: 0.75, 34: 1.2 };
/** What people make of the seat itself, whatever the room in front of it. */
const SOFT = { slim: -0.35, soft: 0.55 };
/** Nothing to eat or drink: on a short hop few mind. */
const HUNGRY = -0.6;
const treats = ({ screens, wifi, food, power, light }: Pick<Cabin, "screens" | "wifi" | "food" | "power" | "light">): number => [0, 0.4, 1, 1.25][screens]! + (wifi ? 0.4 : 0) + [HUNGRY, 0.3, 0.9][food]! + [0, 0.18, 0.3][power ?? 0]! + [0, 0.12, 0.28][light ?? 0]!;
/** How much hours in the air make people care: seven are as bad as it gets. */
const longing = (hours: number): number => Math.min(1, hours / 7);
const pleasure = (cabin: Cabin, hours: number): number => (POINTS[cabin.legroom]! + (cabin.seat ? SOFT[cabin.seat] : 0)) * (0.2 + 0.8 * longing(hours)) + treats(cabin) * longing(hours);
const between = (low: number, value: number, high: number): number => Math.min(high, Math.max(low, value));
/** What a business traveller makes of the seat. */
const rest = ({ beds, doors }: Cabin, hours: number): number => (beds ? 1 + (doors ? 0.55 : 0.25) * between(0, (hours - 2) / 5, 1) : 1 - 0.55 * between(0, (hours - 3) / 5, 1));

/** Every extra on top of the maker's cabin counts for less than the one before, so a few
 *  good ones do nearly as much as all of them. What is missing is felt in full. */
const ENOUGH = 1;
const felt = (more: number): number => (more > 0 ? ENOUGH * (1 - Math.exp(-more / ENOUGH)) : more);

/** Dollars an hour for each seat: screens that must work, chargers, lamps, and soft seats to clean and mend. */
const SCREEN_CARE = [0, 0.02, 0.35, 0.6] as const;
const POWER_CARE = [0, 0.05, 0.12] as const;
const LIGHT_CARE = [0, 0.05, 0.15] as const;
const SOFT_CARE = 0.12;
const WIFI_CARE = 60;
const careOf = ({ screens, power, light, seat }: Cabin): number => SCREEN_CARE[screens] + POWER_CARE[power ?? 0] + LIGHT_CARE[light ?? 0] + (seat === "soft" ? SOFT_CARE : 0);
/** And to look after one more seat in business class. */
const BUSINESS_CARE = 25;
const FIRST_CARE = 40;

export interface Appeal {
  /** Times as many choose the flight, and choose business class on it. */
  all: number; rich: number;
  /** Dollars more for each passenger, and for each hour in the air. */
  meal: number; hour: number;
}
const PLAIN: Appeal = { all: 1, rich: 1, meal: 0, hour: 0 };
/** What another cabin than the maker's changes on a flight. */
export function appealOf({ fitted, seats, business, first = 0, design }: Model, hours: number, far: number): Appeal {
  // Large windows and other inventions of its maker.
  const built = Math.exp(appealIn(design));
  if (!fitted) return built === 1 ? PLAIN : { ...PLAIN, all: built };
  const { cabin, instead, were } = fitted;
  const plate = (food: Cabin["food"]): number => [0, 2 + far * 0.0006, 5 + far * 0.002][food]!;
  return {
    all: built * Math.exp(0.16 * felt(pleasure(cabin, hours) - pleasure(instead, hours))),
    rich: (rest(cabin, hours) / rest(instead, hours)) * Math.exp(0.1 * longing(hours) * felt(treats(cabin) - treats(instead))),
    meal: plate(cabin.food) - plate(instead.food), hour: (cabin.wifi ? WIFI_CARE : 0) + BUSINESS_CARE * (business - were) + FIRST_CARE * first + seats * (careOf(cabin) - careOf(instead))
  };
}

/** The part of the best there is that people expect. */
const EXPECTED = 0.61;
/** How people like it on a flight that long, 1 to 5: they expect what there was that year. */
export const comfortOf = (model: Model, hours: number, year = TODAY): number => {
  const cabin = cabinOf(model);
  const best = treats({ screens: Math.min(2, screensIn(year)) as Cabin["screens"], wifi: isThere("wifi", year), food: 2 });
  return between(1, 3 + 1.3 * (pleasure(cabin, hours) - EXPECTED * best * longing(hours)) + 4 * appealIn(model.design), 5);
};

export type CabinClass = "first" | "business" | "plus" | "economy";
export const CABIN_CLASSES: readonly CabinClass[] = ["first", "business", "plus", "economy"];
export interface Rating { seat: number; fun: number; sleep: number }
/** How the people of one class find it, each from 1 to 10. It is for the player's eyes: what
 *  a cabin brings is worked out from the same choices in `appealOf` and in `fly`. */
export function ratingOf(cabin: Cabin, kind: CabinClass): Rating {
  const { screens, wifi, power, light, beds, doors, legroom } = cabin;
  const legs = POINTS[legroom]! + (cabin.seat ? SOFT[cabin.seat] : 0);
  const soft = cabin.seat ? SOFT[cabin.seat] : 0;
  const glow = [0, 0.4, 0.9][light ?? 0]!;
  const seat = kind === "first" ? 10 : kind === "business" ? (beds ? (doors ? 9.6 : 8.6) : 7) : kind === "plus" ? 6.3 + soft : 4 + 1.7 * legs;
  const sleep = kind === "first" ? 9.6 : kind === "business" ? (beds ? (doors ? 9 : 8.2) : 4.6) : kind === "plus" ? 3.2 + soft : 1.7 + 0.7 * legs;
  return { seat: between(1, seat, 10), fun: between(1, 1 + [0, 2, 4.6, 6][screens]! + (wifi ? 1.6 : 0) + [0, 0.7, 1.4][power ?? 0]!, 10), sleep: between(1, sleep + glow, 10) };
}

/** Seats next to each other, block by block, window to window. */
export function acrossOf({ width, aisles }: Pick<Model, "width" | "aisles">, kind: CabinClass, beds = false): number[] {
  if (kind === "first") return aisles > 1 ? [1, 2, 1] : [1, 1];
  if (kind === "business") return aisles > 1 ? (beds ? [1, 2, 1] : [2, 2, 2]) : beds ? [1, 1] : width < 3.2 ? [1, 2] : [2, 2];
  if (aisles > 1) return width < 5.7 ? [2, 4, 2] : width < 6.1 ? [3, 3, 3] : [3, 4, 3];
  return width < 3.2 ? [2, 2] : width < 3.7 ? [2, 3] : [3, 3];
}

export interface SavedCabin { name: string; code: string }
export const MOST_SAVED = 12;
export const cabinTitle = (name: unknown): string => (typeof name === "string" ? name.trim().slice(0, 24) : "");
