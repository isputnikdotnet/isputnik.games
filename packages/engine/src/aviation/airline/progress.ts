import { BRAND_BEST } from "./brand.js";
import { placeOf, type Place } from "./places.js";
import { sizeThen } from "./grand.js";
import type { Study } from "./makers.js";
import type { State } from "./game.js";

// What a young airline can't do yet. What it reaches (its marks) gives points, and
// points open steps: each step lets it do something new, or helps it for good. Money is
// in millions of dollars, as much as an airline of today would pay.

export const BRANCHES = ["name", "network", "state", "makers"] as const;
export type Branch = (typeof BRANCHES)[number];
export const STEP_IDS = ["board", "best", "lounge", "partner", "terminal", "alliance", "base", "local", "takeOver", "manager", "crews", "region", "business", "official", "taxes", "order", "company", "small", "medium", "large", "future"] as const;
export type StepId = (typeof STEP_IDS)[number];
/** What an airline must have beside the points. */
export interface Want { kind: "name" | "routes" | "contracts"; count: number }
export interface Step {
  id: StepId; branch: Branch;
  /** Where it stands in its branch, for the picture. */
  col: number; row: number;
  needs: readonly StepId[]; points: number;
  cost?: number;
  /** Months of research before it opens. */
  months?: number;
  wants?: Want;
}
export const STEPS: readonly Step[] = [
  { id: "board", branch: "name", col: 0, row: 1, needs: [], points: 1 },
  { id: "best", branch: "name", col: 1, row: 0, needs: ["board"], points: 1, wants: { kind: "name", count: 55 } },
  { id: "lounge", branch: "name", col: 1, row: 1, needs: ["board"], points: 1 },
  { id: "partner", branch: "name", col: 2, row: 1, needs: ["lounge"], points: 1 },
  { id: "terminal", branch: "name", col: 2, row: 2, needs: ["lounge"], points: 2 },
  { id: "alliance", branch: "name", col: 3, row: 1, needs: ["partner"], points: 2 },
  { id: "base", branch: "network", col: 0, row: 0, needs: [], points: 1 },
  { id: "local", branch: "network", col: 1, row: 0, needs: ["base"], points: 1 },
  { id: "takeOver", branch: "network", col: 2, row: 0, needs: ["local"], points: 3 },
  { id: "manager", branch: "network", col: 0, row: 1, needs: [], points: 1 },
  { id: "crews", branch: "network", col: 1, row: 1, needs: ["manager"], points: 2, cost: 6, months: 6 },
  { id: "region", branch: "state", col: 0, row: 0, needs: [], points: 1 },
  { id: "business", branch: "state", col: 1, row: 0, needs: ["region"], points: 1, wants: { kind: "routes", count: 8 } },
  { id: "official", branch: "state", col: 1, row: 1, needs: ["region"], points: 2, wants: { kind: "contracts", count: 1 } },
  { id: "taxes", branch: "state", col: 2, row: 0, needs: ["business", "official"], points: 3, wants: { kind: "contracts", count: 3 } },
  { id: "order", branch: "makers", col: 0, row: 0, needs: [], points: 1 },
  { id: "company", branch: "makers", col: 0, row: 1, needs: [], points: 1, cost: 5 },
  { id: "small", branch: "makers", col: 1, row: 1, needs: ["company"], points: 1, cost: 5, months: 4 },
  { id: "medium", branch: "makers", col: 2, row: 1, needs: ["small"], points: 1, cost: 12, months: 5 },
  { id: "large", branch: "makers", col: 3, row: 0, needs: ["medium"], points: 2, cost: 25, months: 6 },
  { id: "future", branch: "makers", col: 3, row: 1, needs: ["medium"], points: 2, cost: 25, months: 6 }
];
const BY_ID = new Map<string, Step>(STEPS.map((step) => [step.id, step]));
export const stepOf = (id: string): Step | undefined => BY_ID.get(id);
/** Steps that put money into the new company. */
export const INVESTED: readonly StepId[] = ["company", "small", "medium", "large", "future"];

