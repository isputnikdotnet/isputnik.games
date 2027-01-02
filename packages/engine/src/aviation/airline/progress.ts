import { BRAND_BEST } from "./brand.js";
import { placeOf, type Place } from "./places.js";
import type { Study } from "./makers.js";
import type { News, State } from "./game.js";

// What a young airline can't do yet. Each step opens by itself as soon as the airline has
// come far enough, and then lets it do something new, or helps it for good.

export const BRANCHES = ["name", "network", "state", "makers"] as const;
export type Branch = (typeof BRANCHES)[number];
export const STEP_IDS = ["board", "best", "lounge", "partner", "terminal", "alliance", "base", "local", "takeOver", "third", "manager", "crews", "schools", "owners", "region", "business", "official", "taxes", "order", "company", "future"] as const;
export type StepId = (typeof STEP_IDS)[number];
/** How far an airline must have come. */
export interface Want { kind: MarkKind; count: number }
export interface Step {
  id: StepId; branch: Branch;
  /** Where it stands in its branch, for the picture. */
  col: number; row: number;
  needs: readonly StepId[];
  /** Without one it is open from the first day. */
  want?: Want;
  /** Not before so many months, so that a fast airline has something to look forward to. */
  after?: number;
}
export const STEPS: readonly Step[] = [
  { id: "board", branch: "name", col: 0, row: 1, needs: [] },
  { id: "best", branch: "name", col: 1, row: 0, needs: ["board"], want: { kind: "name", count: 55 }, after: 14 },
  { id: "lounge", branch: "name", col: 1, row: 1, needs: ["board"], want: { kind: "routes", count: 4 }, after: 4 },
  { id: "partner", branch: "name", col: 2, row: 1, needs: ["lounge"], want: { kind: "routes", count: 8 }, after: 10 },
  { id: "terminal", branch: "name", col: 2, row: 2, needs: ["lounge"], want: { kind: "fleet", count: 12 }, after: 22 },
  { id: "alliance", branch: "name", col: 3, row: 1, needs: ["partner"], want: { kind: "routes", count: 20 }, after: 26 },
  { id: "base", branch: "network", col: 0, row: 0, needs: [], want: { kind: "routes", count: 5 }, after: 12 },
  { id: "local", branch: "network", col: 1, row: 0, needs: ["base"], want: { kind: "routes", count: 12 }, after: 20 },
  { id: "takeOver", branch: "network", col: 2, row: 0, needs: ["local"], want: { kind: "routes", count: 30 }, after: 36 },
  { id: "third", branch: "network", col: 2, row: 1, needs: ["local"], want: { kind: "fleet", count: 20 }, after: 24 },
  { id: "manager", branch: "network", col: 0, row: 1, needs: [], want: { kind: "routes", count: 5 }, after: 3 },
  { id: "crews", branch: "network", col: 1, row: 1, needs: ["manager"], want: { kind: "fleet", count: 15 }, after: 18 },
  { id: "schools", branch: "network", col: 1, row: 2, needs: ["manager"], want: { kind: "fleet", count: 6 }, after: 14 },
  { id: "owners", branch: "network", col: 2, row: 2, needs: ["schools"], want: { kind: "fleet", count: 10 }, after: 36 },
  { id: "region", branch: "state", col: 0, row: 0, needs: [] },
  { id: "business", branch: "state", col: 1, row: 0, needs: ["region"], want: { kind: "routes", count: 8 }, after: 8 },
  { id: "official", branch: "state", col: 1, row: 1, needs: ["region"], want: { kind: "contracts", count: 1 } },
  { id: "taxes", branch: "state", col: 2, row: 0, needs: ["business", "official"], want: { kind: "contracts", count: 3 } },
  { id: "order", branch: "makers", col: 0, row: 0, needs: [], want: { kind: "fleet", count: 3 }, after: 6 },
  { id: "company", branch: "makers", col: 0, row: 1, needs: [] },
  { id: "future", branch: "makers", col: 1, row: 1, needs: ["company"], want: { kind: "built", count: 1 } }
];
const BY_ID = new Map<string, Step>(STEPS.map((step) => [step.id, step]));
export const stepOf = (id: string): Step | undefined => BY_ID.get(id);
/** What is open on the first day. */
export const FIRST_STEPS: readonly StepId[] = STEPS.filter(({ needs, want }) => !want && needs.length === 0).map(({ id }) => id);

/** Seats of the largest aircraft that a company may build before it has finished one. */
export const SMALL_SEATS = 110;
/** What better rosters take off the crews' pay. */
export const CREWS_SAVE = 0.04;
/** The state asks for tax only from so many times the usual profit. */
export const TAX_EASE = 2;

