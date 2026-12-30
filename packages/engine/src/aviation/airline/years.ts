// When an airline starts, and how much people flew in each year. An airline that
// starts today is the usual game: everything else is measured against it.

/** The year of an airline that starts today. */
export const TODAY = 2026;
/** The years an airline can start in. */
export const STARTS = [1960, 1970, 1985, 2000, TODAY] as const;
export type Start = (typeof STARTS)[number];
export const isStart = (year: unknown): year is Start => (STARTS as readonly unknown[]).includes(year);

/** The year it is for an airline: month 0 is January of the year it began. */
export const yearNow = ({ began, month }: { began: number; month: number }): number => began + Math.floor(month / 12);

export interface Era {
  /** People who want to fly, against today, and what they pay for a ticket, in today's money. */
  people: number; fare: number }
/** What is known for some years; between them it changes evenly. */
const KNOWN_ERAS: (Era & { year: number })[] = [
  { year: 1960, people: 0.21, fare: 1.8 },
  { year: 1970, people: 0.35, fare: 1.42 },
  { year: 1985, people: 0.52, fare: 1.18 },
  { year: 2000, people: 0.7, fare: 1.05 },
  { year: TODAY, people: 1, fare: 1 }
];
export function eraOf(year: number): Era {
  const after = KNOWN_ERAS.findIndex((each) => each.year >= year);
  if (after < 0) return KNOWN_ERAS.at(-1)!;
  if (after === 0) return KNOWN_ERAS[0]!;
  const [one, two] = [KNOWN_ERAS[after - 1]!, KNOWN_ERAS[after]!];
  const part = (year - one.year) / (two.year - one.year);
  const mix = (from: number, to: number): number => from * (to / from) ** part;
  return { people: mix(one.people, two.people), fare: mix(one.fare, two.fare) };
}
