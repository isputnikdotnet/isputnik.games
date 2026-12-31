import type { Design } from "./types.js";

// What an airline's own company chooses for its aircraft beside the shape: where each of
// the five main parts comes from, how large the windows are, and inventions of its own.
// Money is in millions, as today; a part or an invention is paid for once.

export const PIECES = ["body", "wings", "engines", "cockpit", "gear"] as const;
export type Piece = (typeof PIECES)[number];
/** Who makes a part: the usual maker, a better and dearer one, or the company itself. */
export const SOURCES = ["usual", "best", "own"] as const;
export type Source = (typeof SOURCES)[number];
/** What it does to the fuel burnt, the cost of building one and the runway needed. */
export interface Effect { fuel: number; unit: number; runway: number }
export interface Work { cost: number; /** Longer until the first aircraft that has it is ready. */ months: number }
const effect = (fuel: number, unit: number, runway = 1): Effect => ({ fuel, unit, runway });
export const PIECE: Record<Piece, Work & { best: Effect; own: Effect }> = {
  body: { cost: 15, months: 4, best: effect(0.98, 1.03), own: effect(0.97, 0.93) },
  wings: { cost: 15, months: 4, best: effect(0.97, 1.04), own: effect(0.96, 0.95) },
  engines: { cost: 25, months: 6, best: effect(0.95, 1.05), own: effect(0.92, 0.92) },
  cockpit: { cost: 10, months: 3, best: effect(0.985, 1.02), own: effect(0.98, 0.96) },
  gear: { cost: 8, months: 2, best: effect(1, 1.02, 0.94), own: effect(0.99, 0.97, 0.88) }
};

export const WINDOWS = ["large", "huge"] as const;
export type Windows = (typeof WINDOWS)[number];
export const IDEAS = ["quiet", "bins", "air", "dim", "sky"] as const;
export type Idea = (typeof IDEAS)[number];
export type Extra = Windows | Idea;
export const EXTRA_IDS: readonly Extra[] = [...WINDOWS, ...IDEAS];
export interface Extras { windows?: Windows; ideas?: Idea[] }
/** `appeal`: how much more people like to fly in it. `from`: how far the company must have
 *  come: 0 is a factory that is still being built, 1 a ready one, and 2 one finished aircraft. */
export const EXTRA: Record<Extra, Work & { appeal: number; fuel: number; unit: number; from: number }> = {
  large: { cost: 3, months: 1, appeal: 0.03, fuel: 1.003, unit: 1.01, from: 0 },
  huge: { cost: 8, months: 2, appeal: 0.06, fuel: 1.01, unit: 1.025, from: 1 },
  quiet: { cost: 4, months: 1, appeal: 0.03, fuel: 1, unit: 1.01, from: 0 },
  bins: { cost: 3, months: 1, appeal: 0.02, fuel: 1, unit: 1.005, from: 0 },
  air: { cost: 8, months: 2, appeal: 0.04, fuel: 1, unit: 1.015, from: 1 },
  dim: { cost: 5, months: 1, appeal: 0.02, fuel: 1, unit: 1.01, from: 1 },
  sky: { cost: 10, months: 2, appeal: 0.05, fuel: 1, unit: 1.02, from: 2 }
};

/** An engine of its own: the kind, how wide its fan is, and what it is best at. The rest
 *  is as usual, and not said. `since`: the first year in which anybody could make one. */
