import { HOURS, hoursOf, marketOf, type RouteResult } from "./economy.js";
import { aircraftAt, basesOf, resultOf, sizeOf, startOf, type State } from "./game.js";
import { modelOf } from "./market.js";
import { placeOf, type Place } from "./places.js";

// Lounges for business passengers. A large one stands where the airline flies from, a small
// one may open in any city it flies to. Each is a standard one or a premium one, and grows
// with the airline by itself. Money is in millions.

type Lounged = Pick<State, "lounges" | "outposts" | "premium">;
/** The airline's lounges: at home and its bases first, then in other cities. */
export const loungesOf = ({ lounges, outposts }: Pick<State, "lounges" | "outposts">): string[] => [...lounges, ...outposts];
export const isPremium = ({ premium }: Pick<State, "premium">, city: string): boolean => premium.includes(city);

/** How many more business passengers fly: from the city, and to it. */
const RICH = { from: [0.2, 0.36], to: [0.1, 0.18] } as const;
export const richAt = (state: Lounged, from: string | undefined, to: string | undefined): number =>
  1 + (from && state.lounges.includes(from) ? RICH.from[isPremium(state, from) ? 1 : 0] : 0) + (to && (state.outposts.includes(to) || state.lounges.includes(to)) ? RICH.to[isPremium(state, to) ? 1 : 0] : 0);

/** What each adds to the airline's name, and the most that all of them do. */
const POINTS = { large: [3, 5], small: [1, 2] } as const;
export const LOUNGES_MOST = 12;
export const pointsOfLounge = (large: boolean, premium: boolean): number => POINTS[large ? "large" : "small"][premium ? 1 : 0];
export const loungePoints = (state: Lounged): number =>
  Math.min(LOUNGES_MOST, state.lounges.reduce((sum, city) => sum + pointsOfLounge(true, isPremium(state, city)), 0) + state.outposts.reduce((sum, city) => sum + pointsOfLounge(false, isPremium(state, city)), 0));

/** What a premium one costs, times a standard one. */
export const PREMIUM = 1.6;
const LARGE = { cost: 8, monthly: 0.28 };
const SMALL = { cost: 3, monthly: 0.06, each: 0.003 };
/** More aircraft than these at a city need a larger lounge: what each more costs, once and a month. */
const [ENOUGH, MORE, MORE_MONTHLY] = [10, 2, 0.05];
/** Whether the airline flies from there, so that its lounge is a large one. */
export const isLarge = (home: Place | string, state: Pick<State, "base" | "third">, city: string): boolean => city === (typeof home === "string" ? home : home.id) || basesOf(state).includes(city);
const beyond = (aircraft: number): number => Math.max(0, aircraft - ENOUGH);
const crowd = (state: State, city: string): number => beyond(basesOf(state).includes(city) ? aircraftAt(state, city) : sizeOf(state) - aircraftAt(state));
/** The aircraft that the flights to a city keep busy; flights from home do not say where they start. */
const coming = (home: Place, state: State, city: string): number => beyond(state.routes.reduce((sum, { to, from, model, flights }) => sum + (to === city ? (flights * hoursOf(modelOf(model), marketOf(placeOf(from ?? home.id)!, placeOf(to)!).distance)) / HOURS : 0), 0));
/** At home or at a base. */
export const loungeCost = (state: State, city: string, premium = false): number => Math.round((LARGE.cost + MORE * crowd(state, city)) * (premium ? PREMIUM : 1));
export const loungeMonthly = (state: State, city: string, premium = false): number => (LARGE.monthly + MORE_MONTHLY * crowd(state, city)) * (premium ? PREMIUM : 1);
/** In any city. */
export const costOfLounge = (home: Place, state: State, city: string, premium: boolean): number =>
  isLarge(home, state, city) ? loungeCost(state, city, premium) : Math.round((SMALL.cost + MORE * coming(home, state, city)) * (premium ? PREMIUM : 1));
export const monthlyOfLounge = (home: Place, state: State, city: string, premium: boolean): number =>
  isLarge(home, state, city) ? loungeMonthly(state, city, premium) : (SMALL.monthly + SMALL.each * sizeOf(state) + MORE_MONTHLY * coming(home, state, city)) * (premium ? PREMIUM : 1);
export const loungesMonthly = (home: Place, state: State): number => loungesOf(state).reduce((sum, city) => sum + monthlyOfLounge(home, state, city, isPremium(state, city)), 0);
/** What making it a premium one costs: the difference. */
export const upgradeCost = (home: Place, state: State, city: string): number => costOfLounge(home, state, city, true) - costOfLounge(home, state, city, false);

/** Of the others, those who fly with the airline so often that they may come in as well. */
const REGULARS = 0.04;
/** People who may use a lounge and leave from a city in a month: half of those on its flights. */
export const guestsAt = (home: Place, state: State, city: string): number =>
  state.routes.reduce((sum, route) => sum + (route.to === city || startOf(home, route).id === city ? guestsOf(resultOf(home, state, route)) / 2 : 0), 0);
const guestsOf = ({ passengers, business }: Pick<RouteResult, "passengers" | "business">): number => business + REGULARS * (passengers - business);
/** How many people one seat serves in a month: two a day. */
const SERVES = 60;
const FULL = 0.85;
/** Its seats follow its guests, with some to spare; a premium one gives them half as much room again. */
export function seatsOf(guests: number, premium: boolean): { seats: number; used: number } {
  const seats = Math.max(20, Math.ceil(guests / SERVES / FULL / 10) * 10) * (premium ? 1.5 : 1);
  return { seats, used: Math.min(1, guests / (seats * SERVES)) };
}
/** Cities it flies to without a lounge there, those with the most guests first. */
export const loungeIdeas = (home: Place, state: State): { city: string; guests: number }[] =>
  [...new Set(state.routes.map(({ to }) => to))].filter((city) => !loungesOf(state).includes(city) && !isLarge(home, state, city)).map((city) => ({ city, guests: guestsAt(home, state, city) })).sort((one, two) => two.guests - one.guests);
