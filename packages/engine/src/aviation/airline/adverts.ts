import { isZone, zoneOf, type Zone } from "./brand.js";
import type { State } from "./game.js";
import { sizeThen } from "./grand.js";
import type { Place } from "./places.js";

// Campaigns: for some months more people in one part of the world want to fly with the
// airline, and its new routes there are known sooner. They are paid at once, so they are
// for flights with free seats. Adverts that go on all the time are in brand.ts.

/** Where people see it: the airline's own country or a part of the world. */
export type Where = "home" | Zone;
export const CAMPAIGNS = ["posters", "film"] as const;
export type CampaignKind = (typeof CAMPAIGNS)[number];
export interface Campaign { where: Where; kind: CampaignKind;
  /** The month it ends. It is kept a while longer: people are tired of it. */
  until: number }

/** How long each lasts and how many more want to fly; what it costs in millions, and the part of
 *  its tickets there on top: where many fly with it, more people must see it. */
export const CAMPAIGN = {
  posters: { months: 6, draw: 0.08, cost: 0.3, part: 0.018 },
  film: { months: 12, draw: 0.14, cost: 2, part: 0.032 }
} as const satisfies Record<CampaignKind, { months: number; draw: number; cost: number; part: number }>;
/** As many at once; and after one, the same people are left alone for so many months. */
export const MOST_CAMPAIGNS = 2;
export const TIRED = 6;

export const whereTo = (country: string, to: Pick<Place, "country">): Where => (to.country === country ? "home" : zoneOf(to));
export const runs = (month: number, { until }: Campaign): boolean => until > month;
export const campaignAt = ({ campaigns }: Pick<State, "campaigns">, where: Where): Campaign | undefined => campaigns.find((each) => each.where === where);
export const routesTo = (country: string, routes: State["routes"], where: Where, placeOf: (id: string) => Place | undefined): State["routes"] => routes.filter(({ to }) => whereTo(country, placeOf(to)!) === where);
/** How many more want to fly there because of a campaign. */
export const campaignDraw = (country: string, { campaigns, month }: Pick<State, "campaigns" | "month">, to: Place): number => {
  if (!campaigns.length) return 0;
  const one = campaignAt({ campaigns }, whereTo(country, to));
  return one && runs(month, one) ? CAMPAIGN[one.kind].draw : 0;
};
/** `tickets`: what the airline sells there in a month, millions. */
export const campaignCost = (state: Pick<State, "began" | "month">, kind: CampaignKind, tickets: number): number =>
  Math.round((CAMPAIGN[kind].cost * sizeThen(state) + CAMPAIGN[kind].part * CAMPAIGN[kind].months * tickets) * 20) / 20;

export function soundCampaigns(given: unknown): Campaign[] {
  const had = new Set<unknown>();
  return (Array.isArray(given) ? given : []).filter((each: Partial<Campaign> | null): each is Campaign => {
    const good = Boolean(each) && (each!.where === "home" || isZone(each!.where)) && !had.has(each!.where) && (CAMPAIGNS as readonly unknown[]).includes(each!.kind) && Number.isFinite(each!.until);
    had.add(each?.where);
    return good;
  }).map(({ where, kind, until }) => ({ where, kind, until }));
}
