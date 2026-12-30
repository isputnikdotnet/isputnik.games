import { TODAY, isStart, type Start } from "./years.js";
import { COUNTRIES, type Backer, type BackerKind, type City, type Country, type Extra, type Pledge } from "./world.js";

/** What the player chose. Money and promises are always worked out from it. */
export interface Choice {
  country: string;
  city: string;
  backer: BackerKind;
  /** Ids of the extra promises taken on. */
  extras: string[];
  /** The year it starts in; today when it says nothing. */
  year?: number;
}

export interface Founding {
  year: number;
  country: Country;
  city: City;
  backer: Backer;
  extras: Extra[];
  /** Millions of dollars in the bank on the first day. */
  cash: number;
  loan: number;
  /** What the loan costs each year, millions. */
  interest: number;
  /** What the player owns, percent. */
  keeps: number;
  pledges: Pledge[];
}

/** Private money likes a big city. A government pays more to open up a small one. */
export function cityFactor(kind: BackerKind, { travellers }: City): number {
  if (kind === "own") return 1;
  return kind === "state" ? 1.3 - 0.06 * travellers : 0.7 + 0.08 * travellers;
}

const round = (value: number): number => Math.round(value);

/** From a small city, a short runway, or before today, few far routes pay: a government asks less then. */
const SMALL = 2;
const SHORT = 2200;
const gentle = (city: City, year: Start): boolean => year < TODAY || city.travellers <= SMALL || city.runway < SHORT;
/** The promise as it is asked for from this city in the year the airline starts. */
export const askedIn = ({ early, ...pledge }: Pledge, city: City, year: Start = TODAY): Pledge => (early && gentle(city, year) ? { ...pledge, count: early } : pledge);
export const moneyFrom = ({ kind, money, early }: Backer, city: City, year: Start = TODAY): number => round((early && gentle(city, year) ? early : money) * cityFactor(kind, city));

/** Null when the choice names something that isn't there. */
export function found({ country: countryId, city: cityId, backer: kind, extras: taken, year = TODAY }: Choice): Founding | null {
  const country = COUNTRIES.find(({ id }) => id === countryId);
  const city = country?.cities.find(({ id }) => id === cityId);
  const backer = country?.backers.find((each) => each.kind === kind);
  if (!country || !city || !backer || !isStart(year)) return null;
  const extras = backer.extras.filter(({ id }) => taken.includes(id)).map((each) => ({ ...each, pledge: askedIn(each.pledge, city, year) }));
  const pledges: Pledge[] = [...backer.pledges.map((pledge) => askedIn(pledge, city, year)), ...extras.map(({ pledge }) => pledge)].sort((one, two) => one.year - two.year);
  return {
    year, country, city, backer, extras, pledges,
    cash: moneyFrom(backer, city, year) + extras.reduce((sum, { money }) => sum + money, 0),
    loan: backer.loan,
    interest: (backer.loan * backer.interest) / 100,
    keeps: 100 - backer.share
  };
}

export type Difficulty = "easy" | "medium" | "hard";

/** As the computer player found it for each year an airline can start in: what a sensible
 *  one with its own money makes in three years from the biggest city, over $130 million,
 *  over $60 million, or less. */
const RATED: Record<Start, { easy: string[]; hard: string[] }> = {
  1960: { easy: ["us", "jp", "ae"], hard: ["by", "pl", "nz", "ru", "dk", "au", "fi"] },
  1970: { easy: ["us", "ae", "cn", "jp", "es", "sa", "no"], hard: ["by", "pl", "dk", "nz", "ru"] },
  1985: { easy: ["us", "cn", "jp", "es", "sa", "no", "ae"], hard: ["by", "pl", "dk", "ru", "nz"] },
  2000: { easy: ["us", "cn", "jp", "ae", "no", "sa", "fr", "qa"], hard: ["by", "pl", "dk"] },
  [TODAY]: { easy: ["ae", "qa", "sa", "ru", "by", "cn"], hard: ["au", "nz", "de", "fr", "ch", "dk"] }
};
export function difficultyOf({ id }: Country, year: Start = TODAY): Difficulty {
  const { easy, hard } = RATED[year];
  return easy.includes(id) ? "easy" : hard.includes(id) ? "hard" : "medium";
}
