import type { State } from "./game.js";
import { sizeThen } from "./grand.js";

// What an airline does for the people who work for it: schools of its own, and shares in
// the company for those who stay. Both cost money first and pay back over years.

export const SCHOOLS = ["pilots", "cabin", "mechanics"] as const;
export type SchoolKind = (typeof SCHOOLS)[number];
/** What can be added to a school that is open: better things to learn with, and places for students of other airlines. */
export const SCHOOL_PARTS = ["better", "guests"] as const;
export type SchoolPart = (typeof SCHOOL_PARTS)[number];
/** A school, and the month it opens; and those its additions do. */
export interface School { kind: SchoolKind; ready: number; better?: number; guests?: number }
/** What each costs to build, in millions of today, and the months that takes. */
const BUILD: Record<SchoolKind, number> = { pilots: 12, cabin: 5, mechanics: 8 };
export const SCHOOL_MONTHS: Record<SchoolKind, number> = { pilots: 12, cabin: 6, mechanics: 9 };
const PART_BUILD: Record<SchoolPart, Record<SchoolKind, number>> = { better: { pilots: 14, cabin: 4, mechanics: 9 }, guests: { pilots: 7, cabin: 2.5, mechanics: 4.5 } };
export const PART_MONTHS: Record<SchoolPart, number> = { better: 6, guests: 4 };
/** What it costs a month: once, and for every aircraft. */
const ONCE: Record<SchoolKind, number> = { pilots: 0.05, cabin: 0.03, mechanics: 0.04 };
const EACH: Record<SchoolKind, number> = { pilots: 0.006, cabin: 0.004, mechanics: 0.005 };
/** Better things to learn with cost so much more to keep. */
const KEEP_BETTER = 0.4;
/** The part of the crews' pay it saves, or of the repairs, and what it adds to the name. */
export const SCHOOL_SAVES: Record<SchoolKind, number> = { pilots: 0.04, cabin: 0.02, mechanics: 0.05 };
export const SCHOOL_POINTS: Record<SchoolKind, number> = { pilots: 2, cabin: 4, mechanics: 1 };
/** And what better things to learn with add to that. */
export const BETTER_SAVES: Record<SchoolKind, number> = { pilots: 0.03, cabin: 0.01, mechanics: 0.04 };
export const BETTER_POINTS: Record<SchoolKind, number> = { pilots: 1, cabin: 2, mechanics: 1 };
/** What students of other airlines pay a month, millions of today, when everybody knows the airline's name. */
const GUESTS_PAY: Record<SchoolKind, number> = { pilots: 0.36, cabin: 0.13, mechanics: 0.23 };
/** Crews for new aircraft learn their work so much faster. */
export const LEARN_FASTER = { school: 0.3, better: 0.3 } as const;
/** Good mechanics put right what keeps a model on the ground: so much less is lost. */
export const GROUNDED_SAVED = 0.5;
/** Well trained pilots fly in weather that keeps others on the ground: so much less is lost. */
export const WEATHER_SAVED = 0.5;

type Staffed = Pick<State, "schools" | "month">;
export const schoolOpen = ({ schools, month }: Staffed, kind: SchoolKind): boolean => schools.some((each) => each.kind === kind && each.ready <= month);
/** Whether an addition is there and in use. */
export const partOpen = (state: Staffed, kind: SchoolKind, part: SchoolPart): boolean => schoolOpen(state, kind) && state.schools.some((each) => each.kind === kind && each[part] !== undefined && each[part] <= state.month);
/** What one school gives now. */
const given = (state: Staffed, kind: SchoolKind, school: Record<SchoolKind, number>, better: Record<SchoolKind, number>): number => (schoolOpen(state, kind) ? school[kind] + (partOpen(state, kind, "better") ? better[kind] : 0) : 0);
const pointsOf = (state: Staffed, kind: SchoolKind): number => given(state, kind, SCHOOL_POINTS, BETTER_POINTS);
export const savedBy = (state: Staffed, kind: SchoolKind): number => given(state, kind, SCHOOL_SAVES, BETTER_SAVES);
type Sized = Pick<State, "began" | "month" | "fleet">;
const aircraftOf = ({ fleet }: Pick<State, "fleet">): number => fleet.reduce((all, { owned, rented }) => all + owned + rented, 0);
/** A larger airline trains more people: its schools are larger and cost more to build. */
const roomy = (state: Sized): number => 0.75 + 0.02 * aircraftOf(state);
const priced = (state: Sized, today: number): number => Math.max(0.5, Math.round(today * sizeThen(state) * 2) / 2);
export const schoolCost = (state: Sized, kind: SchoolKind): number => priced(state, BUILD[kind] * roomy(state));
export const partCost = (state: Sized, kind: SchoolKind, part: SchoolPart): number => priced(state, PART_BUILD[part][kind] * (part === "better" ? roomy(state) : 1));
export const schoolMonthly = (kind: SchoolKind, aircraft: number, better = false): number => (ONCE[kind] + EACH[kind] * aircraft) * (better ? 1 + KEEP_BETTER : 1);
/** What students of other airlines pay a month: they want to learn where the name is good. */
export const guestsPay = (state: Pick<State, "began" | "month" | "regard">, kind: SchoolKind): number => GUESTS_PAY[kind] * sizeThen(state) * Math.min(1, Math.max(0.2, state.regard / 100));
/** How much faster crews for new aircraft learn their work. */
export const learnTimes = (state: Staffed): number => 1 + (schoolOpen(state, "pilots") ? LEARN_FASTER.school : 0) + (partOpen(state, "pilots", "better") ? LEARN_FASTER.better : 0);
/** The part of the repairs its own mechanics save. */
export const repairSaves = (state: Staffed): number => savedBy(state, "mechanics");

