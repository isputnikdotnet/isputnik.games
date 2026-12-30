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
  { year: TODAY, people: 1, fare: 1 },
  // Nobody knows: it goes on as before, but slower. After the last year nothing changes.
  { year: 2050, people: 1.3, fare: 0.96 }
];
/** Travellers of a country in the last of these years, against what they would be if all the
 *  world went on growing alike: young countries grow faster, old ones slower. */
const AHEAD: Record<string, number> = {
  India: 1.5, Pakistan: 1.35, Bangladesh: 1.45, Nepal: 1.4, "Sri Lanka": 1.2, Vietnam: 1.35, Indonesia: 1.35, Philippines: 1.35, Uzbekistan: 1.3, Nigeria: 1.6, Kenya: 1.5, Ethiopia: 1.6, Egypt: 1.3, sa: 1.2,
  jp: 0.8, "South Korea": 0.85, Taiwan: 0.88, de: 0.9, Italy: 0.88, Greece: 0.9, by: 0.9
};
/** Countries that began to fly later than the west: their travellers in 1960, 1985 and 2000,
 *  against what the same city would have had if all the world had grown alike. */
const LATER: Record<string, readonly [number, number, number]> = {
  cn: [0.04, 0.1, 0.3], India: [0.12, 0.2, 0.35], Pakistan: [0.5, 0.6, 0.7], Bangladesh: [0.15, 0.2, 0.35], "Sri Lanka": [0.3, 0.4, 0.55], Nepal: [0.1, 0.3, 0.45], Maldives: [0.05, 0.2, 0.5],
  ae: [0.05, 0.15, 0.35], qa: [0.05, 0.12, 0.25], sa: [0.15, 0.6, 0.65], Oman: [0.05, 0.3, 0.4], Kuwait: [0.3, 0.7, 0.7], Bahrain: [0.3, 0.7, 0.7], Jordan: [0.3, 0.6, 0.6], Turkey: [0.15, 0.25, 0.5],
  Vietnam: [0.1, 0.1, 0.3], Indonesia: [0.15, 0.3, 0.45], Thailand: [0.15, 0.35, 0.7], Malaysia: [0.2, 0.4, 0.7], Philippines: [0.3, 0.4, 0.55], "South Korea": [0.05, 0.25, 0.65], Taiwan: [0.1, 0.5, 0.9],
  "Hong Kong": [0.3, 0.7, 1], Singapore: [0.3, 0.7, 0.9], Mongolia: [0.1, 0.15, 0.3], jp: [0.3, 0.8, 1],
  pl: [0.3, 0.35, 0.5], by: [0.5, 0.8, 0.4], Romania: [0.3, 0.35, 0.4], Kazakhstan: [0.5, 0.7, 0.5], Uzbekistan: [0.5, 0.7, 0.5], Georgia: [0.6, 0.9, 0.4], Armenia: [0.6, 0.9, 0.4], Azerbaijan: [0.6, 0.9, 0.4], Iceland: [0.3, 0.35, 0.5],
  Nigeria: [0.3, 0.7, 0.6], Kenya: [0.5, 0.6, 0.65], Ethiopia: [0.2, 0.25, 0.35], Egypt: [0.5, 0.7, 0.8], Brazil: [0.5, 0.7, 0.8], Colombia: [0.5, 0.6, 0.6], Peru: [0.4, 0.5, 0.5], Panama: [0.3, 0.4, 0.5]
};
const TURNS = [1960, 1985, 2000, TODAY];
/** Travellers of a country in a year against the rest of the world: 1 for those that grew with it. */
export function laterOf(country: string, year: number): number {
  const known = LATER[country];
  if (year > TODAY) return (AHEAD[country] ?? 1) ** Math.min(1, (year - TODAY) / (KNOWN_ERAS.at(-1)!.year - TODAY));
  if (!known || year === TODAY) return 1;
  const all = [...known, 1];
  const at = Math.max(1, TURNS.findIndex((turn) => turn >= year));
  const part = Math.max(0, year - TURNS[at - 1]!) / (TURNS[at]! - TURNS[at - 1]!);
  return all[at - 1]! * (all[at]! / all[at - 1]!) ** part;
}
/** From China itself it is felt about half as much: with all of its cities as they are now an
 *  airline there had it far too easy, and with those of the time it could not begin. The other
 *  late countries fly abroad, to neighbours that were late too, and that is hard enough. */
const [HOME_PART, HOME_LEAST] = [0.5, 0.42];
export const homeLater = (country: string, year: number): number => (country === "cn" ? Math.max(HOME_LEAST, laterOf(country, year) ** HOME_PART) : 1);
export function eraOf(year: number): Era {
  const after = KNOWN_ERAS.findIndex((each) => each.year >= year);
  if (after < 0) return KNOWN_ERAS.at(-1)!;
  if (after === 0) return KNOWN_ERAS[0]!;
  const [one, two] = [KNOWN_ERAS[after - 1]!, KNOWN_ERAS[after]!];
  const part = (year - one.year) / (two.year - one.year);
  const mix = (from: number, to: number): number => from * (to / from) ** part;
  return { people: mix(one.people, two.people), fare: mix(one.fare, two.fare) };
}
