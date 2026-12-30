import { TODAY, isStart } from "./years.js";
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

export const moneyFrom = (backer: Backer, city: City): number => round(backer.money * cityFactor(backer.kind, city));

/** Null when the choice names something that isn't there. */
export function found({ country: countryId, city: cityId, backer: kind, extras: taken, year = TODAY }: Choice): Founding | null {
  const country = COUNTRIES.find(({ id }) => id === countryId);
  const city = country?.cities.find(({ id }) => id === cityId);
  const backer = country?.backers.find((each) => each.kind === kind);
  if (!country || !city || !backer || !isStart(year)) return null;
  const extras = backer.extras.filter(({ id }) => taken.includes(id));
  const pledges: Pledge[] = [...backer.pledges, ...extras.map(({ pledge }) => pledge)].sort((one, two) => one.year - two.year);
  return {
    year, country, city, backer, extras, pledges,
    cash: moneyFrom(backer, city) + extras.reduce((sum, { money }) => sum + money, 0),
    loan: backer.loan,
    interest: (backer.loan * backer.interest) / 100,
    keeps: 100 - backer.share
  };
}

export type Difficulty = "easy" | "medium" | "hard";

/** As the computer player found it, for an airline that starts today and for one of 1960: what a sensible airline with its own money makes in
 *  three years from the biggest city, over $130 million, over $60 million, or less. */
const EASY = ["ae", "qa", "sa", "ru", "by", "cn"];
const HARD = ["au", "nz", "de", "fr", "ch", "dk"];
const EASY_THEN = ["us", "jp", "cn", "ae", "de", "fr", "sa"];
const HARD_THEN = ["by", "nz", "pl"];
export function difficultyOf({ id }: Country, year = TODAY): Difficulty {
  const [easy, hard] = year < TODAY ? [EASY_THEN, HARD_THEN] : [EASY, HARD];
  return easy.includes(id) ? "easy" : hard.includes(id) ? "hard" : "medium";
}
