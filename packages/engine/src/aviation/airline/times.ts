import type { Cabin } from "./cabins.js";
import { TODAY } from "./years.js";

// What each year had: what fuel cost, what a cabin could have in it, and which rivals
// and fast trains there were. From TODAY on nothing here changes anything.

/** Fuel against today's price, in today's money: what is known; between them it changes
 *  evenly. It is the same for a whole year, so a forecast is always true. */
const FUELS: readonly [year: number, price: number][] = [
  [1960, 0.6], [1970, 0.5], [1973, 0.55], [1974, 0.9], [1978, 0.9], [1979, 1.1], [1981, 1.4], [1983, 1.3], [1985, 1.2], [1986, 0.85], [1989, 0.85], [1990, 1], [1994, 0.75], [1998, 0.6],
  [1999, 0.65], [2000, 0.85], [2002, 0.8], [2004, 1], [2005, 1.2], [2007, 1.35], [2008, 1.6], [2009, 1.1], [2011, 1.45], [2014, 1.4], [2015, 1], [2016, 0.9], [2019, 1.05], [2020, 0.8], [2022, 1.4], [2023, 1.2], [2025, 1], [TODAY, 1]
];
export function fuelIn(year: number): number {
  if (year >= TODAY) return 1;
  const after = Math.max(1, FUELS.findIndex(([known]) => known > year));
  const [[from, low], [to, high]] = [FUELS[after - 1]!, FUELS[after]!];
  return low + ((high - low) * Math.max(0, year - from)) / (to - from);
}
/** A change from one year to the next that everybody talks about. */
export const TALKED = 0.15;

/** The first year of films for the whole cabin, of a screen at every seat, of seats that
 *  turn into beds, of wifi, and of films on people's own phones in place of the big screen. */
export const SINCE = { films: 1965, screens: 1990, beds: 1998, wifi: 2008 } as const;
export type Novelty = keyof typeof SINCE;
export const NOVELTIES = Object.keys(SINCE) as Novelty[];
export const PHONES = 2012;
/** Smaller news in cabins: more legroom for a dearer ticket, coloured light, USB and sockets, business seats with a door, and large screens. */
export const FITTED_SINCE = { plus: 1992, light: 2007, power: 2010, doors: 2017, large: 2018 } as const;
export const canFit = (what: keyof typeof FITTED_SINCE, year: number): boolean => year >= FITTED_SINCE[what];
export const isThere = (what: Novelty, year: number): boolean => year >= SINCE[what];
/** The best films there are: 0 for none. */
export const screensIn = (year: number): Cabin["screens"] => (canFit("large", year) ? 3 : isThere("screens", year) ? 2 : isThere("films", year) ? 1 : 0);
/** The same cabin with only what there was. */
export function timely({ power, light, doors, plus, ...cabin }: Cabin, year: number): Cabin {
  return {
    ...cabin, screens: Math.min(cabin.screens, screensIn(year)) as Cabin["screens"], beds: cabin.beds && isThere("beds", year), wifi: cabin.wifi && isThere("wifi", year),
    ...(power && canFit("power", year) ? { power } : {}), ...(light && canFit("light", year) ? { light } : {}), ...(doors && canFit("doors", year) ? { doors } : {}), ...(plus && canFit("plus", year) ? { plus } : {})
  };
}

/** Until then tickets had fixed prices, and there were no cheap airlines. */
const CHEAP_FROM: Record<string, number> = {
  us: 1979, ca: 1996, de: 1995, fr: 1995, es: 1995, pl: 2003, ae: 2003, qa: 2005, sa: 2007, ru: 2006, by: 2012, cn: 2005, jp: 1998, au: 1991, nz: 1996, ch: 1995, se: 1995, no: 1995, dk: 1995, fi: 1995
};
export const cheapFrom = (country: string): number => CHEAP_FROM[country] ?? 1995;

/** The first fast train of each country that has them. */
const TRAINS_FROM: Record<string, number> = { jp: 1964, fr: 1981, de: 1991, es: 1992, ch: 2004, cn: 2007, pl: 2014, sa: 2018 };
export const trainsIn = (country: string, year: number): boolean => year >= (TRAINS_FROM[country] ?? TODAY);
