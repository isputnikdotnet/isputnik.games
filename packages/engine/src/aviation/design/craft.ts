import { TODAY } from "../airline/years.js";
import type { Design, EngineSpec, Material, WingTip } from "./types.js";

// What aircraft builders could do in each year. A design says its year; one that says
// nothing is of today, and nothing here changes it.

export interface Craft {
  /** Weight of the structure and drag, against today; how much sooner air meets the speed of sound. */
  weight: number; drag: number; mach: number;
  /** An own engine: fuel and fan against today's, and the most it can push, kN. */
  sfc: number; fan: number; thrust: number;
  /** What the development costs against today: less had to be tested and proven. */
  develop: number;
}
const NOW: Craft = { weight: 1, drag: 1, mach: 0, sfc: 1, fan: 1, thrust: 520, develop: 1 };
/** What is known for some years; between them it changes evenly. */
const KNOWN: (Craft & { year: number })[] = [
  { year: 1960, weight: 1.2, drag: 1.45, mach: 0.03, sfc: 1.5, fan: 0.68, thrust: 100, develop: 0.35 },
  { year: 1970, weight: 1.17, drag: 1.38, mach: 0.02, sfc: 1.3, fan: 0.9, thrust: 220, develop: 0.5 },
  { year: 1980, weight: 1.14, drag: 1.3, mach: 0.01, sfc: 1.2, fan: 0.93, thrust: 250, develop: 0.62 },
  { year: 1985, weight: 1.12, drag: 1.25, mach: 0.005, sfc: 1.11, fan: 0.95, thrust: 270, develop: 0.7 },
  { year: 2000, weight: 1.07, drag: 1.14, mach: 0, sfc: 1.045, fan: 0.98, thrust: 430, develop: 0.85 },
  { year: 2012, weight: 1.06, drag: 1.12, mach: 0, sfc: 1.02, fan: 1, thrust: 510, develop: 0.95 },
  { year: TODAY, ...NOW }
];
const crafts = new Map<number, Craft>();
export function craftOf({ year = TODAY }: Pick<Design, "year">): Craft {
  if (year >= TODAY) return NOW;
  let craft = crafts.get(year);
  if (!craft) {
    const after = Math.max(1, KNOWN.findIndex((each) => each.year > year));
    const [one, two] = [KNOWN[after - 1]!, KNOWN[after]!];
    const part = Math.max(0, year - one.year) / (two.year - one.year);
    crafts.set(year, (craft = Object.fromEntries((Object.keys(NOW) as (keyof Craft)[]).map((key) => [key, one[key] + (two[key] - one[key]) * part])) as unknown as Craft));
  }
  return craft;
}

const MATERIALS_FROM: Record<Material, number> = { aluminium: 0, lithium: 1988, composite: 2008 };
const TIPS_FROM: Record<WingTip, number> = { none: 0, winglet: 1985, raked: 1995 };
export const materialsIn = (year: number): Material[] => (Object.keys(MATERIALS_FROM) as Material[]).filter((each) => MATERIALS_FROM[each] <= year);
export const tipThere = (tip: WingTip, year: number): boolean => TIPS_FROM[tip] <= year;
/** The shapes nobody has flown yet. */
export const futureThere = (year: number): boolean => year >= TODAY;

/** Engines of earlier years, and the first and last year each was sold: made up like the
 *  others, with the fuel and the size engines had then. */
export const EARLIER_ENGINES: readonly (EngineSpec & { from: number; until: number })[] = [
  { id: "f50", name: "Finch F50", maker: "Northgate", thrust: 50, fan: 0.85, weight: 1350, sfc: 0.86, price: 2.4, from: 1958, until: 1974 },
  { id: "f80", name: "Finch F80", maker: "Northgate", thrust: 78, fan: 1.35, weight: 1950, sfc: 0.8, price: 3.6, from: 1960, until: 1980 },
  { id: "f230", name: "Finch F230", maker: "Northgate", thrust: 230, fan: 2.2, weight: 3950, sfc: 0.625, price: 10.4, from: 1970, until: 1996 },
  { id: "f105", name: "Finch F105", maker: "Northgate", thrust: 105, fan: 1.55, weight: 1950, sfc: 0.6, price: 5.4, from: 1984, until: 2003 },
  { id: "f62", name: "Finch F62", maker: "Northgate", thrust: 62, fan: 1.2, weight: 1150, sfc: 0.6, price: 3.6, from: 1992, until: 2012 },
  { id: "p65", name: "Petrel P65", maker: "Halden", thrust: 65, fan: 1.05, weight: 1550, sfc: 0.79, price: 3.4, from: 1960, until: 1988 },
  { id: "p95", name: "Petrel P95", maker: "Halden", thrust: 93, fan: 1.25, weight: 2050, sfc: 0.71, price: 4.9, from: 1978, until: 2000 },
  { id: "p120", name: "Petrel P120", maker: "Halden", thrust: 120, fan: 1.7, weight: 2300, sfc: 0.575, price: 6.8, from: 1988, until: 2015 },
  { id: "p270", name: "Petrel P270", maker: "Halden", thrust: 270, fan: 2.4, weight: 4300, sfc: 0.57, price: 13.2, from: 1982, until: 2005 },
  { id: "s100", name: "Osprey S100", maker: "Vantor", thrust: 98, fan: 1.25, weight: 2300, sfc: 0.8, price: 4.4, from: 1960, until: 1984 },
  { id: "s200", name: "Osprey S200", maker: "Vantor", thrust: 205, fan: 2.35, weight: 4000, sfc: 0.64, price: 9.8, from: 1969, until: 1992 },
  { id: "s170", name: "Osprey S170", maker: "Vantor", thrust: 175, fan: 1.9, weight: 3300, sfc: 0.585, price: 8.8, from: 1983, until: 2006 },
  { id: "s330", name: "Osprey S330", maker: "Vantor", thrust: 330, fan: 2.5, weight: 5700, sfc: 0.55, price: 15.4, from: 1994, until: 2012 }
];
/** The first year of each engine that is sold today; the rest are new. */
export const ENGINES_FROM: Readonly<Record<string, number>> = {
  h75: 2002, h110: 1997, h140: 1997, h230: 1995, h330: 1996, h450: 1999, k70: 2014, k105: 2016, m130: 2016, m150: 2017, c220: 2011, c320: 2011, a380: 2015, a470: 2019
};

/** What a builder can use from the start of a year, for the news. */
export type Advance = "winglets" | "lithium" | "raked" | "composite";
const ADVANCES: Record<Advance, number> = { winglets: TIPS_FROM.winglet, lithium: MATERIALS_FROM.lithium, raked: TIPS_FROM.raked, composite: MATERIALS_FROM.composite };
export const advancesOf = (year: number): Advance[] => (Object.keys(ADVANCES) as Advance[]).filter((each) => ADVANCES[each] === year);
/** Cowls with teeth on the back edge. */
export const teethThere = (year: number): boolean => year >= 2005;

/** What the designer can start from in a year before today, and the first year of each. */
export const EARLY_STARTS = {
  regional: { passengers: 80, distance: 2000, from: 0 }, narrow: { passengers: 140, distance: 4500, from: 0 }, wide: { passengers: 250, distance: 7000, from: 1970 }, jumbo: { passengers: 370, distance: 9000, from: 1970 }
} as const;
