import { EXTRA, EXTRA_IDS, PIECE, PIECES, POWER, POWER_KINDS, extrasOf, ownPieces, type Extra, type Piece, type PowerKind, type Source } from "../design/pieces.js";
import type { Design } from "../design/types.js";
import { BUILDS, KNOWN, lineNow, builtOf, nothingTaken, partOf, type Project } from "./makers.js";
import { sizeThen } from "./grand.js";
import { COUNTRIES } from "./world.js";
import type { State } from "./game.js";

// The airline's own aircraft company: the player names it, the state helps to pay for its
// factory, and it learns with every aircraft. Money is in millions.

export interface Factory {
  since: number;
  /** The month in which the factory stands. */
  ready: number;
  name: string;
  /** What the investors still get, and what they put in. */
  owed: number; given: number;
  /** Parts and inventions it has developed: they cost nothing again. */
  own: Piece[]; known: Extra[];
  /** Kinds of engines beside the usual one. */
  engines: PowerKind[];
  /** From 1: how many aircraft it can build a month. */
  size: number;
  /** The month in which it is one size bigger, while that is being built. */
  bigger?: number;
  /** What the airline paid of making it bigger. */
  paid: number;
  /** Places on the line for aircraft that the airline took itself and that are still to be built. */
  queue: number;
}
/** Months to build the factory. */
export const BUILDING = 6;
export const companyName = (name: unknown): string => (typeof name === "string" ? name.trim().replace(/\s+/g, " ").slice(0, 20) : "");

type Then = Pick<State, "began" | "month">;
const then = (state: Then, sum: number): number => Math.round(sum * sizeThen(state) * 10) / 10;
export const factoryCost = (state: Then): number => then(state, 30);
export const pieceCost = (state: Then, piece: Piece): number => then(state, PIECE[piece].cost);
export const powerCost = (state: Then, kind: PowerKind): number => then(state, POWER[kind].cost);
export const extraCost = (state: Then, extra: Extra): number => then(state, EXTRA[extra].cost);

/** States that want an aircraft maker of their own so much that they pay for all of the factory. */
const EAGER = ["russia", "middleEast"];
/** The part of the factory that the state pays for, and never asks back. */
export const grantOf = (country: string): number => (country === "cn" || EAGER.includes(COUNTRIES.find(({ id }) => id === country)?.region ?? "") ? 1 : 0.5);
/** Money for the company: from the state, and from investors who also pay for the rest of the
 *  factory and for a first aircraft. They get a part of what it earns until they have had half as much more back. */
export function offerOf(state: Then, country: string): { cost: number; grant: number; rest: number; given: number; owed: number } {
  const cost = factoryCost(state);
  const grant = cost * grantOf(country);
  const given = cost - grant + cost;
  return { cost, grant, rest: cost - grant, given, owed: given * 1.5 };
}
export const INVESTORS = 0.25;

type Answer = State | "already" | "noMoney" | "nothing";
export function buildFactory(state: State, country: string, investors: boolean, name: string): Answer {
  if (state.factory) return "already";
  if (!companyName(name)) return "nothing";
  const { rest, given, owed } = offerOf(state, country);
  if (!investors && state.cash < rest) return "noMoney";
  return { ...state, cash: state.cash - rest + (investors ? given : 0), factory: { since: state.month, ready: state.month + BUILDING, name: companyName(name), given: investors ? given : 0, owed: investors ? owed : 0, own: [], known: [], engines: [], size: 1, paid: 0, queue: 0 } };
}

/** What it costs to make the factory one size bigger, from each size. */
const GROWS = [300, 700, 1600, 3200, 6000] as const;
/** All of it, the airline's part of it in percent, and what the airline pays; the partners pay the rest.
 *  The part is what it owns of its aircraft, so that both sides get out what they put in.
 *  Null when the factory is as big as can be. */
export function growth(state: State, country: string): { all: number; part: number; cost: number } | null {
  const sum = GROWS[(state.factory?.size ?? 0) - 1];
  if (sum === undefined) return null;
  const [all, part] = [then(state, sum), Math.max(1, Math.round(partOf(state, country)))];
  return { all, part, cost: (all * part) / 100 };
}
export const growCost = (state: State, country: string): number | null => growth(state, country)?.cost ?? null;
export const GROWING = 6;
/** What the airline would earn more a month in a bigger factory, at the prices it asks now, and
 *  in how many months that brings back what it pays. It looks at a usual month, once everybody
 *  knows the aircraft: months differ by luck, and a new aircraft sells little at first. */