/** How much the company gives: 1 is some, 2 is a lot. `part` is what the crews own by now, 0 to 1. */
export interface Owners { level: 1 | 2; part: number; /** They get a part of every month's profit. */ bonus?: true; /** One of them sits on the board. */ seat?: true }
export const OWNER_EXTRAS = ["bonus", "seat"] as const;
export type OwnerExtra = (typeof OWNER_EXTRAS)[number];
/** The part of a month's profit that crews get: nothing when there is none. */
export const BONUS = 0.04;
/** What that saves, as a part of their pay: fewer leave, and fewer must be taught. */
export const BONUS_SAVES = 0.02;
/** From this part on they can have a seat on the board. */
export const SEAT_FROM = 0.04;
/** With a seat they know why the company says no: they are unhappy for so much less time. */
export const SEAT_CALMS = 0.5;
/** What each adds to the name, and what it costs the name to end it. */
export const EXTRA_POINTS: Record<OwnerExtra, number> = { bonus: 3, seat: 2 };
export const EXTRA_BACK: Record<OwnerExtra, number> = { bonus: 3, seat: 4 };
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
export const schoolPoints = (state: Staffed): number => SCHOOLS.reduce((all, kind) => all + pointsOf(state, kind), 0);
export const SCHOOLS_MOST = SCHOOLS.reduce((all, kind) => all + SCHOOL_POINTS[kind] + BETTER_POINTS[kind], 0);
export const ownersPoints = (state: Owned): number => OWNERS_POINTS * loyalty(state) + OWNER_EXTRAS.reduce((all, each) => all + (state.owners?.[each] ? EXTRA_POINTS[each] : 0), 0);
export const OWNERS_MOST = OWNERS_POINTS + EXTRA_POINTS.bonus + EXTRA_POINTS.seat;
/** What crews get of a month's profit before tax, millions. */
export const bonusOf = ({ owners }: Owned, profit: number): number => (owners?.bonus ? BONUS * Math.max(0, profit) : 0);
/** When crews come to own such a part: 0 now, null never at this level. */
export const monthsTo = ({ owners }: Owned, part: number): number | null => {
  if (!owners || OWNERS_PART[owners.level] < part - 1e-9) return null;
  return Math.max(0, Math.ceil(((part - owners.part) / OWNERS_PART[owners.level]) * OWNERS_YEARS * 12 - 1e-6));
};
/** What ending the shares costs the name. */
export const takenBack = ({ owners }: Owned): number => TAKEN_BACK + (owners?.seat ? EXTRA_BACK.seat : 0);
export const staffSaves = (state: Staffed & Owned): number => savedBy(state, "pilots") + savedBy(state, "cabin") + OWNERS_SAVE * loyalty(state) + (state.owners?.bonus ? BONUS_SAVES : 0);
/** What schools and shares cost, millions a month, for crews that are paid so much: less what students of other airlines pay. */
export function staffCost(state: Staffed & Owned & Pick<State, "fleet" | "began" | "regard">, pay: number): number {
  const aircraft = aircraftOf(state);
  return SCHOOLS.reduce((all, kind) => all + (schoolOpen(state, kind) ? schoolMonthly(kind, aircraft, partOpen(state, kind, "better")) - (partOpen(state, kind, "guests") ? guestsPay(state, kind) : 0) : 0), 0) + (state.owners ? OWNERS_PAY[state.owners.level] * pay : 0);
}
/** The airline once its schools are open and all the shares are given out. */
export const staffLater = (state: State): State => ({ ...state, schools: state.schools.map((each) => ({ ...each, ready: Math.min(each.ready, state.month), ...Object.fromEntries(SCHOOL_PARTS.flatMap((part) => (each[part] === undefined ? [] : [[part, Math.min(each[part], state.month)]]))) })), owners: state.owners && { ...state.owners, part: Math.max(state.owners.part, OWNERS_PART[state.owners.level]) } });

/** Kept values made safe. */
export const soundSchools = (value: unknown): School[] => (Array.isArray(value) ? SCHOOLS.flatMap((kind) => {
  const had = value.find((each) => each?.kind === kind && Number.isFinite(each.ready)) as School | undefined;
  return had ? [{ kind, ready: had.ready, ...Object.fromEntries(SCHOOL_PARTS.flatMap((part) => (Number.isFinite(had[part]) ? [[part, had[part]]] : []))) }] : [];
}) : []);
export const soundOwners = (value: unknown): Owners | null => {
  const { level, part, bonus, seat } = (typeof value === "object" && value ? value : {}) as Partial<Owners>;
  return (level === 1 || level === 2) && Number.isFinite(part) ? { level, part: Math.min(MOST_PART, Math.max(0, part!)), ...(bonus === true ? { bonus } : {}), ...(seat === true ? { seat } : {}) } : null;
};
