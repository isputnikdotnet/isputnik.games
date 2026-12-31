import type { Design } from "../design/types.js";
import { lineNow } from "./makers.js";
import { sizeThen } from "./grand.js";
import type { State } from "./game.js";

// The airline's own factory, built with the new company. Its aircraft need four kinds of
// parts. Each can be bought from other makers at once, or developed: that takes money and
// months, and then costs less and is better for good. Money is in millions.

export const PIECES = ["engines", "wings", "body", "systems"] as const;
export type Piece = (typeof PIECES)[number];
/** Who makes a part: the usual maker, a better and dearer one, or the factory itself. */
export const SOURCES = ["usual", "best", "own"] as const;
export type Source = (typeof SOURCES)[number];
/** What a part does to the fuel an aircraft burns and to what it costs to build. */
export interface Effect { fuel: number; unit: number }
interface PieceOf { cost: number; months: number; best: Effect; own: Effect }
export const PIECE: Record<Piece, PieceOf> = {
  engines: { cost: 25, months: 10, best: { fuel: 0.95, unit: 1.05 }, own: { fuel: 0.92, unit: 0.92 } },
  wings: { cost: 15, months: 7, best: { fuel: 0.97, unit: 1.04 }, own: { fuel: 0.96, unit: 0.95 } },
  body: { cost: 15, months: 7, best: { fuel: 0.98, unit: 1.03 }, own: { fuel: 0.97, unit: 0.93 } },
  systems: { cost: 10, months: 5, best: { fuel: 0.985, unit: 1.02 }, own: { fuel: 0.98, unit: 0.96 } }
};
const isPiece = (value: unknown): value is Piece => PIECES.includes(value as Piece);

export interface Factory {
  since: number;
  /** What the investors still get, and what they put in. */
  owed: number; given: number;
  /** Where each part comes from now. */
  use: Record<Piece, Source>;
  /** Parts it has developed, and those it works on with the month each is ready. */
  own: Piece[];
  working: { piece: Piece; until: number }[];
}
const USUAL: Record<Piece, Source> = { engines: "usual", wings: "usual", body: "usual", systems: "usual" };
const fresh = (since: number, given = 0, owed = 0): Factory => ({ since, owed, given, use: USUAL, own: [], working: [] });

type Then = Pick<State, "began" | "month">;
const then = (state: Then, sum: number): number => Math.round(sum * sizeThen(state) * 10) / 10;
export const factoryCost = (state: Then): number => then(state, 30);
export const pieceCost = (state: Then, piece: Piece): number => then(state, PIECE[piece].cost);
/** What investors offer: the factory, and as much again for the first aircraft. They get a
 *  part of what it earns until they have had half as much more back. */
export const offerOf = (state: Then): { given: number; owed: number } => { const given = factoryCost(state) * 2; return { given, owed: given * 1.5 }; };
export const INVESTORS = 0.25;

type Answer = State | "already" | "noMoney" | "nothing";
export function buildFactory(state: State, investors: boolean): Answer {
  if (state.factory) return "already";
  const cost = factoryCost(state);
  const { given, owed } = investors ? offerOf(state) : { given: 0, owed: 0 };
  if (state.cash + given < cost) return "noMoney";
  return { ...state, cash: state.cash + given - cost, factory: fresh(state.month, given, owed) };
}
export function developPiece(state: State, piece: Piece): Answer {
  const { factory } = state;
  if (!factory) return "nothing";
  if (factory.own.includes(piece) || factory.working.some((each) => each.piece === piece)) return "already";
  const cost = pieceCost(state, piece);
  if (state.cash < cost) return "noMoney";
  return { ...state, cash: state.cash - cost, factory: { ...factory, working: [...factory.working, { piece, until: state.month + PIECE[piece].months }] } };
}
export function supply(state: State, piece: Piece, from: Source): Answer {
  const { factory } = state;
  if (!factory || (from === "own" && !factory.own.includes(piece))) return "nothing";
  return factory.use[piece] === from ? "already" : { ...state, factory: { ...factory, use: { ...factory.use, [piece]: from } } };
}
/** Parts that are ready now; the factory uses them from here on. */
export function readyPieces(state: State): { state: State; ready: Piece[] } {
  const { factory } = state;
  const ready = factory ? factory.working.filter(({ until }) => until <= state.month).map(({ piece }) => piece) : [];
  if (!factory || !ready.length) return { state, ready };
  const use = { ...factory.use };
  for (const piece of ready) use[piece] = "own";
  return { ready, state: { ...state, factory: { ...factory, use, own: PIECES.filter((piece) => factory.own.includes(piece) || ready.includes(piece)), working: factory.working.filter(({ piece }) => !ready.includes(piece)) } } };
}