export function growthPays(state: State, country: string): { more: number; months: number } | null {
  const grows = growth(state, country);
  if (!grows || !state.factory) return null;
  const known = nothingTaken({ ...state, lines: state.lines.map((line) => ({ ...line, since: Math.min(line.since, state.month - KNOWN) })) });
  const brings = (size: number): number => {
    let sum = 0;
    for (let at = 0; at < LOOKED; at++) {
      const now = { ...known, seed: state.seed + at, factory: { ...known.factory!, size } };
      sum += now.lines.reduce((all, line) => all + lineNow(now, line, country).income, 0);
    }
    return sum / LOOKED;
  };
  const more = brings(state.factory.size + 1) - brings(state.factory.size);
  return { more, months: more > 0 ? grows.cost / more : Infinity };
}
const LOOKED = 12;
/** A bigger factory is worth it when the money is back in so many months. */
export const PAYS_WELL = 36;
export function growFactory(state: State, country: string): Answer | "noFactory" | "busy" {
  const { factory } = state;
  if (!factory || state.month < factory.ready) return "noFactory";
  if (factory.bigger) return "busy";
  const cost = growCost(state, country);
  if (cost === null) return "already";
  return state.cash < cost ? "noMoney" : { ...state, cash: state.cash - cost, factory: { ...factory, paid: factory.paid + cost, bigger: state.month + GROWING } };
}
/** The factory a month later: it has built what the airline took, or a part of it. */
export function nextFactory(factory: Factory, month: number): Factory {
  const { bigger, ...same } = { ...factory, queue: Math.max(0, factory.queue - BUILDS[factory.size - 1]!) };
  return bigger === undefined ? same : bigger <= month ? { ...same, size: Math.min(BUILDS.length, same.size + 1) } : { ...same, bigger };
}

/** How far the company has come: 0 while its factory is being built, then 1, and one more for each aircraft it has finished. */
export const levelOf = ({ factory, month, lines }: Pick<State, "factory" | "month" | "lines">): number => (!factory || month < factory.ready ? 0 : 1 + lines.length);
/** Windows and inventions in a drawing that the company can't make yet. */
export const tooEarly = (state: Pick<State, "factory" | "month" | "lines">, design: Design): Extra[] => extrasOf(design).filter((id) => EXTRA[id].from > levelOf(state));
/** Whether its engine is one that the company can't make yet. */
export const powerEarly = (state: Pick<State, "factory" | "month" | "lines">, { power }: Design): boolean => !!power && POWER[power.kind].from > levelOf(state);

/** What it has to develop first for this drawing: money, and months more. */
export function newWork(state: State, design: Design): { pieces: Piece[]; extras: Extra[]; cost: number; months: number } {
  const { own = [], known = [], engines = [] } = state.factory ?? {};
  const pieces = ownPieces(design).filter((piece) => !own.includes(piece));
  const extras = extrasOf(design).filter((id) => !known.includes(id));
  const kind = design.power && !engines.includes(design.power.kind) ? design.power.kind : "fan";
  return {
    pieces, extras, cost: powerCost(state, kind) + pieces.reduce((sum, piece) => sum + pieceCost(state, piece), 0) + extras.reduce((sum, id) => sum + extraCost(state, id), 0),
    months: POWER[kind].months + pieces.reduce((sum, piece) => sum + PIECE[piece].months, 0) + extras.reduce((sum, id) => sum + EXTRA[id].months, 0)
  };
}
/** The company with what it learned from a finished aircraft. */
export function learned(factory: Factory, design: Design): Factory {
  const pieces = ownPieces(design);
  const extras = extrasOf(design);
  return { ...factory, own: PIECES.filter((piece) => factory.own.includes(piece) || pieces.includes(piece)), known: EXTRA_IDS.filter((id) => factory.known.includes(id) || extras.includes(id)),
    engines: POWER_KINDS.filter((kind) => kind !== "fan" && (factory.engines.includes(kind) || design.power?.kind === kind)) };
}