/** Points on the first day. */
export const FIRST_POINTS = 2;
/** Seats of the largest aircraft of its own an airline may build after each step. */
export const SMALL_SEATS = 110;
export const MEDIUM_SEATS = 250;
/** What a school of its own takes off the crews' pay. */
export const CREWS_SAVE = 0.04;
/** The state asks for tax only from so many times the usual profit. */
export const TAX_EASE = 2;

/** A step that is being worked on, and the month it opens. */
export interface Research { step: StepId; until: number }

type Opened = Pick<State, "steps">;
export const has = ({ steps }: Opened, id: StepId): boolean => steps.includes(id);
export const costOfStep = (state: Pick<State, "began" | "month">, { cost = 0 }: Step): number => Math.round(cost * sizeThen(state) * 10) / 10;
/** What the airline's part of the new company is worth: all it put in, and as much again for
 *  every aircraft they have finished. */
export const shareWorth = (state: Pick<State, "steps" | "lines" | "began" | "month">): number => INVESTED.filter((id) => has(state, id)).reduce((sum, id) => sum + costOfStep(state, stepOf(id)!), 0) * (1 + state.lines.length);
const wanted = (state: State, { kind, count }: Want): boolean => (kind === "name" ? state.regard : kind === "routes" ? state.routes.length : state.finished) >= count;

export type StepBar = "already" | "locked" | "tooSoon" | "noPoints" | "busy" | "noMoney";
/** What keeps a step from being opened now, if anything. */
export function stepBar(state: State, step: Step): StepBar | null {
  if (has(state, step.id)) return "already";
  if (!step.needs.every((id) => has(state, id))) return "locked";
  if (step.wants && !wanted(state, step.wants)) return "tooSoon";
  if (step.months && state.research) return "busy";
  if (state.points < step.points) return "noPoints";
  return state.cash < costOfStep(state, step) ? "noMoney" : null;
}

/** Whether the state asks for the kind of aircraft that a step is about. */
export const sortOf = ({ model, risky }: Pick<Study, "model" | "risky">): StepId => (risky ? "future" : model.seats > MEDIUM_SEATS ? "large" : model.seats > SMALL_SEATS ? "medium" : "small");
/** The step an aircraft of its own still waits for: one of tomorrow may need two. */
export function buildLock(state: Opened, made: Pick<Study, "model" | "risky">): StepId | null {
  const bySize = sortOf({ model: made.model, risky: false });
  return !has(state, bySize) ? bySize : made.risky && !has(state, "future") ? "future" : null;
}

// ---------------------------------------------------------------- Marks

export type MarkKind = "routes" | "fleet" | "carried" | "abroad" | "name" | "profit" | "contracts" | "kept" | "goals";
export interface Mark { id: string; kind: MarkKind; count: number; points: number }
const LADDERS: Record<MarkKind, readonly (readonly [count: number, points: number])[]> = {
  routes: [[3, 1], [10, 1], [25, 1], [45, 1], [80, 2]],
  fleet: [[5, 1], [15, 1], [30, 1], [60, 1], [100, 2]],
  carried: [[50_000, 1], [250_000, 1], [700_000, 1], [1_500_000, 2]],
  abroad: [[8, 1], [20, 1], [35, 1]],
  name: [[60, 1], [70, 1], [80, 1]],
  profit: [[1, 1], [60, 1], [250, 1], [800, 2]],
  contracts: [[1, 1], [3, 1], [6, 1]],
  kept: [[1, 1], [3, 1]],
  goals: [[1, 1], [3, 1]]
};
export const MARKS: readonly Mark[] = (Object.entries(LADDERS) as [MarkKind, (typeof LADDERS)[MarkKind]][]).flatMap(([kind, steps]) => steps.map(([count, points]) => ({ id: `${kind}-${count}`, kind, count, points })));
export const markOf = (id: string): Mark | undefined => MARKS.find((mark) => mark.id === id);

