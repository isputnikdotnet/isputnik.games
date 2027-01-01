import { bareOf, comfortOf } from "./cabins.js";
import type { State } from "./game.js";
import { modelOf } from "./market.js";
import type { Place } from "./places.js";
import { latePoints } from "./rush.js";
import { ownersPoints, schoolPoints } from "./staff.js";
import { yearNow } from "./years.js";
import { COUNTRIES, type RegionId } from "./world.js";

// The airline's name with passengers: 50 is one nobody minds, 100 one they choose first.
// It follows what the airline does for it, a little every month, so money spent on it
// today pays back later. Lounges and other airlines are the two things a good name opens.

export const STYLES = ["uniform", "looks", "service", "adverts"] as const;
export type StyleKind = (typeof STYLES)[number];
/** How much is done for each: 0 is the least. */
export type Style = Record<StyleKind, number>;
export const LEVELS = [0, 1, 2] as const;
/** The most that is done for each. */
export const BRAND_BEST = 2;
export const PLAIN_STYLE: Style = { uniform: 0, looks: 0, service: 0, adverts: 0 };
/** What each level adds to the name, and what it costs a month in millions: for every
 *  aircraft, and once for the airline. The best has a price of its own, the same for a small airline as for
 *  a large one, so it pays only for a large one. */
const WORTH: Record<StyleKind, readonly [number, number, number]> = { uniform: [0, 5, 9], looks: [0, 4, 7], service: [0, 7, 13], adverts: [0, 6, 12] };
const EACH: Record<StyleKind, readonly [number, number, number]> = { uniform: [0, 0.012, 0.026], looks: [0, 0.008, 0.018], service: [0, 0.018, 0.039], adverts: [0, 0.006, 0.02] };
const ONCE: Record<StyleKind, readonly [number, number, number]> = { uniform: [0, 0, 0.25], looks: [0, 0, 0.2], service: [0, 0, 0.35], adverts: [0, 0.15, 0.6] };

export const NEUTRAL = 50;
/** How much the name moves in a month. */
export const NAME_STEP = 1.5;
/** People who want to fly with it more, for each point over the middle. */
const EVERY_POINT = 0.0024;
/** What a strike and a broken promise cost the name at once. */
export const HURT = { strike: 5, broken: 5 } as const;
const CABINS = 8;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** Better or worse cabins than the maker's, over all aircraft: seats, screens, food and wifi. */
export function cabinPoints({ fleet, ...time }: Pick<State, "fleet" | "began" | "month">): number {
  let sum = 0;
  let count = 0;
  const year = yearNow(time);
  for (const { model, owned, rented } of fleet) {
    count += owned + rented;
    sum += (owned + rented) * (comfortOf(modelOf(model), 4, year) - comfortOf(modelOf(bareOf(model)), 4, year));
  }
  return count ? clamp((sum / count) * 6, -CABINS, CABINS) : 0;
}
export const pointsOf = (kind: StyleKind, level: number): number => WORTH[kind][level as 0 | 1 | 2];
export const LOUNGE_POINTS = 3;
/** Where the name is going if nothing changes. */
export const nameAhead = (state: State): number => clamp(NEUTRAL + STYLES.reduce((sum, kind) => sum + pointsOf(kind, state.style[kind]), 0) + cabinPoints(state) + LOUNGE_POINTS * state.lounges.length + schoolPoints(state) + ownersPoints(state) - latePoints(state), 0, 100);
export const nameNext = (state: State): number => { const to = nameAhead(state); return state.regard + clamp(to - state.regard, -NAME_STEP, NAME_STEP); };
/** How many more people want to fly with it, against an airline nobody minds. */
export const drawOf = ({ regard }: Pick<State, "regard">): number => 1 + (regard - NEUTRAL) * EVERY_POINT;

/** A lounge at a city the airline flies from: more business passengers choose it there. This is what
 *  a small one costs; more aircraft flying from there need a larger one. */
export const LOUNGE_COST = 8;
export const LOUNGE_MONTHLY = 0.35;
export const LOUNGE_RICH = 1.2;