/** What is done of the aircraft being built: each part, then putting it together, then the test flights. From 0 to 1. */
export function stagesOf(state: Pick<State, "month">, project: Project): { parts: { piece: Piece; from: Source; done: number }[]; together: number; flights: number } {
  const at = builtOf(state, project);
  const between = (from: number, to: number): number => Math.min(1, Math.max(0, (at - from) / (to - from)));
  return {
    parts: PIECES.map((piece, index) => { const from = project.design.parts?.[piece] ?? "usual"; return { piece, from, done: from === "own" ? between(0, 0.45 + index * 0.04) : between(0.08 + index * 0.03, 0.26 + index * 0.05) }; }),
    together: between(0.61, 0.8), flights: between(0.8, 1)
  };
}

/** A new version of an aircraft it builds already: the same drawing with other parts or a better cabin. */
export const VERSION = { cost: 0.3, months: 0.4 } as const;
const shapeOf = ({ name: _, parts: __, extras: ___, livery: ____, fleet: _____, power: ______, ...shape }: Design): string => JSON.stringify(Object.entries(shape).sort(([one], [two]) => (one < two ? -1 : 1)));
export const isVersion = ({ lines }: Pick<State, "lines">, design: Design): boolean => { const shape = shapeOf(design); return lines.some((line) => shapeOf(line.design) === shape); };
/** A name that no aircraft of the company has yet: with the next letter after it. */
export function freeName({ lines }: Pick<State, "lines">, name: string): string {
  const [, plain] = /^(.*?)(?: [B-Z])?$/.exec(name)!;
  const taken = (each: string): boolean => lines.some((line) => line.design.name === each);
  return [plain!, ..."BCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter, at) => (at ? `${plain} ${letter}` : letter)).find((each) => !taken(each)) ?? name;
}

/** What the aircraft on sale bring this month, and what of it goes to the investors. */
export function factoryNow(state: State, country: string): { income: number; investors: number } {
  const income = state.lines.reduce((sum, line) => sum + lineNow(state, line, country).income, 0);
  return { income, investors: Math.min(state.factory?.owed ?? 0, income * INVESTORS) };
}
/** What the factory and its parts cost, less what the investors will get of the lines' worth. */
export function factoryWorth(state: State, country: string): number {
  const { factory } = state;
  if (!factory) return 0;
  const coming = factoryNow(nothingTaken({ ...state, factory: { ...factory, owed: Infinity } }), country).investors * 24;
  return factoryCost(state) + factory.paid + factory.own.reduce((sum, piece) => sum + pieceCost(state, piece), 0) + factory.known.reduce((sum, id) => sum + extraCost(state, id), 0) + factory.engines.reduce((sum, kind) => sum + powerCost(state, kind), 0) - Math.min(factory.owed, Math.max(factory.given, coming));
}

/** What is kept, made safe. An airline that built aircraft before there were factories has one,
 *  and one that sold them before they had a size has a factory large enough to go on. */
export function soundFactory(kept: Partial<State>, builds: boolean, sells = false): Factory | null {
  const given = kept.factory;
  if (!given || typeof given !== "object") return builds ? { since: 0, ready: 0, name: "", owed: 0, given: 0, own: [], known: [], engines: [], size: sells ? 3 : 1, paid: 0, queue: 0 } : null;
  const fine = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
  const own = PIECES.filter((piece) => Array.isArray(given.own) && given.own.includes(piece));
  const known = EXTRA_IDS.filter((id) => Array.isArray(given.known) && given.known.includes(id));
  return { since: fine(given.since), ready: fine(given.ready), name: companyName(given.name), owed: fine(given.owed), given: fine(given.given), own, known, engines: POWER_KINDS.filter((kind) => kind !== "fan" && Array.isArray(given.engines) && given.engines.includes(kind)),
    size: Number.isInteger(given.size) && given.size >= 1 && given.size <= BUILDS.length ? given.size : sells ? 3 : 1, paid: fine(given.paid), queue: fine(given.queue), ...(fine(given.bigger) ? { bigger: given.bigger! } : {}) };
}