/** How far the airline has come towards marks of a kind. Money is what the last twelve months brought. */
export function markNow(home: Place, state: State, kind: MarkKind): number {
  switch (kind) {
    case "routes": return state.routes.length;
    case "fleet": return state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);
    case "carried": return state.history.at(-1)?.passengers ?? 0;
    case "abroad": return new Set(state.routes.map(({ to }) => placeOf(to)!.country).filter((country) => country !== home.country)).size;
    case "name": return Math.floor(state.regard);
    case "profit": return state.month < 12 ? 0 : Math.max(0, state.history.slice(-12).reduce((sum, { profit }) => sum + profit, 0));
    case "contracts": return state.finished;
    case "kept": return Object.values(state.judged).filter(Boolean).length;
    case "goals": return state.goals.filter(({ kept }) => kept).length;
  }
}
/** Marks it has reached now and didn't have before. */
export const newMarks = (home: Place, state: State): Mark[] => MARKS.filter(({ id, kind, count }) => !state.marks.includes(id) && markNow(home, state, kind) >= count);

/** Opens a step with points, and money and time where it asks for them. */
export function openStep(state: State, id: StepId): State | StepBar {
  const step = stepOf(id)!;
  const bar = stepBar(state, step);
  if (bar) return bar;
  const paid = { ...state, points: state.points - step.points, cash: state.cash - costOfStep(state, step) };
  return step.months ? { ...paid, research: { step: id, until: state.month + step.months } } : { ...paid, steps: [...state.steps, id] };
}

/** Steps an airline from before there were any had taken already, by what it does. */
function usedSteps(state: Omit<State, "steps" | "marks" | "points" | "research">): StepId[] {
  const used = new Set<StepId>();
  const use = (id: StepId): void => { used.add(id); stepOf(id)!.needs.forEach(use); };
  if (state.service.plans.length) use("board");
  if (Object.values(state.style).some((level) => level === BRAND_BEST)) use("best");
  if (state.lounges.length) use("lounge");
  if (state.partners.length) use(state.partners.length > 1 ? "alliance" : "partner");
  if (state.terminals.length) use("terminal");
  if (state.base) use("base");
  if (state.bought.length) use("takeOver");
  if (state.manager) use("manager");
  if (state.orders.length) use("order");
  if (state.lines.length || state.project) { use("large"); use("future"); }
  return STEP_IDS.filter((id) => used.has(id));
}
/** What is kept of all this, made safe. An airline from before keeps what it does, and gets
 *  the points for what it has reached. */
export function soundProgress(home: Place, state: Omit<State, "steps" | "marks" | "points" | "research">, kept: Partial<State>): Pick<State, "steps" | "marks" | "points" | "research"> {
  if (!Array.isArray(kept.steps)) {
    const steps = usedSteps(state);
    const fresh = { steps, marks: [] as string[], points: 0, research: null };
    const marks = newMarks(home, { ...state, ...fresh });
    const left = FIRST_POINTS + marks.reduce((sum, { points }) => sum + points, 0) - steps.reduce((sum, id) => sum + stepOf(id)!.points, 0);
    return { ...fresh, marks: marks.map(({ id }) => id), points: Math.max(FIRST_POINTS, left) };
  }
  const { research } = kept;
  return {
    steps: STEP_IDS.filter((id) => kept.steps!.includes(id)), marks: Array.isArray(kept.marks) ? [...new Set(kept.marks)].filter((id) => markOf(id)) : [],
    points: Number.isInteger(kept.points) && kept.points! >= 0 ? kept.points! : 0,
    research: research && stepOf(research.step)?.months && Number.isFinite(research.until) ? { step: research.step, until: research.until } : null
  };
}