/** The drawing with the parts that the factory uses now. The usual ones are not named. */
export function withParts({ factory }: Pick<State, "factory">, design: Design): Design {
  const { parts: _, ...bare } = design;
  return withPieces(bare, factory?.use);
}
export function withPieces(bare: Design, use: unknown): Design {
  if (typeof use !== "object" || use === null) return bare;
  const named = PIECES.flatMap((piece) => { const from = (use as Record<string, unknown>)[piece]; return from === "best" || from === "own" ? [[piece, from] as const] : []; });
  return named.length ? { ...bare, parts: Object.fromEntries(named) } : bare;
}
/** What all its parts do together. */
export const effectOf = ({ parts = {} }: Pick<Design, "parts">): Effect => PIECES.reduce((sum, piece) => {
  const from = parts[piece];
  const { fuel, unit } = from ? PIECE[piece][from] : { fuel: 1, unit: 1 };
  return { fuel: sum.fuel * fuel, unit: sum.unit * unit };
}, { fuel: 1, unit: 1 });

/** A new version of an aircraft it builds already: the same drawing with other parts. */
export const VERSION = { cost: 0.3, months: 0.4 } as const;
const shapeOf = ({ name: _, parts: __, livery: ___, fleet: ____, ...shape }: Design): string => JSON.stringify(Object.entries(shape).sort(([one], [two]) => (one < two ? -1 : 1)));
export const isVersion = ({ lines }: Pick<State, "lines">, design: Design): boolean => { const shape = shapeOf(design); return lines.some((line) => shapeOf(line.design) === shape); };
/** The next version of a line, when the factory now has better parts of its own for it. */
export function nextVersion(state: State, design: Design): Design | null {
  const better = state.factory?.own.some((piece) => design.parts?.[piece] !== "own");
  if (!better) return null;
  const [, plain, letter] = /^(.*?)(?: ([B-Y]))?$/.exec(design.name)!;
  const name = `${plain} ${letter ? String.fromCharCode(letter.charCodeAt(0) + 1) : "B"}`;
  return state.lines.some((line) => line.design.name === name) ? null : { ...design, name };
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
  const coming = factoryNow({ ...state, factory: { ...factory, owed: Infinity } }, country).investors * 24;
  return factoryCost(state) + factory.own.reduce((sum, piece) => sum + pieceCost(state, piece), 0) + factory.working.reduce((sum, { piece }) => sum + pieceCost(state, piece), 0) - Math.min(factory.owed, Math.max(factory.given, coming));
}

/** What is kept, made safe. An airline that built aircraft before there were factories has one. */
export function soundFactory(kept: Partial<State>, builds: boolean): Factory | null {
  const given = kept.factory;
  if (!given || typeof given !== "object") return builds ? fresh(0) : null;
  const fine = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
  const own = PIECES.filter((piece) => Array.isArray(given.own) && given.own.includes(piece));
  const working = Array.isArray(given.working) ? given.working.filter((each) => isPiece(each?.piece) && Number.isFinite(each.until) && !own.includes(each.piece)).map(({ piece, until }) => ({ piece, until })) : [];
  const use = Object.fromEntries(PIECES.map((piece) => { const from = given.use?.[piece]; return [piece, from === "best" || (from === "own" && own.includes(piece)) ? from : "usual"]; })) as Record<Piece, Source>;
  return { since: fine(given.since), owed: fine(given.owed), given: fine(given.given), use, own, working };
}