export const POWER_KINDS = ["fan", "geared", "open", "many", "hybrid", "hydrogen"] as const;
export type PowerKind = (typeof POWER_KINDS)[number];
export const FANS = ["usual", "large", "huge"] as const;
export type FanSize = (typeof FANS)[number];
export const AIMS = ["even", "thrifty", "quiet", "strong"] as const;
export type Aim = (typeof AIMS)[number];
export interface Power { kind: PowerKind; fan: FanSize; aim: Aim }
export const USUAL_POWER: Power = { kind: "fan", fan: "usual", aim: "even" };
type Does = Effect & { appeal: number };
export const POWER: Record<PowerKind, Does & Work & { from: number; since: number }> = {
  fan: { ...effect(1, 1), appeal: 0, cost: 0, months: 0, from: 0, since: 0 },
  geared: { ...effect(0.975, 1.02), appeal: 0.01, cost: 10, months: 2, from: 0, since: 2000 },
  open: { ...effect(0.93, 1), appeal: -0.01, cost: 30, months: 4, from: 2, since: 2020 },
  many: { ...effect(0.96, 1.03, 0.82), appeal: 0.01, cost: 35, months: 5, from: 2, since: 2020 },
  hybrid: { ...effect(0.9, 1.05, 0.95), appeal: 0.02, cost: 40, months: 6, from: 2, since: 2020 },
  hydrogen: { ...effect(0.84, 1.04), appeal: 0.06, cost: 60, months: 8, from: 2, since: 2020 }
};
export const FAN: Record<FanSize, Does> = { usual: { ...effect(1, 1), appeal: 0 }, large: { ...effect(0.985, 1.01), appeal: 0 }, huge: { ...effect(0.97, 1.025, 1.03), appeal: 0 } };
export const AIM: Record<Aim, Does> = { even: { ...effect(1, 1), appeal: 0 }, thrifty: { ...effect(0.98, 1.01), appeal: 0 }, quiet: { ...effect(1, 1.01), appeal: 0.03 }, strong: { ...effect(1.01, 1.01, 0.92), appeal: 0 } };
const doesOf = ({ power }: Pick<Design, "power">): Does[] => (power ? [POWER[power.kind], FAN[power.fan], AIM[power.aim]] : []);
/** An engine as it was asked for; undefined for the usual one, or one that nobody could make that year. */
function powerIn(value: unknown, year: number): Power | undefined {
  const { kind, fan, aim } = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const power: Power = { kind: POWER_KINDS.find((each) => each === kind) ?? "fan", fan: FANS.find((each) => each === fan) ?? "usual", aim: AIMS.find((each) => each === aim) ?? "even" };
  return POWER[power.kind].since > year || (power.kind === "fan" && power.fan === "usual" && power.aim === "even") ? undefined : power;
}
export const extrasOf = ({ extras }: Pick<Design, "extras">): Extra[] => [...(extras?.windows ? [extras.windows] : []), ...(extras?.ideas ?? [])];
export const appealIn = (design: Pick<Design, "extras" | "power">): number => extrasOf(design).reduce((sum, id) => sum + EXTRA[id].appeal, 0) + doesOf(design).reduce((sum, { appeal }) => sum + appeal, 0);
export const ownPieces = ({ parts = {} }: Pick<Design, "parts">): Piece[] => PIECES.filter((piece) => parts[piece] === "own");

/** The drawing with these parts, extras and engine of its own; the usual ones are not named. */
export function equipped(design: Design, parts: unknown, extras: unknown, engine?: unknown): Design {
  const { parts: _, extras: __, power: ___, ...bare } = design;
  const asked = (typeof parts === "object" && parts !== null ? parts : {}) as Record<string, unknown>;
  const named = PIECES.flatMap((piece) => { const from = asked[piece]; return from === "best" || from === "own" ? [[piece, from] as const] : []; });
  const { windows, ideas } = (typeof extras === "object" && extras !== null ? extras : {}) as { windows?: unknown; ideas?: unknown };
  const glass = WINDOWS.find((each) => each === windows);
  const had = Array.isArray(ideas) ? IDEAS.filter((idea) => ideas.includes(idea)) : [];
  const power = asked.engines === "own" ? powerIn(engine, design.year ?? Infinity) : undefined;
  return {
    ...bare, ...(power ? { power } : {}), ...(named.length ? { parts: Object.fromEntries(named) } : {}),
    ...(glass || had.length ? { extras: { ...(glass ? { windows: glass } : {}), ...(had.length ? { ideas: had } : {}) } } : {})
  };
}
/** What all of it does together. */
export function effectOf(design: Pick<Design, "parts" | "extras" | "power">): Effect {
  const all = [
    ...PIECES.flatMap((piece) => { const from = design.parts?.[piece]; return from ? [PIECE[piece][from]] : []; }),
    ...extrasOf(design).map((id) => effect(EXTRA[id].fuel, EXTRA[id].unit)), ...doesOf(design)
  ];
  return all.reduce((sum, each) => effect(sum.fuel * each.fuel, sum.unit * each.unit, sum.runway * each.runway), effect(1, 1));
}