/** Airlines from elsewhere that can be a partner: each brings its own passengers to flights to its part of the world. */
export const ZONES = ["europe", "northAmerica", "latinAmerica", "middleEast", "africa", "asia", "oceania"] as const;
export type Zone = (typeof ZONES)[number];
/** Invented, like every airline of the game. */
export const PARTNERS: Record<Zone, string> = { europe: "Linden Crown", northAmerica: "Great Prairie Air", latinAmerica: "Jacaranda Air", middleEast: "Cedar Star", africa: "Acacia Wings", asia: "Banyan Airways", oceania: "Blue Reef Air" };
const HOME_ZONES: Record<RegionId, Zone> = { europe: "europe", nordic: "europe", northAmerica: "northAmerica", middleEast: "middleEast", russia: "europe", eastAsia: "asia", oceania: "oceania" };
const ZONE_OF: Record<string, Zone> = {
  ...Object.fromEntries(["United Kingdom", "Ireland", "Netherlands", "Belgium", "Austria", "Italy", "Portugal", "Greece", "Czechia", "Hungary", "Romania", "Iceland"].map((each) => [each, "europe"])),
  ...Object.fromEntries(["Turkey", "Georgia", "Armenia", "Azerbaijan", "Israel", "Jordan", "Kuwait", "Bahrain", "Oman"].map((each) => [each, "middleEast"])),
  ...Object.fromEntries(["Egypt", "Morocco", "Tunisia", "Nigeria", "Kenya", "Ethiopia", "South Africa"].map((each) => [each, "africa"])),
  ...Object.fromEntries(["Mexico", "Cuba", "Colombia", "Peru", "Chile", "Argentina", "Brazil", "Panama"].map((each) => [each, "latinAmerica"])),
  Fiji: "oceania",
  ...Object.fromEntries(COUNTRIES.map(({ id, region }) => [id, HOME_ZONES[region]]))
};
/** Every country not named above is in Asia. */
export const zoneOf = ({ country }: Pick<Place, "country">): Zone => ZONE_OF[country] ?? "asia";
/** The name it takes for the first partner, the second and so on; a little less keeps them. */
export const PARTNER_NAME = [60, 70, 80] as const;
export const MOST_PARTNERS = PARTNER_NAME.length;
export const PARTNER_SLACK = 6;
export const PARTNER_ROUTES = 8;
export const PARTNER_COST = 3;
export const PARTNER_MONTHLY = 0.2;
/** More people on flights to the partner's part of the world, and its part of those tickets. */
export const PARTNER_DRAW = 1.1;
export const PARTNER_CUT = 0.03;
/** Whether a partner's passengers fly there: abroad only. */
export const partnerTo = (home: Place, { partners }: Pick<State, "partners">, to: Place): Zone | null => {
  if (!partners.length || to.country === home.country) return null;
  const zone = zoneOf(to);
  return partners.includes(zone) ? zone : null;
};

/** What one aircraft more costs for the name, millions a month. */
export const styleEach = ({ style }: Pick<State, "style">): number => STYLES.reduce((sum, kind) => sum + EACH[kind][style[kind] as 0 | 1 | 2], 0);
export const styleCost = (kind: StyleKind, level: number, aircraft: number): number => EACH[kind][level as 0 | 1 | 2] * aircraft + ONCE[kind][level as 0 | 1 | 2];
/** What the name and the partners cost, millions a month; lounges cost what the airline's size calls for. */
export function brandCost(state: Pick<State, "style" | "partners" | "fleet">): number {
  const aircraft = state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);
  return STYLES.reduce((sum, kind) => sum + styleCost(kind, state.style[kind], aircraft), 0) + PARTNER_MONTHLY * state.partners.length;
}

export const isZone = (value: unknown): value is Zone => (ZONES as readonly unknown[]).includes(value);
export const isStyle = (value: unknown): value is StyleKind => (STYLES as readonly unknown[]).includes(value);
/** Kept values made safe. */
export function soundStyle(value: unknown): Style {
  const had = (typeof value === "object" && value ? value : {}) as Partial<Style>;
  return Object.fromEntries(STYLES.map((kind) => [kind, (LEVELS as readonly unknown[]).includes(had[kind]) ? had[kind] : 0])) as Style;
}
