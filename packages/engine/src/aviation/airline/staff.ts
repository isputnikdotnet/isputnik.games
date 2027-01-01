import type { State } from "./game.js";
import { sizeThen } from "./grand.js";

// What an airline does for the people who work for it: schools of its own, and shares in
// the company for those who stay. Both cost money first and pay back over years.

export const SCHOOLS = ["pilots", "cabin"] as const;
export type SchoolKind = (typeof SCHOOLS)[number];
/** A school, and the month it opens. */
export interface School { kind: SchoolKind; ready: number }
/** What each costs to build, in millions of today, and the months that takes. */
const BUILD: Record<SchoolKind, number> = { pilots: 12, cabin: 5 };
export const SCHOOL_MONTHS: Record<SchoolKind, number> = { pilots: 12, cabin: 6 };
/** What it costs a month: once, and for every aircraft. */
const ONCE: Record<SchoolKind, number> = { pilots: 0.05, cabin: 0.03 };
const EACH: Record<SchoolKind, number> = { pilots: 0.006, cabin: 0.004 };
/** The part of the crews' pay it saves, and what it adds to the name. */
export const SCHOOL_SAVES: Record<SchoolKind, number> = { pilots: 0.04, cabin: 0.02 };
export const SCHOOL_POINTS: Record<SchoolKind, number> = { pilots: 2, cabin: 4 };
/** Well trained pilots fly in weather that keeps others on the ground: so much less is lost. */
export const WEATHER_SAVED = 0.5;

type Staffed = Pick<State, "schools" | "month">;
export const schoolOpen = ({ schools, month }: Staffed, kind: SchoolKind): boolean => schools.some((each) => each.kind === kind && each.ready <= month);
const sum = (state: Staffed, of: Record<SchoolKind, number>): number => SCHOOLS.reduce((all, kind) => all + (schoolOpen(state, kind) ? of[kind] : 0), 0);
export const schoolCost = (state: Pick<State, "began" | "month">, kind: SchoolKind): number => Math.max(0.5, Math.round(BUILD[kind] * sizeThen(state) * 2) / 2);
export const schoolMonthly = (kind: SchoolKind, aircraft: number): number => ONCE[kind] + EACH[kind] * aircraft;

/** How much the company gives: 1 is some, 2 is a lot. `part` is what the crews own by now, 0 to 1. */
export interface Owners { level: 1 | 2; part: number }
export const OWNER_LEVELS = [1, 2] as const;
/** What the company pays every month, as a part of the crews' pay, and the most they come to own. */
export const OWNERS_PAY = { 1: 0.03, 2: 0.06 } as const;
export const OWNERS_PART = { 1: 0.04, 2: 0.08 } as const;
/** Somebody gets shares after so many years of work, and in so many years all of them are given out. */
export const SERVED_YEARS = 3;
export const OWNERS_YEARS = 5;
const MOST_PART = OWNERS_PART[2];
/** From this part on nobody strikes: they would strike against themselves. */
export const NO_STRIKES = 0.06;
const OWNERS_POINTS = 8;
const OWNERS_SAVE = 0.08;
/** Crews that own all they can wait three times as long before they ask for more pay. */
const PATIENT = 2;
/** What it costs the name when the shares are taken back. */
export const TAKEN_BACK = 5;

type Owned = Pick<State, "owners">;
export const ownedPart = ({ owners }: Owned): number => owners?.part ?? 0;
/** 0 without shares, 1 when the crews own all they can. */
export const loyalty = (state: Owned): number => Math.min(1, ownedPart(state) / MOST_PART);
export const noStrikes = (state: Owned): boolean => ownedPart(state) >= NO_STRIKES - 1e-9;
/** They ask for a step less. */
export const modest = (state: Owned): boolean => loyalty(state) >= 0.5 - 1e-9;
export const patience = (state: Owned): number => 1 + PATIENT * loyalty(state);
/** Every month a little more is theirs, up to what the company gives. */
export const ownersNext = ({ owners }: Owned): Owners | null => {
  if (!owners) return null;
  const most = OWNERS_PART[owners.level];
  return owners.part >= most ? owners : { ...owners, part: Math.min(most, owners.part + most / (OWNERS_YEARS * 12)) };
};

/** What all this adds to the name, and the part of their pay it saves. */
export const schoolPoints = (state: Staffed): number => sum(state, SCHOOL_POINTS);
export const ownersPoints = (state: Owned): number => OWNERS_POINTS * loyalty(state);
export const staffSaves = (state: Staffed & Owned): number => sum(state, SCHOOL_SAVES) + OWNERS_SAVE * loyalty(state);
/** What schools and shares cost, millions a month, for crews that are paid so much. */
export function staffCost(state: Staffed & Owned & Pick<State, "fleet">, pay: number): number {
  const aircraft = state.fleet.reduce((all, { owned, rented }) => all + owned + rented, 0);
  return SCHOOLS.reduce((all, kind) => all + (schoolOpen(state, kind) ? schoolMonthly(kind, aircraft) : 0), 0) + (state.owners ? OWNERS_PAY[state.owners.level] * pay : 0);
}
/** The airline once its schools are open and all the shares are given out. */
export const staffLater = (state: State): State => ({ ...state, schools: state.schools.map((each) => ({ ...each, ready: Math.min(each.ready, state.month) })), owners: state.owners && { ...state.owners, part: Math.max(state.owners.part, OWNERS_PART[state.owners.level]) } });

/** Kept values made safe. */
export const soundSchools = (value: unknown): School[] => (Array.isArray(value) ? SCHOOLS.flatMap((kind) => {
  const had = value.find((each) => each?.kind === kind && Number.isFinite(each.ready)) as School | undefined;
  return had ? [{ kind, ready: had.ready }] : [];
}) : []);
export const soundOwners = (value: unknown): Owners | null => {
  const { level, part } = (typeof value === "object" && value ? value : {}) as Partial<Owners>;
  return (level === 1 || level === 2) && Number.isFinite(part) ? { level, part: Math.min(MOST_PART, Math.max(0, part!)) } : null;
};