type Opened = Pick<State, "steps">;
export const has = ({ steps }: Opened, id: StepId): boolean => steps.includes(id);
export const reached = (home: Place, state: Marked, { needs, want, after = 0 }: Step): boolean => state.month >= after && needs.every((id) => has(state, id)) && (!want || markNow(home, state, want.kind) >= want.count);
/** Opens everything the airline has come far enough for, in the order in which it opens. */
function opening(home: Place, state: Marked): StepId[] {
  const steps = [...state.steps];
  for (const step of STEPS) if (!steps.includes(step.id) && reached(home, { ...state, steps }, step)) steps.push(step.id);
  return steps.slice(state.steps.length);
}
/** The airline with all that is open by now; it is told once. */
export function grown(home: Place, state: State): State {
  const steps = state.closed ? [] : opening(home, state);
  if (!steps.length) return state;
  const news = steps.map((step): News => ({ month: state.month, kind: "opened", step }));
  return { ...state, steps: STEP_IDS.filter((id) => has(state, id) || steps.includes(id)), news: [...state.news, ...news] };
}

/** Its first aircraft is a small one of a shape that is known; after that a company may build anything. */
export const buildLock = (state: Opened, { model, risky }: Pick<Study, "model" | "risky">): StepId | null => (!has(state, "future") && (risky || model.seats > SMALL_SEATS) ? "future" : null);

// ---------------------------------------------------------------- Marks

export type MarkKind = "routes" | "fleet" | "carried" | "abroad" | "name" | "profit" | "contracts" | "built" | "sold" | "kept" | "goals";
export interface Mark { id: string; kind: MarkKind; count: number }
const LADDERS: Record<MarkKind, readonly number[]> = {
  routes: [3, 10, 25, 45, 80],
  fleet: [5, 15, 30, 60, 100],
  carried: [50_000, 250_000, 700_000, 1_500_000],
  abroad: [8, 20, 35],
  name: [60, 70, 80],
  profit: [1, 60, 250, 800, 2000],
  contracts: [1, 3, 6],
  built: [1, 2, 4],
  sold: [50, 250, 1000],
  kept: [1, 3],
  goals: [1, 3]
};
export const MARKS: readonly Mark[] = (Object.entries(LADDERS) as [MarkKind, (typeof LADDERS)[MarkKind]][]).flatMap(([kind, steps]) => steps.map((count) => ({ id: `${kind}-${count}`, kind, count })));
export const markOf = (id: string): Mark | undefined => MARKS.find((mark) => mark.id === id);

type Marked = Omit<State, "marks">;
/** How far the airline has come towards marks of a kind. Money is what the last twelve months brought. */
export function markNow(home: Place, state: Marked, kind: MarkKind): number {
  switch (kind) {
    case "routes": return state.routes.length;
    case "fleet": return state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);
    case "carried": return state.history.at(-1)?.passengers ?? 0;
    case "abroad": return new Set(state.routes.map(({ to }) => placeOf(to)!.country).filter((country) => country !== home.country)).size;
    case "name": return Math.floor(state.regard);
    case "profit": return state.month < 12 ? 0 : Math.max(0, state.history.slice(-12).reduce((sum, { profit }) => sum + profit, 0));
    case "contracts": return state.finished;
    case "built": return state.lines.length;
    case "sold": return Math.floor(state.lines.reduce((sum, { sold }) => sum + sold, 0));
    case "kept": return Object.values(state.judged).filter(Boolean).length;
    case "goals": return state.goals.filter(({ kept }) => kept).length;
  }
}
/** Marks it has reached now and didn't have before. */
export const newMarks = (home: Place, state: State): Mark[] => MARKS.filter(({ id, kind, count }) => !state.marks.includes(id) && markNow(home, state, kind) >= count);

/** Steps an airline from before there were any had taken already, by what it does. */
function usedSteps(state: Omit<State, "steps" | "marks">): StepId[] {
  const used = new Set<StepId>();
  const use = (id: StepId): void => { used.add(id); stepOf(id)!.needs.forEach(use); };
  if (state.service.plans.length) use("board");
  if (Object.values(state.style).some((level) => level === BRAND_BEST)) use("best");
  if (state.lounges.length || state.outposts?.length) use("lounge");
  if (state.partners.length) use(state.partners.length > 1 ? "alliance" : "partner");
  if (state.terminals.length) use("terminal");
  if (state.base) use("base");
  if (state.third) use("third");
  if (state.bought.length) use("takeOver");
  if (state.manager) use("manager");
  if (state.schools.length) use("schools");
  if (state.owners) use("owners");
  if (state.orders.length) use("order");
  if (state.lines.length || state.project) use("future");
  return STEP_IDS.filter((id) => used.has(id));
}
/** What is kept of all this, made safe. An airline keeps what it does already, and has all
 *  that is open for one that has come as far. */
export function soundProgress(home: Place, state: Omit<State, "steps" | "marks">, kept: Partial<State>): Pick<State, "steps" | "marks"> {
  const had = Array.isArray(kept.steps) ? STEP_IDS.filter((id) => kept.steps!.includes(id)) : usedSteps(state);
  const steps = [...had, ...opening(home, { ...state, steps: had })];
  const marks = Array.isArray(kept.marks) ? [...new Set(kept.marks)].filter((id) => markOf(id)) : newMarks(home, { ...state, steps, marks: [] }).map(({ id }) => id);
  return { steps: STEP_IDS.filter((id) => steps.includes(id)), marks };
}
